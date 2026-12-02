"use strict";

const path = require("node:path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");

const app = express();
const DEFAULT_ORIGINS = [
  "https://callflow-lab.vercel.app",
  "https://safe-express-health-api-production.up.railway.app",
];
const FRONTEND_ORIGINS = new Set(
  (process.env.FRONTEND_ORIGINS || DEFAULT_ORIGINS.join(","))
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean)
);

app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet());

app.use(
  cors({
    origin(origin, callback) {
      const normalizedOrigin = origin ? origin.replace(/\/$/, "") : "";
      if (!origin || FRONTEND_ORIGINS.has(normalizedOrigin)) {
        return callback(null, true);
      }
      return callback(new Error("Origin not allowed"));
    },
    methods: ["GET", "OPTIONS"],
    allowedHeaders: ["Accept", "Content-Type"],
    maxAge: 600,
  })
);

const healthLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

// Serve the connection monitor from the same origin as the health endpoint.
// External CSS/JS assets are compatible with Helmet's default CSP.
app.use(
  express.static(path.join(__dirname, "public"), {
    index: "index.html",
    etag: true,
    maxAge: 0,
    setHeaders(res, filePath) {
      if (path.basename(filePath) === "index.html") {
        res.setHeader("Cache-Control", "no-store");
      }
    },
  })
);

app.get("/", (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({
    service: "safe-express-health-api",
    status: "running",
    health: "/health",
  });
});

app.get("/health", healthLimiter, (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.status(200).json({
    status: "alive",
    service: "safe-express-health-api",
    timestamp: new Date().toISOString(),
  });
});

app.use((_req, res) => {
  res.status(404).json({
    status: "error",
    message: "Route not found",
  });
});

app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);

  if (error.message === "Origin not allowed") {
    return res.status(403).json({
      status: "error",
      message: "Origin not allowed",
    });
  }

  console.error("Unhandled request error:", error.message);
  return res.status(500).json({
    status: "error",
    message: "Internal server error",
  });
});

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, "0.0.0.0", () => {
    console.log(`Safe Express health API listening on port ${port}`);
  });
}

module.exports = app;
