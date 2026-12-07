const { createTestMongo } = require("./helpers/mongo");
(async () => {
  const mongo = await createTestMongo();
  process.env.MONGODB_URI = mongo.getUri();
  process.env.MONGODB_DB_NAME = "suits_browser";
  let stop;
  try {
    ({ stop } = await require("../src/server").startServer());
    let stopping = false;
    const cleanup = async () => {
      if (stopping) return;
      stopping = true;
      await stop();
      await mongo.stop();
    };
    process.removeAllListeners("SIGTERM");
    process.removeAllListeners("SIGINT");
    process.once("SIGTERM", () => cleanup().catch(() => process.exit(1)));
    process.once("SIGINT", () => cleanup().catch(() => process.exit(1)));
  } catch {
    await mongo.stop();
    console.error(
      "Could not start the isolated browser-test database or server.",
    );
    process.exitCode = 1;
  }
})();
