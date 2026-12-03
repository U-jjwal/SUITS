const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { after, before, test } = require("node:test");

const root = path.resolve(__dirname, "..");
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "suits-test-"));
let serverProcess;
let baseUrl;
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

async function call(route, { method = "GET", body, cookie, headers = {} } = {}) {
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
  const port = await findPort();
  baseUrl = `http://127.0.0.1:${port}`;
  serverProcess = spawn(process.execPath, [path.join(root, "server.js")], {
    cwd: root,
    env: { ...process.env, SUITS_DATA_DIR: dataDir, PORT: String(port), SUITS_ADMIN_TOKEN: adminToken },
    stdio: "ignore",
  });
  await waitForServer();
});

after(async () => {
  if (serverProcess && !serverProcess.killed) {
    serverProcess.kill();
    await new Promise((resolve) => serverProcess.once("exit", resolve));
  }
  fs.rmSync(dataDir, { recursive: true, force: true });
});

test("serves the isolated motion assets", async () => {
  const stylesheet = await fetch(`${baseUrl}/animations.css`);
  const script = await fetch(`${baseUrl}/animations.js`);
  assert.equal(stylesheet.status, 200);
  assert.equal(script.status, 200);
  assert.match(await stylesheet.text(), /headline-word-arrive/);
  assert.match(await script.text(), /IntersectionObserver/);
});

test("registration validation, lawyer approval, and client request lifecycle", async () => {
  const client = await call("/api/register", {
    method: "POST",
    body: { name: "Test Client", email: "client@example.com", password: "ClientPass8", confirmPassword: "ClientPass8", role: "client" },
  });
  assert.equal(client.response.status, 201);
  assert.equal(client.data.user.status, "Active");

  const mismatch = await call("/api/register", {
    method: "POST",
    body: { name: "Mismatch", email: "mismatch@example.com", password: "Password8", confirmPassword: "Password9", role: "client" },
  });
  assert.equal(mismatch.response.status, 400);
  const duplicate = await call("/api/register", {
    method: "POST",
    body: { name: "Duplicate", email: "CLIENT@example.com", password: "ClientPass8", confirmPassword: "ClientPass8", role: "client" },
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

  const pending = await call("/api/admin/lawyers/pending", { headers: { "x-admin-token": adminToken } });
  assert.equal(pending.data.lawyers[0].id, lawyer.data.user.id);
  const approval = await call(`/api/admin/lawyers/${lawyer.data.user.id}/approve`, {
    method: "POST",
    headers: { "x-admin-token": adminToken },
  });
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
  assert.equal((await call("/api/requests", { cookie: client.cookie })).data.requests[0].status, "Accepted");

  const login = await call("/api/login", {
    method: "POST",
    body: { email: "client@example.com", password: "ClientPass8" },
  });
  assert.equal(login.response.status, 200);
  assert.equal((await call("/api/me", { cookie: login.cookie })).data.user.name, "Test Client");
});
