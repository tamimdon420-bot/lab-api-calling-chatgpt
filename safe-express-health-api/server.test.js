"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

process.env.FRONTEND_ORIGINS = [
  "https://callflow-lab.vercel.app",
  "https://callflow-gldoy1swj-temporarymail4720-4208.vercel.app",
  "https://safe-express-health-api-production.up.railway.app",
].join(",");

const app = require("./server");

async function withServer(run) {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const address = server.address();

  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
  }
}

test("GET / serves the monitor page without caching", async () => {
  await withServer(async (base) => {
    const response = await fetch(base);
    const html = await response.text();

    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /text\/html/);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.match(html, /Backend সংযোগ পরীক্ষা/);
    assert.match(html, /app\.css/);
    assert.match(html, /app\.js/);
    assert.match(html, /<html lang="bn">/);
    assert.match(html, /name="description"/);

    const css = await fetch(`${base}/app.css`);
    const js = await fetch(`${base}/app.js`);
    assert.equal(css.status, 200);
    assert.equal(js.status, 200);
    assert.match(css.headers.get("content-type"), /text\/css/);
    assert.match(js.headers.get("content-type"), /javascript/);
  });
});

test("GET /health returns alive JSON without caching", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/health`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.status, "alive");
    assert.equal(body.service, "safe-express-health-api");
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(Number.isNaN(Date.parse(body.timestamp)), false);
  });
});

test("unknown and non-monitor routes return 404", async () => {
  await withServer(async (base) => {
    for (const route of ["/not-a-route", "/attack", "/send", "/sms"]) {
      const response = await fetch(`${base}${route}`);
      assert.equal(response.status, 404, route);
    }
  });
});

test("production frontend origin receives CORS header", async () => {
  await withServer(async (base) => {
    const origin = "https://callflow-lab.vercel.app";
    const response = await fetch(`${base}/health`, {
      headers: { Origin: origin },
    });
    assert.equal(response.headers.get("access-control-allow-origin"), origin);
  });
});

test("preview frontend origin receives CORS header", async () => {
  await withServer(async (base) => {
    const origin = "https://callflow-gldoy1swj-temporarymail4720-4208.vercel.app";
    const response = await fetch(`${base}/health`, {
      headers: { Origin: origin },
    });
    assert.equal(response.headers.get("access-control-allow-origin"), origin);
  });
});

test("CORS preflight permits GET from the approved preview", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/health`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://callflow-gldoy1swj-temporarymail4720-4208.vercel.app",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "accept",
      },
    });
    assert.equal(response.status, 204);
    assert.match(response.headers.get("access-control-allow-methods"), /GET/);
  });
});


test("local file WebView null origin is allowed for the read-only health endpoint", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/health`, {
      headers: { Origin: "null" },
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("access-control-allow-origin"), "null");
    const body = await response.json();
    assert.equal(body.status, "alive");
  });
});

test("local file null origin is not allowed to read the monitor page", async () => {
  await withServer(async (base) => {
    const response = await fetch(base, {
      headers: { Origin: "null" },
    });
    assert.equal(response.status, 403);
  });
});

test("unapproved browser origin is rejected", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/health`, {
      headers: { Origin: "https://unapproved.example" },
    });
    assert.equal(response.status, 403);
  });
});
