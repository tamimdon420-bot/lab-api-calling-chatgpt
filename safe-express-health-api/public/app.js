"use strict";

(() => {
  const HEALTH_URL = new URL("/health", window.location.origin).toString();
  const $ = (id) => document.getElementById(id);
  const button = $("check");
  let inFlight = false;
  let intervalId = null;

  function setStatus(kind, title, pill) {
    $("pill").className = "pill" + (kind ? " " + kind : "");
    $("status").textContent = title;
    $("pillText").textContent = pill;
  }

  async function checkConnection(manual = false) {
    if (inFlight) return;

    if (!navigator.onLine) {
      setStatus("bad", "ইন্টারনেট সংযোগ নেই", "Offline");
      $("message").textContent = "ইন্টারনেট সংযোগ ফিরে এলে আবার পরীক্ষা হবে।";
      return;
    }

    inFlight = true;
    if (manual) {
      button.disabled = true;
      button.textContent = "Checking…";
    }

    setStatus("", "সংযোগ পরীক্ষা হচ্ছে…", "Checking");
    const started = performance.now();
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(HEALTH_URL, {
        method: "GET",
        mode: "same-origin",
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal: controller.signal
      });

      $("http").textContent = String(response.status);
      $("latency").textContent = Math.round(performance.now() - started) + " ms";
      $("checked").textContent = new Date().toLocaleString();

      if (!response.ok) throw new Error("HTTP " + response.status);
      const data = await response.json();

      if (data.status !== "alive" || data.service !== "safe-express-health-api") {
        throw new Error("Unexpected health response");
      }

      $("service").textContent = data.service;
      setStatus("ok", "Backend সংযুক্ত", "Online");
      $("message").textContent = "Health endpoint সফলভাবে HTTP 200 response দিয়েছে।";
    } catch (error) {
      $("http").textContent = "Unavailable";
      $("latency").textContent = Math.round(performance.now() - started) + " ms";
      $("checked").textContent = new Date().toLocaleString();
      setStatus("bad", "সংযোগ পাওয়া যায়নি", "Offline");
      $("message").textContent = error.name === "AbortError"
        ? "৮ সেকেন্ডে response পাওয়া যায়নি।"
        : "API response সমস্যা: " + (error.message || "Unknown error");
    } finally {
      window.clearTimeout(timeout);
      inFlight = false;
      if (manual) {
        button.disabled = false;
        button.textContent = "Check connection";
      }
    }
  }

  button.addEventListener("click", () => checkConnection(true));

  $("copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(HEALTH_URL);
      $("message").textContent = "Health endpoint কপি হয়েছে।";
    } catch {
      $("message").textContent = "Copy ব্যর্থ। Endpoint: " + HEALTH_URL;
    }
  });

  window.addEventListener("online", () => checkConnection());
  window.addEventListener("offline", () => {
    setStatus("bad", "ইন্টারনেট সংযোগ নেই", "Offline");
    $("message").textContent = "ইন্টারনেট সংযোগ বিচ্ছিন্ন হয়েছে।";
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkConnection();
  });

  checkConnection();

  intervalId = window.setInterval(() => {
    if (document.visibilityState === "visible") checkConnection();
  }, 30000);

  window.addEventListener("pagehide", () => {
    if (intervalId !== null) window.clearInterval(intervalId);
  }, { once: true });
})();
