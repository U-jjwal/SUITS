const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const users = require("../repositories/users");
const { dataDir } = require("../config");
function getJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set in production.");
  }
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const secretPath = path.join(dataDir, ".jwt-secret");
  if (!fs.existsSync(secretPath)) {
    fs.writeFileSync(secretPath, crypto.randomBytes(48), { flag: "wx" });
  }
  return fs.readFileSync(secretPath);
}

const jwtSecret = getJwtSecret();
function signToken(user) {
  const header = Buffer.from(
    JSON.stringify({ alg: "HS256", typ: "JWT" }),
  ).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      sub: String(user.id),
      aud: "suits-mongodb",
      role: user.role,
      exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
    }),
  ).toString("base64url");
  const input = `${header}.${payload}`;
  const signature = crypto
    .createHmac("sha256", jwtSecret)
    .update(input)
    .digest("base64url");
  return `${input}.${signature}`;
}

async function verifyToken(token) {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const input = `${parts[0]}.${parts[1]}`;
  const expected = crypto
    .createHmac("sha256", jwtSecret)
    .update(input)
    .digest();
  let actual;
  let userId;
  try {
    const header = JSON.parse(
      Buffer.from(parts[0], "base64url").toString("utf8"),
    );
    actual = Buffer.from(parts[2], "base64url");
    const payload = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf8"),
    );
    if (header.alg !== "HS256" || header.typ !== "JWT") return null;
    if (
      actual.length !== expected.length ||
      !crypto.timingSafeEqual(actual, expected)
    )
      return null;
    if (
      payload.aud !== "suits-mongodb" ||
      !Number.isSafeInteger(Number(payload.sub)) ||
      !Number.isFinite(payload.exp) ||
      payload.exp <= Date.now() / 1000
    )
      return null;
    userId = Number(payload.sub);
  } catch {
    return null;
  }
  // Database failures must propagate instead of looking like an invalid session.
  return users.findUser(userId);
}

function cookieToken(req) {
  const cookie = req.headers.cookie || "";
  const match = cookie.match(/(?:^|;\s*)suits_session=([^;]+)/);
  try {
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

function setSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `suits_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800${secure}`,
  );
}

function clearSessionCookie(res) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `suits_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`,
  );
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    ...(user.subscription ? { subscription: user.subscription } : {}),
  };
}

function safeCompare(a, b) {
  const left = Buffer.from(String(a || ""));
  const right = Buffer.from(String(b || ""));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

module.exports = {
  signToken,
  verifyToken,
  cookieToken,
  setSessionCookie,
  clearSessionCookie,
  publicUser,
  safeCompare,
};
