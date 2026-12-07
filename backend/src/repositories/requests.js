const { getDatabase, nextId } = require("../database");

const collection = () => getDatabase().collection("requests");

/**
 * Create a new consultation request or booked call slot.
 */
async function createRequest(clientId, lawyerId, issue, booking = {}) {
  const id = await nextId("requests");
  const document = {
    _id: id,
    clientId,
    lawyerId,
    issue,
    status: "Pending",
    documents: [],
    createdAt: new Date(),
  };

  if (booking.slot) document.slot = booking.slot;
  if (booking.paymentMethod) document.paymentMethod = booking.paymentMethod;
  if (booking.paymentStatus) document.paymentStatus = booking.paymentStatus;
  if (Number.isFinite(booking.amount)) document.amount = booking.amount;

  await collection().insertOne(document);
  return id;
}

/**
 * List all requests/bookings visible to the logged-in client or advocate.
 */
async function listRequests(user) {
  const isClient = user.role === "client";

  const records = await collection()
    .aggregate([
      { $match: isClient ? { clientId: user.id } : { lawyerId: user.id } },
      { $sort: { _id: -1 } },
      {
        $lookup: {
          from: "users",
          localField: isClient ? "lawyerId" : "clientId",
          foreignField: "_id",
          as: "person",
          pipeline: [
            { $project: { name: 1, practiceArea: 1, city: 1, avatarUrl: 1 } },
          ],
        },
      },
      { $unwind: "$person" },
      {
        $project: {
          _id: 0,
          id: "$_id",
          issue: 1,
          status: 1,
          createdAt: 1,
          slot: 1,
          paymentMethod: 1,
          paymentStatus: 1,
          amount: 1,
          meetingRoomId: 1,
          documents: 1,
          notes: 1,
          ...(isClient
            ? {
                lawyerId: 1,
                lawyerName: "$person.name",
                practiceArea: "$person.practiceArea",
                city: "$person.city",
                avatarUrl: "$person.avatarUrl",
              }
            : { clientId: 1, clientName: "$person.name" }),
        },
      },
    ])
    .toArray();

  // Preserve the API's UTC timestamp shape so existing clients remain compatible.
  return records.map((record) => ({
    ...record,
    createdAt: record.createdAt.toISOString().slice(0, 19).replace("T", " "),
  }));
}

/**
 * Fetch a request only if the caller is the assigned client or advocate.
 */
async function findRequestForParticipant(requestId, userId) {
  return collection().findOne({
    _id: requestId,
    $or: [{ clientId: userId }, { lawyerId: userId }],
  });
}

/**
 * Accept or decline a pending consultation request (one-way transition).
 * Accepting automatically assigns a unique call room ID.
 */
async function updateRequest(id, lawyerId, status) {
  const $set = { status };
  if (status === "Accepted") {
    $set.meetingRoomId = `SUITS-ROOM-${id}`;
  }

  const result = await collection().updateOne(
    { _id: id, lawyerId, status: "Pending" },
    { $set },
  );
  return result.modifiedCount === 1;
}

/**
 * Attach a pre-call document/evidence item to a consultation request.
 */
async function addDocument(requestId, doc) {
  const result = await collection().updateOne(
    { _id: requestId },
    { $push: { documents: doc } },
  );
  return result.matchedCount === 1;
}

/**
 * Save post-call summary & next steps written by the advocate.
 */
async function saveNotes(requestId, lawyerId, notes) {
  const result = await collection().updateOne(
    { _id: requestId, lawyerId },
    { $set: { notes: { ...notes, updatedAt: new Date() } } },
  );
  return result.matchedCount === 1;
}

/**
 * Reschedule the booked call slot or cancel a pending request.
 */
async function rescheduleSlot(requestId, slot) {
  const result = await collection().updateOne(
    { _id: requestId, status: { $in: ["Pending", "Accepted"] } },
    { $set: { slot } },
  );
  return result.matchedCount === 1;
}

async function cancelRequest(requestId, clientId) {
  const result = await collection().updateOne(
    { _id: requestId, clientId, status: "Pending" },
    { $set: { status: "Cancelled" } },
  );
  return result.modifiedCount === 1;
}

module.exports = {
  createRequest,
  listRequests,
  findRequestForParticipant,
  updateRequest,
  addDocument,
  saveNotes,
  rescheduleSlot,
  cancelRequest,
};
