const { MongoClient } = require("mongodb");
const { mongoUri, mongoDbName } = require("../config");
const {
  userSchema,
  requestSchema,
  messageSchema,
  reviewSchema,
  notificationSchema,
  firmSchema,
  aiSessionSchema,
} = require("../models");

let client;
let database;
let connecting;

/**
 * Create a MongoDB collection with JSON schema validation, or update the
 * validator if the collection already exists.
 */
async function ensureCollection(db, name, schema) {
  try {
    await db.createCollection(name, { validator: { $jsonSchema: schema } });
  } catch (error) {
    // Code 48 = NamespaceExists (keep existing validator updated as schemas evolve).
    if (error.code !== 48) throw error;
    await db
      .command({ collMod: name, validator: { $jsonSchema: schema } })
      .catch(() => {});
  }
}

/**
 * Initialize collections, schema validators, indexes, and atomic ID counters.
 */
async function initialize(db) {
  await ensureCollection(db, "users", userSchema);
  await ensureCollection(db, "requests", requestSchema);
  await ensureCollection(db, "messages", messageSchema);
  await ensureCollection(db, "reviews", reviewSchema);
  await ensureCollection(db, "notifications", notificationSchema);
  await ensureCollection(db, "firms", firmSchema);
  await ensureCollection(db, "ai_sessions", aiSessionSchema);

  // Indexes for case-insensitive unique emails, directory sorting, requests, chat, and reviews.
  await db.collection("users").createIndexes([
    {
      key: { email: 1 },
      name: "unique_email",
      unique: true,
      collation: { locale: "en", strength: 2 },
    },
    { key: { role: 1, status: 1, name: 1 }, name: "directory" },
  ]);

  await db.collection("requests").createIndexes([
    { key: { clientId: 1, _id: -1 }, name: "client_requests" },
    { key: { lawyerId: 1, _id: -1 }, name: "lawyer_requests" },
  ]);

  await db.collection("messages").createIndexes([
    { key: { requestId: 1, _id: 1 }, name: "request_messages" },
  ]);

  await db.collection("reviews").createIndexes([
    { key: { lawyerId: 1, _id: -1 }, name: "lawyer_reviews" },
    { key: { requestId: 1 }, name: "unique_request_review", unique: true },
  ]);

  await db.collection("notifications").createIndexes([
    { key: { userId: 1, _id: -1 }, name: "user_notifications" },
  ]);

  await db.collection("firms").createIndexes([
    { key: { name: 1 }, name: "firm_name" },
  ]);

  await db.collection("ai_sessions").createIndexes([
    { key: { userId: 1, updatedAt: -1 }, name: "user_ai_sessions" },
  ]);

  // Atomic numeric ID counters for all collections.
  for (const name of ["users", "requests", "messages", "reviews", "notifications", "firms", "ai_sessions"]) {
    await db
      .collection("counters")
      .updateOne(
        { _id: name },
        { $setOnInsert: { value: 0 } },
        { upsert: true },
      );
  }
}

/**
 * Connect to MongoDB (reusing an existing pool or in-flight connection).
 */
async function connectDatabase() {
  if (database) return database;
  if (connecting) return connecting;

  connecting = (async () => {
    const timeoutMs = Number(
      process.env.MONGODB_TIMEOUT_MS ||
        (mongoUri.startsWith("mongodb+srv://") ? 15000 : 5000),
    );

    const candidate = new MongoClient(mongoUri, {
      serverSelectionTimeoutMS: timeoutMs,
      connectTimeoutMS: timeoutMs,
      maxPoolSize: 10,
    });

    try {
      await candidate.connect();
      const db = candidate.db(mongoDbName);
      await initialize(db);

      client = candidate;
      database = db;
      return db;
    } catch (error) {
      await candidate.close();
      throw error;
    }
  })();

  try {
    return await connecting;
  } finally {
    connecting = null;
  }
}

/**
 * Return the active MongoDB database instance.
 */
function getDatabase() {
  if (!database) throw new Error("MongoDB has not been connected.");
  return database;
}

/**
 * Close the MongoDB connection pool during shutdown or tests.
 */
async function closeDatabase() {
  const current = client;
  database = null;
  client = null;
  if (current) await current.close();
}

/**
 * Atomically increment and return the next numeric ID for a collection.
 */
async function nextId(name) {
  const counter = await getDatabase()
    .collection("counters")
    .findOneAndUpdate(
      { _id: name },
      { $inc: { value: 1 } },
      { returnDocument: "after", includeResultMetadata: false },
    );

  if (!counter || !Number.isSafeInteger(counter.value)) {
    throw new Error("Invalid database ID counter.");
  }

  return counter.value;
}

module.exports = { connectDatabase, closeDatabase, getDatabase, nextId };
