const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const root = __dirname;
const dataDir = path.resolve(process.env.SUITS_DATA_DIR || path.join(root, "data"));
fs.mkdirSync(dataDir, { recursive: true });

function getJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set in production.");
  }
  const secretPath = path.join(dataDir, ".jwt-secret");
  if (!fs.existsSync(secretPath)) {
    fs.writeFileSync(secretPath, crypto.randomBytes(48), { flag: "wx" });
  }
  return fs.readFileSync(secretPath);
}

const jwtSecret = getJwtSecret();
const db = new DatabaseSync(path.join(dataDir, "suits.sqlite"));
db.exec(`
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('client', 'lawyer')),
    bar_number TEXT,
    practice_area TEXT,
    city TEXT,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS requests (
    id INTEGER PRIMARY KEY,
    client_id INTEGER NOT NULL REFERENCES users(id),
    lawyer_id INTEGER NOT NULL REFERENCES users(id),
    issue TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Accepted', 'Declined')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS requests_client_idx ON requests(client_id);
  CREATE INDEX IF NOT EXISTS requests_lawyer_idx ON requests(lawyer_id);
`);

const json = (res, status, body) => {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify(body));
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    let tooLarge = false;
    req.on("data", (chunk) => {
      if (tooLarge) return;
      data += chunk;
      if (data.length > 20000) {
        tooLarge = true;
        data = "";
      }
    });
    req.on("end", () => {
      if (tooLarge) {
        reject(Object.assign(new Error("Request body is too large."), { status: 413 }));
        return;
      }
      try {
        resolve(JSON.parse(data || "{}"));
      } catch {
        reject(Object.assign(new Error("Request body must be valid JSON."), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function signToken(user) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({
    sub: String(user.id),
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
  })).toString("base64url");
  const input = `${header}.${payload}`;
  const signature = crypto.createHmac("sha256", jwtSecret).update(input).digest("base64url");
  return `${input}.${signature}`;
}

function verifyToken(token) {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const input = `${parts[0]}.${parts[1]}`;
  const expected = crypto.createHmac("sha256", jwtSecret).update(input).digest();
  let actual;
  try {
    const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    actual = Buffer.from(parts[2], "base64url");
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    if (header.alg !== "HS256" || header.typ !== "JWT") return null;
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
    if (!Number.isInteger(Number(payload.sub)) || payload.exp <= Date.now() / 1000) return null;
    return db.prepare("SELECT id, name, email, role, status FROM users WHERE id = ?").get(Number(payload.sub)) || null;
  } catch {
    return null;
  }
}

function cookieToken(req) {
  const cookie = req.headers.cookie || "";
  const match = cookie.match(/(?:^|;\s*)suits_session=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function setSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `suits_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800${secure}`);
}

function clearSessionCookie(res) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `suits_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`);
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, status: user.status };
}

function fail(res, status, message) {
  json(res, status, { error: message });
}

