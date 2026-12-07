const { before, after, test } = require("node:test");
const assert = require("node:assert/strict");
let mongo, database, users, requests;
before(async () => {
  mongo = await require("./helpers/mongo").createTestMongo();
  process.env.MONGODB_URI = mongo.getUri();
  process.env.MONGODB_DB_NAME = "repository_tests";
  database = require("../src/database");
  await database.connectDatabase();
  users = require("../src/repositories/users");
  requests = require("../src/repositories/requests");
});
after(async () => {
  if (database) await database.closeDatabase();
  if (mongo) await mongo.stop();
});
function fields(email, role = "client") {
  return {
    email,
    name: email,
    role,
    status: role === "lawyer" ? "Verification pending" : "Active",
    passwordHash: "hash",
    passwordSalt: "salt",
    practiceArea: "Property Law",
    city: "Pune",
    barNumber: role === "lawyer" ? "TEST" : null,
  };
}
test("concurrent creation allocates distinct numeric IDs and enforces unique email", async () => {
  const created = await Promise.all(
    Array.from({ length: 12 }, (_, i) =>
      users.createUser(fields(`user${i}@example.com`)),
    ),
  );
  assert.equal(new Set(created.map((user) => user.id)).size, 12);
  const attempts = await Promise.allSettled([
    users.createUser(fields("duplicate@example.com")),
    users.createUser(fields("DUPLICATE@example.com")),
  ]);
  assert.equal(attempts.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(
    attempts.find((r) => r.status === "rejected").reason.code,
    11000,
  );
});
test("request joins expose only the selected participants and one final status wins", async () => {
  const client = await users.createUser(fields("request-client@example.com"));
  const lawyer = await users.createUser(
    fields("request-lawyer@example.com", "lawyer"),
  );
  assert.equal(await users.findVerifiedLawyer(lawyer.id), null);
  await users.approveLawyer(lawyer.id);
  await requests.createRequest(client.id, lawyer.id, "A private summary");
  const incoming = await requests.listRequests(lawyer);
  assert.equal(incoming[0].clientName, client.name);
  assert.equal(incoming[0].passwordHash, undefined);
  const outgoing = await requests.listRequests(client);
  assert.equal(outgoing[0].lawyerName, lawyer.name);
  assert.equal(outgoing[0].lawyerId, lawyer.id);
  assert.equal(outgoing[0].practiceArea, "Property Law");
  const results = await Promise.all([
    requests.updateRequest(incoming[0].id, lawyer.id, "Accepted"),
    requests.updateRequest(incoming[0].id, lawyer.id, "Declined"),
  ]);
  assert.equal(results.filter(Boolean).length, 1);
  assert.deepEqual(
    await requests.listRequests({ id: 999999, role: "client" }),
    [],
  );
  const profiles = await users.listLawyers();
  assert.equal(profiles[0].passwordHash, undefined);
  assert.equal(profiles[0].email, undefined);
});
test("records survive reconnecting and validators reject invalid status", async () => {
  const account = await users.createUser(fields("persisted@example.com"));
  await database.closeDatabase();
  await database.connectDatabase();
  assert.equal((await users.findUser(account.id)).email, account.email);
  await assert.rejects(
    database
      .getDatabase()
      .collection("users")
      .updateOne({ _id: account.id }, { $set: { role: "administrator" } }),
    (error) => error.code === 121,
  );
});
