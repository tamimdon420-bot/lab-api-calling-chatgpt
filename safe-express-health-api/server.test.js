"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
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

test("GET /health returns alive JSON", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/health`);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.status, "alive");
    assert.equal(body.service, "safe-express-health-api");
    assert.ok(Number.isNaN(Date.parse(body.timestamp)) === false);
  });
});

test("unknown routes return 404", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/not-a-route`);
    assert.equal(response.status, 404);
  });
});

test("allowed frontend origin receives CORS header", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/health`, {
      headers: { Origin: "https://callflow-lab.vercel.app" },
    });
    assert.equal(
      response.headers.get("access-control-allow-origin"),
      "https://callflow-lab.vercel.app"
    );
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
