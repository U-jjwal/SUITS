const { port, production } = require("./config");
const { connectDatabase, closeDatabase } = require("./database");
const { seedMockLawyers } = require("./database/seed");

/**
 * Connect to MongoDB, seed demo advocates if needed, and start Express.
 */
async function startServer() {
  if (production && !process.env.APP_ORIGIN) {
    throw new Error("APP_ORIGIN is required in production.");
  }
  if (production && !process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is required in production.");
  }

  const app = require("./app");
  await connectDatabase();
  await seedMockLawyers();

  const server = await new Promise((resolve, reject) => {
    const listener = app.listen(port, () => resolve(listener));
    listener.once("error", reject);
  });

  console.log(`SUITS API: http://localhost:${server.address().port}`);

  // Graceful shutdown: close HTTP connections and MongoDB pool cleanly.
  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;

    const timeout = setTimeout(() => process.exit(1), 10000).unref();
    server.closeIdleConnections();

    await new Promise((resolve) => server.close(resolve));
    await closeDatabase();
    clearTimeout(timeout);
  };

  for (const signal of ["SIGTERM", "SIGINT"]) {
    process.once(signal, () => {
      stop().catch(() => {
        process.exitCode = 1;
      });
    });
  }

  return { server, stop };
}

/**
 * CLI entrypoint for starting the SUITS backend.
 */
async function main() {
  try {
    await startServer();
  } catch {
    // Connection strings may contain credentials; never print the raw driver error.
    console.error(
      "SUITS failed to start. Check MongoDB availability, MONGODB_URI and the required environment settings.",
    );
    await closeDatabase();
    process.exitCode = 1;
  }
}

if (require.main === module) main();

module.exports = { startServer, main };
