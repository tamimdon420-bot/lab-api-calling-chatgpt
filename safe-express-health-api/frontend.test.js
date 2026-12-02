"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "public", "app.js"), "utf8");

function createHarness({ online = true, fetchImpl } = {}) {
  const elements = new Map();
  const windowListeners = new Map();
  const documentListeners = new Map();
  const timers = new Map();
  let timerSequence = 0;
  let now = 100;

  const ids = [
    "check", "copy", "pill", "status", "pillText", "http", "latency",
    "checked", "service", "message"
  ];

  for (const id of ids) {
    elements.set(id, {
      textContent: "",
      className: "",
      disabled: false,
      dateTime: "",
      listeners: new Map(),
      addEventListener(type, callback) {
        this.listeners.set(type, callback);
      }
    });
  }

  const document = {
    visibilityState: "visible",
    getElementById(id) {
      if (!elements.has(id)) throw new Error("Missing element: " + id);
      return elements.get(id);
    },
    addEventListener(type, callback) {
      documentListeners.set(type, callback);
    }
  };

  const window = {
    location: { origin: "https://example.test" },
    setTimeout(callback) {
      const id = ++timerSequence;
      timers.set(id, callback);
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    setInterval(callback) {
      const id = ++timerSequence;
      timers.set(id, callback);
      return id;
    },
    clearInterval(id) {
      timers.delete(id);
    },
    addEventListener(type, callback) {
      windowListeners.set(type, callback);
    }
  };

  const navigator = {
    onLine: online,
    clipboard: { writeText: async () => {} }
  };

  const context = {
    window,
    document,
    navigator,
    performance: { now: () => (now += 12) },
    fetch: fetchImpl || (async () => ({
      ok: true,
      status: 200,
      headers: { get: () => "application/json; charset=utf-8" },
      json: async () => ({
        status: "alive",
        service: "safe-express-health-api"
      })
    })),
    URL,
    Date,
    Math,
    AbortController,
    Promise,
    Error
  };

  vm.runInNewContext(source, context);
  return { elements, windowListeners, documentListeners, timers, navigator };
}

test("frontend displays a valid HTTP 200 health response", async () => {
  const harness = createHarness();
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(harness.elements.get("http").textContent, "200");
  assert.equal(harness.elements.get("pill").className, "pill ok");
  assert.equal(harness.elements.get("pillText").textContent, "Online");
  assert.equal(harness.elements.get("status").textContent, "Backend সংযুক্ত");
  assert.match(harness.elements.get("message").textContent, /HTTP 200/);
  assert.equal(harness.elements.get("check").disabled, false);
});

test("frontend preserves a real non-200 HTTP status", async () => {
  const harness = createHarness({
    fetchImpl: async () => ({
      ok: false,
      status: 503,
      headers: { get: () => "application/json" },
      json: async () => ({})
    })
  });

  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(harness.elements.get("http").textContent, "503");
  assert.equal(harness.elements.get("pill").className, "pill bad");
  assert.match(harness.elements.get("message").textContent, /HTTP 503/);
});

test("frontend does not call the API while the browser is offline", async () => {
  let fetchCount = 0;
  const harness = createHarness({
    online: false,
    fetchImpl: async () => {
      fetchCount += 1;
      throw new Error("fetch should not run while offline");
    }
  });

  assert.equal(fetchCount, 0);
  assert.equal(harness.elements.get("pillText").textContent, "Offline");
  assert.equal(harness.elements.get("http").textContent, "—");
});

test("frontend rejects an unexpected health payload", async () => {
  const harness = createHarness({
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      headers: { get: () => "application/json" },
      json: async () => ({ status: "unknown", service: "other-service" })
    })
  });

  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(harness.elements.get("http").textContent, "200");
  assert.equal(harness.elements.get("pill").className, "pill bad");
  assert.match(harness.elements.get("message").textContent, /Unexpected health response/);
});
