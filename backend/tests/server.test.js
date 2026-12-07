const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { after, before, test } = require("node:test");

const root = path.resolve(__dirname, "../..");
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "suits-test-"));
let serverProcess;
let mongo;
let baseUrl;
let clientCookie;
const adminToken = "test-admin-token";

async function findPort() {
  const listener = http.createServer();
  await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
  const { port } = listener.address();
  await new Promise((resolve) => listener.close(resolve));
  return port;
}

async function waitForServer() {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/api/me`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Suits server did not start in time.");
}

async function call(
  route,
  { method = "GET", body, cookie, headers = {} } = {},
) {
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(cookie ? { cookie } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    response,
    data: await response.json(),
    cookie: response.headers.get("set-cookie")?.split(";")[0],
  };
}

before(async () => {
  mongo = await require("./helpers/mongo").createTestMongo();
  process.env.MONGODB_URI = mongo.getUri();
  process.env.MONGODB_DB_NAME = "suits_test";
  const { connectDatabase, closeDatabase } = require("../src/database");
  const db = await connectDatabase();
  const crypto = require("node:crypto");
  const salt = crypto.randomBytes(16);
  await db.collection("users").insertOne({
    _id: 99,
    name: "Legacy Client",
    email: "legacy@example.com",
    passwordHash: crypto.scryptSync("LegacyPass8", salt, 64).toString("hex"),
    passwordSalt: salt.toString("hex"),
    role: "client",
    status: "Active",
    createdAt: new Date(),
  });
  await db
    .collection("counters")
    .updateOne({ _id: "users" }, { $set: { value: 99 } });
  await closeDatabase();
  const port = await findPort();
  baseUrl = `http://127.0.0.1:${port}`;
  serverProcess = spawn(
    process.execPath,
    [path.join(root, "backend/src/server.js")],
    {
    cwd: root,
    env: {
      ...process.env,
      SUITS_DATA_DIR: dataDir,
      PORT: String(port),
      SUITS_ADMIN_TOKEN: adminToken,
    },
    stdio: "ignore",
  });
  await waitForServer();
});

