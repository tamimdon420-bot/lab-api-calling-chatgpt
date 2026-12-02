"use strict";

(() => {
  const HEALTH_URL = new URL("/health", window.location.origin).toString();
  const $ = (id) => document.getElementById(id);

  const button = $("check");
  const copyButton = $("copy");
  const inFlight = { value: false };
  let intervalId = null;
  let activeController = null;

  function setStatus(kind, title, pill) {
    $("pill").className = "pill" + (kind ? " " + kind : "");
    $("status").textContent = title;
    $("pillText").textContent = pill;
  }

  function updateCheckedTime() {
    const now = new Date();
    $("checked").textContent = now.toLocaleString();
    $("checked").dateTime = now.toISOString();
  }

  function showOffline() {
    $("http").textContent = "—";
    $("latency").textContent = "—";
    updateCheckedTime();
    setStatus("bad", "ইন্টারনেট সংযোগ নেই", "Offline");
    $("message").textContent =
      "ব্রাউজার offline দেখাচ্ছে। সংযোগ ফিরে এলে আবার পরীক্ষা হবে।";
  }

  async function checkConnection() {
    if (inFlight.value) return;

    if (!navigator.onLine) {
      showOffline();
      return;
    }

    inFlight.value = true;
    button.disabled = true;
    button.textContent = "Checking…";
    setStatus("", "সংযোগ পরীক্ষা হচ্ছে…", "Checking");

    const started = performance.now();
    const controller = new AbortController();
    activeController = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(HEALTH_URL, {
        method: "GET",
        mode: "same-origin",
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        headers: { Accept: "application/json" },
        signal: controller.signal
      });

      $("http").textContent = String(response.status);
      $("latency").textContent =
        Math.max(0, Math.round(performance.now() - started)) + " ms";
      updateCheckedTime();

      if (!response.ok) {
        throw new Error("HTTP " + response.status);
      }

      const contentType = response.headers && response.headers.get
        ? response.headers.get("content-type") || ""
        : "";

      if (contentType && !contentType.toLowerCase().includes("application/json")) {
        throw new Error("API did not return JSON");
      }

      const data = await response.json();

      if (
        !data ||
        data.status !== "alive" ||
        data.service !== "safe-express-health-api"
      ) {
        throw new Error("Unexpected health response");
      }

      $("service").textContent = data.service;
      setStatus("ok", "Backend সংযুক্ত", "Online");
      $("message").textContent =
        "Health endpoint সফলভাবে HTTP 200 response দিয়েছে।";
    } catch (error) {
      if ($("http").textContent === "—") {
        $("http").textContent = "Unavailable";
      }

      $("latency").textContent =
        Math.max(0, Math.round(performance.now() - started)) + " ms";
      updateCheckedTime();
      setStatus("bad", "সংযোগ পাওয়া যায়নি", "Offline");

      if (error && error.name === "AbortError") {
        $("message").textContent = "৮ সেকেন্ডে response পাওয়া যায়নি।";
      } else if (error && /^HTTP \d{3}$/.test(error.message || "")) {
        $("message").textContent = "Server error: " + error.message + ".";
      } else {
        $("message").textContent =
          "API response সমস্যা: " +
          (error && error.message ? error.message : "Unknown error");
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (activeController === controller) activeController = null;
      inFlight.value = false;
      button.disabled = false;
      button.textContent = "Check connection";
    }
  }

  function startPolling() {
    if (intervalId !== null) return;
    intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        checkConnection();
      }
    }, 30000);
  }

  function stopPolling() {
    if (intervalId !== null) {
      window.clearInterval(intervalId);
      intervalId = null;
    }
  }

  button.addEventListener("click", checkConnection);

  copyButton.addEventListener("click", async () => {
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(HEALTH_URL);
      $("message").textContent = "Health endpoint কপি হয়েছে।";
    } catch {
      $("message").textContent =
        "কপি করা যায়নি। Endpoint: " + HEALTH_URL;
    }
  });

  window.addEventListener("online", checkConnection);
  window.addEventListener("offline", showOffline);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      checkConnection();
      startPolling();
    } else {
      stopPolling();
    }
  });

  window.addEventListener("pagehide", () => {
    stopPolling();
    if (activeController) activeController.abort();
  });

  window.addEventListener("pageshow", () => {
    if (document.visibilityState === "visible") {
      checkConnection();
      startPolling();
    }
  });

  checkConnection();
  startPolling();
})();
