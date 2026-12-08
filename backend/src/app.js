const fs = require("node:fs");
const express = require("express");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const path = require("node:path");

const { root, production } = require("./config");
const { connectDatabase } = require("./database");
const { verifyToken, cookieToken } = require("./modules/session");
const { fail } = require("./middleware/response");

const app = express();
app.disable("x-powered-by");

// 1. Security headers (CSP allows self-hosted assets and Google Fonts).
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "img-src": ["'self'", "data:"],
        "style-src": ["'self'", "https://fonts.googleapis.com"],
        "font-src": ["'self'", "https://fonts.gstatic.com"],
        "upgrade-insecure-requests": production ? [] : null,
      },
    },
    strictTransportSecurity: production ? undefined : false,
  }),
);

/**
 * Check whether the request Origin header is permitted for state-changing calls.
 * In development, any local loopback port (localhost or 127.0.0.1) is allowed.
 */
function isAllowedOrigin(origin, req) {
  if (!origin) return true;

  const configured = (process.env.APP_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  if (configured.includes(origin)) return true;

  try {
    const url = new URL(origin);
    // Allow same-host requests when backend serves the built frontend directly.
    if (req?.headers?.host && url.host === req.headers.host) return true;
    if (production) return false;
    return (
      url.protocol === "http:" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1")
    );
  } catch {
    return false;
  }
}

// 2. API safeguards: disable caching, enforce origin, and require JSON on mutations.
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");

  if (["POST", "PATCH", "PUT", "DELETE"].includes(req.method)) {
    if (
      !isAllowedOrigin(req.headers.origin, req) ||
      req.headers["sec-fetch-site"] === "cross-site"
    ) {
      return fail(res, 403, "Request origin is not allowed.");
    }

    if (
      !req.is("application/json") &&
      !req.originalUrl.startsWith("/api/admin/")
    ) {
      return fail(res, 415, "Send a JSON request.");
    }
  }

  next();
});

// 3. Parse JSON bodies (20 KB limit) and rate-limit auth endpoints.
app.use(express.json({ limit: "20kb" }));

app.use(
  ["/api/login", "/api/register"],
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many attempts. Try again in 15 minutes." },
  }),
);

// 4. Ensure MongoDB is connected (for serverless platforms like Vercel) and attach user.
app.use("/api", async (req, res, next) => {
  await connectDatabase();
  req.user = await verifyToken(cookieToken(req));
  next();
});

// 5. Health check (verifies MongoDB connectivity).
app.get("/api/health", async (req, res) => {
  try {
    await require("./database").getDatabase().command({ ping: 1 });
    res.json({ status: "ok" });
  } catch {
    res.status(503).json({ status: "unavailable" });
  }
});

// 6. Feature API routes.
app.use("/api", require("./modules/content"));

for (const name of ["auth", "lawyers", "requests", "admin", "advisor", "extras", "firms"]) {
  app.use("/api", require(`./modules/${name}`));
}

app.use("/api", (req, res) => fail(res, 404, "API route not found."));

// 7. Serve built React frontend (prefer backend/public for standalone backend hosting).
const bundledPublic = path.join(__dirname, "../public");
const dist = fs.existsSync(path.join(bundledPublic, "index.html"))
  ? bundledPublic
  : path.join(root, "frontend/dist");
app.use(express.static(dist));

app.get("/{*path}", (req, res, next) => {
  if (path.extname(req.path)) return res.status(404).end();
  res.sendFile(path.join(dist, "index.html"), (error) => error && next(error));
});

// 8. Global error handler (maps MongoDB outages to 503 and bad JSON to 400/413).
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  const unavailable = [
    "MongoNetworkError",
    "MongoServerSelectionError",
    "MongoNotConnectedError",
    "MongoTopologyClosedError",
  ].includes(error.name);

  const status = unavailable ? 503 : error.status || 500;
  const message = unavailable
    ? "The database is temporarily unavailable. Please try again."
    : status === 413
      ? "Request body is too large."
      : status === 400
        ? "Request body must be valid JSON."
        : status < 500
          ? error.message
          : "The server could not complete this request.";

  fail(res, status, message);
});

module.exports = app;
