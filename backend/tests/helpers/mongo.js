const { MongoMemoryServer } = require("mongodb-memory-server-core");
const { readFileSync } = require("node:fs");
const os = require("node:os");
const path = require("node:path");
async function createTestMongo() {
  const binary = {
    version: process.env.MONGOMS_VERSION || "7.0.24",
    downloadDir:
      process.env.MONGOMS_DOWNLOAD_DIR ||
      path.join(os.tmpdir(), "suits-mongodb-binaries"),
  };
  // MongoDB does not publish Kali builds; Ubuntu 22.04 uses compatible OpenSSL 3.
  if (
    process.platform === "linux" &&
    readFileSync("/etc/os-release", "utf8").includes("ID=kali")
  ) {
    binary.os = { os: "linux", dist: "ubuntu", release: "22.04" };
  }
  return MongoMemoryServer.create({
    binary,
    instance: { dbName: "suits_test" },
  });
}
module.exports = { createTestMongo };