after(async () => {
  if (
    serverProcess &&
    serverProcess.exitCode === null &&
    !serverProcess.killed
  ) {
    serverProcess.kill();
    await new Promise((resolve) => serverProcess.once("exit", resolve));
  }
  if (mongo) await mongo.stop();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

test("registration validation, lawyer approval, and client request lifecycle", async () => {
  const client = await call("/api/register", {
    method: "POST",
    body: {
      name: "Test Client",
      email: "client@example.com",
      password: "ClientPass8",
      confirmPassword: "ClientPass8",
      role: "client",
    },
  });
  assert.equal(client.response.status, 201);
  clientCookie = client.cookie;
  assert.equal(client.data.user.status, "Active");

  const mismatch = await call("/api/register", {
    method: "POST",
    body: {
      name: "Mismatch",
      email: "mismatch@example.com",
      password: "Password8",
      confirmPassword: "Password9",
      role: "client",
    },
  });
  assert.equal(mismatch.response.status, 400);
  const duplicate = await call("/api/register", {
    method: "POST",
    body: {
      name: "Duplicate",
      email: "CLIENT@example.com",
      password: "ClientPass8",
      confirmPassword: "ClientPass8",
      role: "client",
    },
  });
  assert.equal(duplicate.response.status, 409);

  const lawyer = await call("/api/register", {
    method: "POST",
    body: {
      name: "Test Lawyer",
      email: "lawyer@example.com",
      password: "LawyerPass8",
      confirmPassword: "LawyerPass8",
      role: "lawyer",
      barNumber: "BC-123",
      practiceArea: "Family Law",
      city: "Pune",
    },
  });
  assert.equal(lawyer.response.status, 201);
  assert.equal(lawyer.data.user.status, "Verification pending");
  assert.equal((await call("/api/lawyers")).data.lawyers.length, 0);

  const pending = await call("/api/admin/lawyers/pending", {
    headers: { "x-admin-token": adminToken },
  });
  assert.equal(pending.data.lawyers[0].id, lawyer.data.user.id);
  const approval = await call(
    `/api/admin/lawyers/${lawyer.data.user.id}/approve`,
    {
      method: "POST",
      headers: { "x-admin-token": adminToken },
    },
  );
  assert.equal(approval.response.status, 200);
  const directory = await call("/api/lawyers?practiceArea=family&city=pune");
  assert.equal(directory.data.lawyers.length, 1);

  const sent = await call("/api/requests", {
    method: "POST",
    cookie: client.cookie,
    body: { lawyerId: lawyer.data.user.id, issue: "Need legal help" },
  });
  assert.equal(sent.response.status, 201);
  const incoming = await call("/api/requests", { cookie: lawyer.cookie });
  assert.equal(incoming.data.requests.length, 1);
  const update = await call(`/api/requests/${incoming.data.requests[0].id}`, {
    method: "PATCH",
    cookie: lawyer.cookie,
    body: { status: "Accepted" },
  });
  assert.equal(update.response.status, 200);
  assert.equal(
    (await call("/api/requests", { cookie: client.cookie })).data.requests[0]
      .status,
    "Accepted",
  );

  const login = await call("/api/login", {
    method: "POST",
    body: { email: "client@example.com", password: "ClientPass8" },
  });
  assert.equal(login.response.status, 200);
  assert.equal(
    (await call("/api/me", { cookie: login.cookie })).data.user.name,
    "Test Client",
  );
});

test("access controls reject anonymous requests, other clients and other lawyers", async () => {
  assert.equal((await call("/api/requests")).response.status, 401);
  const other = await call("/api/register", {
    method: "POST",
    body: {
      name: "Other client",
      email: "other@example.com",
      password: "Password8",
      confirmPassword: "Password8",
      role: "client",
    },
  });
  assert.equal(
    (await call("/api/requests", { cookie: other.cookie })).data.requests
      .length,
    0,
  );
  assert.equal(
    (
      await call("/api/requests", {
        method: "POST",
        cookie: other.cookie,
        body: { lawyerId: "not-an-id", issue: "Test" },
      })
    ).response.status,
    400,
  );
  assert.equal(
    (
      await call("/api/requests/1", {
        method: "PATCH",
        cookie: other.cookie,
        body: { status: "Accepted" },
      })
    ).response.status,
    403,
  );
  const lawyer = await call("/api/register", {
    method: "POST",
    body: {
      name: "Unassigned lawyer",
      email: "other-lawyer@example.com",
      password: "Password8",
      confirmPassword: "Password8",
      role: "lawyer",
      barNumber: "TEST2",
      practiceArea: "Property Law",
      city: "Pune",
    },
  });
  assert.equal(
    (
      await call("/api/requests/1", {
        method: "PATCH",
        cookie: lawyer.cookie,
        body: { status: "Declined" },
      })
    ).response.status,
    404,
  );
  assert.equal((await call("/api/admin/lawyers/pending")).response.status, 403);
  assert.equal(
    (
      await call(`/api/admin/lawyers/${lawyer.data.user.id}/approve`, {
        method: "POST",
      })
    ).response.status,
    403,
  );
  assert.equal(
    (
      await call("/api/requests", {
        method: "POST",
        cookie: other.cookie,
        body: { lawyerId: lawyer.data.user.id, issue: "Test" },
      })
    ).response.status,
    404,
  );
});
test("origin, malformed JSON, body shape and expired session checks", async () => {
  assert.equal(
    (
      await call("/api/login", {
        method: "POST",
        body: {},
        headers: { origin: "https://untrusted.example" },
      })
    ).response.status,
    403,
  );
  const bad = await fetch(`${baseUrl}/api/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{bad",
  });
  assert.equal(bad.status, 400);
  assert.equal(
    (await call("/api/login", { method: "POST", body: [] })).response.status,
    400,
  );
  const crypto = require("node:crypto");
  const header = Buffer.from(
    JSON.stringify({ alg: "HS256", typ: "JWT" }),
  ).toString("base64url");
  for (const exp of [0, undefined]) {
    const payload = Buffer.from(
      JSON.stringify({ sub: "1", aud: "suits-mongodb", exp }),
    ).toString("base64url");
    const signature = crypto
      .createHmac("sha256", fs.readFileSync(path.join(dataDir, ".jwt-secret")))
      .update(`${header}.${payload}`)
      .digest("base64url");
    assert.equal(
      (
        await call("/api/me", {
          cookie: `suits_session=${header}.${payload}.${signature}`,
        })
      ).data.user,
      null,
    );
  }
  assert.equal(
    (await call("/api/me", { cookie: "suits_session=%XX" })).data.user,
    null,
  );
  // A valid token from the SQLite era must not bind to an unrelated new MongoDB ID.
  const oldPayload = Buffer.from(
    JSON.stringify({ sub: "99", exp: Math.floor(Date.now() / 1000) + 3600 }),
  ).toString("base64url");
  const oldSignature = crypto
    .createHmac("sha256", fs.readFileSync(path.join(dataDir, ".jwt-secret")))
    .update(`${header}.${oldPayload}`)
    .digest("base64url");
  assert.equal(
    (
      await call("/api/me", {
        cookie: `suits_session=${header}.${oldPayload}.${oldSignature}`,
      })
    ).data.user,
    null,
  );
  const oversized = await call("/api/login", {
    method: "POST",
    body: { password: "a".repeat(25000) },
  });
  assert.equal(oversized.response.status, 413);
});
test("content exposes bilingual drafts honestly and rejects missing guides", async () => {
  const guides = await call("/api/guides");
  assert.equal(guides.data.preview, true);
  assert.equal(guides.data.guides.length, 3);
  for (const g of guides.data.guides) {
    assert.equal(g.status, "draft");
    assert.equal(g.reviewer, null);
    assert.ok(g.title.hi);
    assert.ok(g.checklist.length);
  }
  assert.equal((await call("/api/guides/missing")).response.status, 404);
  assert.equal((await call("/api/categories")).data.categories.length, 6);
  assert.equal((await call("/api/missing")).response.status, 404);
});
test('advisor sessions persist full turns and enforce ownership', async () => {
  const first = await call('/api/advisor', { method: 'POST', cookie: clientCookie, body: { question: 'My builder delayed possession under RERA' } });
  assert.equal(first.response.status, 200);
  assert.ok(first.data.sessionId);
  const id = first.data.sessionId;
  const resumed = await call('/api/advisor', { method: 'POST', cookie: clientCookie, body: { question: 'What documents should I keep?', sessionId: id } });
  assert.equal(resumed.data.sessionId, id);
  const saved = await call(`/api/advisor/sessions/${id}`, { cookie: clientCookie });
  assert.equal(saved.data.session.messages.length, 4);
  assert.equal(saved.data.session.messages[0].text, 'My builder delayed possession under RERA');
  const guest = await call(`/api/advisor/sessions/${id}`);
  assert.equal(guest.response.status, 401);
  const missing = await call('/api/advisor', { method:'POST', cookie:clientCookie, body:{ question:'Continue', sessionId:99999999 } });
  assert.equal(missing.response.status, 404);
});

test("request transitions are final and logout clears the browser cookie", async () => {
  const login = await call("/api/login", {
    method: "POST",
    body: { email: "lawyer@example.com", password: "LawyerPass8" },
  });
  assert.equal(
    (
      await call("/api/requests/1", {
        method: "PATCH",
        cookie: login.cookie,
        body: { status: "Declined" },
      })
    ).response.status,
    404,
  );
  const logout = await call("/api/logout", {
    method: "POST",
    cookie: login.cookie,
    body: {},
  });
  assert.equal(logout.response.status, 200);
  assert.match(logout.response.headers.get("set-cookie"), /Max-Age=0/);
});
test("existing MongoDB account and password hash remain usable", async () => {
  const legacy = await call("/api/login", {
    method: "POST",
    body: { email: "legacy@example.com", password: "LegacyPass8" },
  });
  assert.equal(legacy.response.status, 200);
  assert.equal(legacy.data.user.id, 99);
  assert.equal(
    (await call("/api/me", { cookie: legacy.cookie })).data.user.name,
    "Legacy Client",
  );
});
test("authentication throttling returns a JSON error", async () => {
  let result;
  for (let i = 0; i < 31; i++)
    result = await call("/api/login", {
      method: "POST",
      body: { email: "none@example.com", password: "wrong" },
    });
  assert.equal(result.response.status, 429);
  assert.match(result.data.error, /Too many/);
});

test("database outage reports unavailability without clearing an authenticated session", async () => {
  await mongo.stop();
  const response = await call("/api/requests", { cookie: clientCookie });
  assert.equal(response.response.status, 503);
  assert.match(response.data.error, /database is temporarily unavailable/);
  assert.equal(response.response.headers.get("set-cookie"), null);
  assert.equal((await call("/api/health")).response.status, 503);
});