function safeCompare(a, b) {
  const left = Buffer.from(String(a || ""));
  const right = Buffer.from(String(b || ""));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

async function handleApi(req, res, url) {
  const user = verifyToken(cookieToken(req));
  if (req.method === "GET" && url.pathname === "/api/me") {
    return user ? json(res, 200, { user: publicUser(user) }) : json(res, 200, { user: null });
  }
  if (req.method === "POST" && url.pathname === "/api/register") {
    const body = await readBody(req);
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const role = body.role;
    if (!name || name.length > 100) return fail(res, 400, "Enter your full name (up to 100 characters).");
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(res, 400, "Enter a valid email address.");
    if (!["client", "lawyer"].includes(role)) return fail(res, 400, "Choose Client or Lawyer.");
    if (password.length < 8 || password.length > 128) return fail(res, 400, "Password must be between 8 and 128 characters.");
    if (body.confirmPassword !== password) return fail(res, 400, "Passwords do not match.");
    let lawyerFields = {};
    if (role === "lawyer") {
      const barNumber = typeof body.barNumber === "string" ? body.barNumber.trim() : "";
      const practiceArea = typeof body.practiceArea === "string" ? body.practiceArea.trim() : "";
      const city = typeof body.city === "string" ? body.city.trim() : "";
      if (!barNumber || !practiceArea || !city || barNumber.length > 80 || practiceArea.length > 100 || city.length > 100) {
        return fail(res, 400, "Enter your Bar Council enrolment number, practice area, and city.");
      }
      lawyerFields = { barNumber, practiceArea, city };
    }
    const salt = crypto.randomBytes(16);
    const hash = crypto.scryptSync(password, salt, 64);
    try {
      const result = db.prepare(`
        INSERT INTO users (name, email, password_hash, password_salt, role, bar_number, practice_area, city, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(name, email, hash.toString("hex"), salt.toString("hex"), role,
        lawyerFields.barNumber || null, lawyerFields.practiceArea || null, lawyerFields.city || null,
        role === "lawyer" ? "Verification pending" : "Active");
      const created = db.prepare("SELECT id, name, email, role, status FROM users WHERE id = ?").get(Number(result.lastInsertRowid));
      setSessionCookie(res, signToken(created));
      return json(res, 201, { user: publicUser(created) });
    } catch (error) {
      if (error.errcode === 2067 || String(error.message).includes("UNIQUE constraint failed: users.email")) {
        return fail(res, 409, "An account with this email already exists.");
      }
      throw error;
    }
  }
  if (req.method === "POST" && url.pathname === "/api/login") {
    const body = await readBody(req);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const account = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
    if (!account || password.length > 128) return fail(res, 401, "Email or password is incorrect.");
    const hash = crypto.scryptSync(password, Buffer.from(account.password_salt, "hex"), 64);
    const savedHash = Buffer.from(account.password_hash, "hex");
    if (hash.length !== savedHash.length || !crypto.timingSafeEqual(hash, savedHash)) {
      return fail(res, 401, "Email or password is incorrect.");
    }
    setSessionCookie(res, signToken(account));
    return json(res, 200, { user: publicUser(account) });
  }
  if (req.method === "POST" && url.pathname === "/api/logout") {
    clearSessionCookie(res);
    return json(res, 200, { ok: true });
  }
  if (req.method === "GET" && url.pathname === "/api/lawyers") {
    const all = db.prepare(`
      SELECT id, name, practice_area AS practiceArea, city
      FROM users WHERE role = 'lawyer' AND status = 'Verified'
      ORDER BY name
    `).all();
    const search = (url.searchParams.get("name") || "").trim().toLowerCase();
    const area = (url.searchParams.get("practiceArea") || "").trim().toLowerCase();
    const city = (url.searchParams.get("city") || "").trim().toLowerCase();
    const includes = (value, filter) => !filter || value.toLowerCase().includes(filter);
    return json(res, 200, {
      lawyers: all.filter((lawyer) => includes(lawyer.name, search)
        && includes(lawyer.practiceArea, area) && includes(lawyer.city, city)),
      filters: {
        practiceAreas: [...new Set(all.map((lawyer) => lawyer.practiceArea))].sort(),
        cities: [...new Set(all.map((lawyer) => lawyer.city))].sort(),
      },
    });
  }
  if (url.pathname === "/api/requests" && req.method === "POST") {
    if (!user) return fail(res, 401, "Log in to send a request.");
    if (user.role !== "client") return fail(res, 403, "Only client accounts can send lawyer requests.");
    const body = await readBody(req);
    const issue = typeof body.issue === "string" ? body.issue.trim() : "";
    const lawyerId = Number(body.lawyerId);
    if (!issue || issue.length > 3000) return fail(res, 400, "Describe your issue (up to 3,000 characters).");
    const lawyer = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'lawyer' AND status = 'Verified'").get(lawyerId);
    if (!lawyer) return fail(res, 404, "This verified lawyer is not available.");
    db.prepare("INSERT INTO requests (client_id, lawyer_id, issue) VALUES (?, ?, ?)").run(user.id, lawyer.id, issue);
    return json(res, 201, { ok: true });
  }
  if (url.pathname === "/api/requests" && req.method === "GET") {
    if (!user) return fail(res, 401, "Log in to view your requests.");
    if (user.role === "client") {
      const requests = db.prepare(`
        SELECT r.id, r.issue, r.status, r.created_at AS createdAt,
          l.id AS lawyerId, l.name AS lawyerName, l.practice_area AS practiceArea, l.city
        FROM requests r JOIN users l ON l.id = r.lawyer_id
        WHERE r.client_id = ? ORDER BY r.id DESC
      `).all(user.id);
      return json(res, 200, { requests });
    }
    const requests = db.prepare(`
      SELECT r.id, r.issue, r.status, r.created_at AS createdAt,
        c.name AS clientName
      FROM requests r JOIN users c ON c.id = r.client_id
      WHERE r.lawyer_id = ? ORDER BY r.id DESC
    `).all(user.id);
    return json(res, 200, { requests });
  }
  const requestMatch = url.pathname.match(/^\/api\/requests\/(\d+)$/);
  if (requestMatch && req.method === "PATCH") {
    if (!user) return fail(res, 401, "Log in to update this request.");
    if (user.role !== "lawyer") return fail(res, 403, "Only the assigned lawyer can update a request.");
    const body = await readBody(req);
    if (!["Accepted", "Declined"].includes(body.status)) return fail(res, 400, "Choose Accept or Decline.");
    const result = db.prepare("UPDATE requests SET status = ? WHERE id = ? AND lawyer_id = ? AND status = 'Pending'")
      .run(body.status, Number(requestMatch[1]), user.id);
    if (!Number(result.changes)) return fail(res, 404, "This pending request was not found.");
    return json(res, 200, { ok: true });
  }
  const approveMatch = url.pathname.match(/^\/api\/admin\/lawyers\/(\d+)\/approve$/);
  if (req.method === "GET" && url.pathname === "/api/admin/lawyers/pending") {
    if (!process.env.SUITS_ADMIN_TOKEN || !safeCompare(req.headers["x-admin-token"], process.env.SUITS_ADMIN_TOKEN)) {
      return fail(res, 403, "Admin approval is not authorized.");
    }
    const lawyers = db.prepare(`
      SELECT id, name, email, bar_number AS barNumber, practice_area AS practiceArea, city, status
      FROM users WHERE role = 'lawyer' AND status = 'Verification pending'
      ORDER BY id
    `).all();
    return json(res, 200, { lawyers });
  }
  if (approveMatch && req.method === "POST") {
    if (!process.env.SUITS_ADMIN_TOKEN || !safeCompare(req.headers["x-admin-token"], process.env.SUITS_ADMIN_TOKEN)) {
      return fail(res, 403, "Admin approval is not authorized.");
    }
    const result = db.prepare("UPDATE users SET status = 'Verified' WHERE id = ? AND role = 'lawyer' AND status = 'Verification pending'")
      .run(Number(approveMatch[1]));
    if (!Number(result.changes)) return fail(res, 404, "Pending lawyer account was not found.");
    return json(res, 200, { ok: true });
  }
  return fail(res, 404, "API route not found.");
}

const files = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/index.html": ["index.html", "text/html; charset=utf-8"],
  "/style.css": ["style.css", "text/css; charset=utf-8"],
  "/animations.css": ["animations.css", "text/css; charset=utf-8"],
  "/script.js": ["script.js", "text/javascript; charset=utf-8"],
  "/animations.js": ["animations.js", "text/javascript; charset=utf-8"],
  "/statue.png": ["statue.png", "image/png"],
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname.startsWith("/api/")) return await handleApi(req, res, url);
    if (req.method !== "GET" && req.method !== "HEAD") return fail(res, 405, "Method not allowed.");
    const entry = files[url.pathname];
    if (!entry) return fail(res, 404, "Page not found.");
    const file = path.join(root, entry[0]);
    res.writeHead(200, {
      "Content-Type": entry[1],
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file).pipe(res);
  } catch (error) {
    if (!res.headersSent) fail(res, error.status || 500, error.status ? error.message : "The server could not complete this request.");
    else res.destroy(error);
    if (!error.status) console.error(error);
  }
});

const port = Number(process.env.PORT || 3000);
server.listen(port, () => console.log(`Suits server running at http://localhost:${port}`));
