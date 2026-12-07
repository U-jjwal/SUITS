const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
test("production serves direct frontend routes and hides unreviewed guides", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "suits-prod-"));
  const mongo = await require("./helpers/mongo").createTestMongo();
  const child = spawn(
    process.execPath,
    [
      "-e",
      "require('./backend/src/database').connectDatabase().then(()=>{const app=require('./backend/src/app');const server=app.listen(0,'127.0.0.1',()=>console.log(server.address().port));});",
    ],
    {
      cwd: path.resolve(__dirname, "../.."),
      env: {
        ...process.env,
        NODE_ENV: "production",
        MONGODB_URI: mongo.getUri(),
        MONGODB_DB_NAME: "suits_test",
        JWT_SECRET: "test-production-secret-not-for-real-use",
        APP_ORIGIN: "http://localhost:3000",
        SUITS_DATA_DIR: dir,
      },
    },
  );
  let serverError = "";
  child.stderr.on("data", (d) => (serverError += d.toString()));
  try {
    const port = await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error(serverError || "Server timeout")),
        8000,
      );
      child.stdout.once("data", (d) => {
        clearTimeout(timer);
        resolve(Number(d.toString().trim()));
      });
      child.once("exit", () => {
        clearTimeout(timer);
        reject(new Error(serverError));
      });
    });
    const base = `http://127.0.0.1:${port}`;
    const data = await (await fetch(base + "/api/guides")).json();
    assert.deepEqual(data.guides, []);
    assert.equal(data.preview, false);
    assert.equal((await fetch(base + "/api/guides/property")).status, 404);
    const page = await fetch(base + "/guides/property");
    assert.equal(page.status, 200);
    assert.match(await page.text(), /id="root"/);
  } finally {
    if (child.exitCode === null) {
      child.kill();
      await new Promise((resolve) => child.once("exit", resolve));
    }
    await mongo.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
