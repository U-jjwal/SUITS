const { getDatabase, nextId } = require("../database");

const collection = () => getDatabase().collection("users");
const withId = (document) =>
  document ? { ...document, id: document._id } : null;

const publicProjection = {
  name: 1,
  email: 1,
  role: 1,
  status: 1,
  subscription: 1,
};

/**
 * Find a user by numeric ID with public-safe fields only.
 */
async function findUser(id) {
  return withId(
    await collection().findOne({ _id: id }, { projection: publicProjection }),
  );
}

/**
 * Find a user by email (case-insensitive collation). Used during login.
 */
async function findByEmail(email) {
  return withId(
    await collection().findOne(
      { email },
      { collation: { locale: "en", strength: 2 } },
    ),
  );
}

/**
 * Create a new user with an atomic numeric ID.
 */
async function createUser(fields) {
  const document = {
    ...fields,
    _id: await nextId("users"),
    createdAt: new Date(),
  };

  await collection().insertOne(document);
  return withId(document);
}

/**
 * List all verified advocates for the public directory.
 */
async function listLawyers() {
  const documents = await collection()
    .find(
      { role: "lawyer", status: "Verified" },
      {
        projection: {
          name: 1,
          practiceArea: 1,
          city: 1,
          experienceYears: 1,
          languages: 1,
          consultationFee: 1,
          rating: 1,
          reviewsCount: 1,
          avatarUrl: 1,
          bio: 1,
          firmId: 1,
          firmName: 1,
          sessions: 1,
          achievements: 1,
          caseStudies: 1,
        },
      },
    )
    .sort({ name: 1, _id: 1 })
    .toArray();

  return documents.map(({ _id, ...profile }) => ({ id: _id, ...profile }));
}

/**
 * Get the full public profile of a verified advocate and increment profile views.
 */
async function findLawyerProfile(id) {
  const doc = await collection().findOne(
    { _id: id, role: "lawyer", status: "Verified" },
    { projection: { passwordHash: 0, passwordSalt: 0, email: 0 } },
  );
  if (doc) {
    await collection().updateOne({ _id: id }, { $inc: { profileViews: 1 } });
  }
  return withId(doc);
}

/**
 * Get the logged-in advocate's own profile (for editing in Advocate Studio).
 */
async function getOwnLawyerProfile(id) {
  return withId(
    await collection().findOne(
      { _id: id, role: "lawyer" },
      { projection: { passwordHash: 0, passwordSalt: 0 } },
    ),
  );
}

/**
 * Update an advocate's profile fields, case studies, certificates, or sessions.
 */
async function updateLawyerProfile(id, fields) {
  const result = await collection().updateOne(
    { _id: id, role: "lawyer" },
    { $set: fields },
  );
  return result.matchedCount === 1;
}

/**
 * Check if a verified advocate exists by ID before creating a request.
 */
async function findVerifiedLawyer(id) {
  return withId(
    await collection().findOne(
      { _id: id, role: "lawyer", status: "Verified" },
      { projection: { _id: 1 } },
    ),
  );
}

/**
 * List all advocates awaiting administrator verification.
 */
async function pendingLawyers() {
  const documents = await collection()
    .find(
      { role: "lawyer", status: "Verification pending" },
      {
        projection: {
          name: 1,
          email: 1,
          barNumber: 1,
          practiceArea: 1,
          city: 1,
          status: 1,
          createdAt: 1,
        },
      },
    )
    .sort({ _id: 1 })
    .toArray();

  return documents.map(({ _id, ...profile }) => ({ id: _id, ...profile }));
}

/**
 * Approve a pending advocate so they appear in the public directory.
 */
async function approveLawyer(id) {
  const result = await collection().updateOne(
    { _id: id, role: "lawyer", status: "Verification pending" },
    { $set: { status: "Verified" } },
  );
  return result.modifiedCount === 1;
}

/**
 * Reject a pending advocate application.
 */
async function rejectLawyer(id) {
  const result = await collection().updateOne(
    { _id: id, role: "lawyer", status: "Verification pending" },
    { $set: { status: "Rejected" } },
  );
  return result.modifiedCount === 1;
}

/**
 * Get high-level platform metrics for the Admin Dashboard.
 */
async function getPlatformStats() {
  const db = getDatabase();
  const [clients, verifiedLawyers, pendingCount, totalRequests, paidAgg] =
    await Promise.all([
      collection().countDocuments({ role: "client" }),
      collection().countDocuments({ role: "lawyer", status: "Verified" }),
      collection().countDocuments({
        role: "lawyer",
        status: "Verification pending",
      }),
      db.collection("requests").countDocuments(),
      db
        .collection("requests")
        .aggregate([
          { $match: { paymentStatus: "Paid" } },
          { $group: { _id: null, total: { $sum: "$amount" } } },
        ])
        .toArray(),
    ]);

  return {
    clients,
    verifiedLawyers,
    pendingLawyers: pendingCount,
    totalRequests,
    totalRevenue: paidAgg[0]?.total || 0,
  };
}

/**
 * Get booking, revenue, and profile-view analytics for a logged-in advocate.
 */
async function getLawyerAnalytics(lawyerId) {
  const db = getDatabase();
  const [lawyer, reqs] = await Promise.all([
    collection().findOne(
      { _id: lawyerId },
      { projection: { profileViews: 1, rating: 1, reviewsCount: 1 } },
    ),
    db.collection("requests").find({ lawyerId }).toArray(),
  ]);

  const accepted = reqs.filter((r) => r.status === "Accepted").length;
  const pending = reqs.filter((r) => r.status === "Pending").length;
  const revenue = reqs
    .filter((r) => r.paymentStatus === "Paid" && r.status !== "Declined")
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);

  return {
    profileViews: lawyer?.profileViews || 0,
    rating: lawyer?.rating || null,
    reviewsCount: lawyer?.reviewsCount || 0,
    totalBookings: reqs.length,
    acceptedBookings: accepted,
    pendingBookings: pending,
    totalRevenue: revenue,
  };
}

/**
 * Recompute an advocate's average rating and review count after a new review.
 */
async function refreshLawyerRating(lawyerId) {
  const db = getDatabase();
  const agg = await db
    .collection("reviews")
    .aggregate([
      { $match: { lawyerId } },
      {
        $group: {
          _id: null,
          avg: { $avg: "$rating" },
          count: { $sum: 1 },
        },
      },
    ])
    .toArray();

  if (agg[0]) {
    await collection().updateOne(
      { _id: lawyerId },
      {
        $set: {
          rating: Math.round(agg[0].avg * 10) / 10,
          reviewsCount: agg[0].count,
        },
      },
    );
  }
}

/**
 * Update a user's scrypt password hash and salt.
 */
async function updateUserPassword(id, passwordHash, passwordSalt) {
  const result = await collection().updateOne(
    { _id: id },
    { $set: { passwordHash, passwordSalt } },
  );
  return result.matchedCount === 1;
}

/**
 * Delete a user account (DPDP right-to-erasure support).
 */
async function deleteUserAccount(id) {
  const result = await collection().deleteOne({ _id: id });
  return result.deletedCount === 1;
}

module.exports = {
  findUser,
  findByEmail,
  createUser,
  listLawyers,
  findLawyerProfile,
  getOwnLawyerProfile,
  updateLawyerProfile,
  findVerifiedLawyer,
  pendingLawyers,
  approveLawyer,
  rejectLawyer,
  getPlatformStats,
  getLawyerAnalytics,
  refreshLawyerRating,
  updateUserPassword,
  deleteUserAccount,
};
