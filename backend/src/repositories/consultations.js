const { getDatabase, nextId } = require("../database");

const messagesCol = () => getDatabase().collection("messages");
const reviewsCol = () => getDatabase().collection("reviews");

/**
 * List all in-app messages for a consultation request in chronological order.
 */
async function listMessages(requestId) {
  const docs = await messagesCol()
    .find({ requestId })
    .sort({ _id: 1 })
    .toArray();

  return docs.map(({ _id, ...msg }) => ({ id: _id, ...msg }));
}

/**
 * Store a new consultation chat message.
 */
async function createMessage(requestId, sender, text) {
  const doc = {
    _id: await nextId("messages"),
    requestId,
    senderId: sender.id,
    senderName: sender.name,
    senderRole: sender.role,
    text,
    createdAt: new Date(),
  };

  await messagesCol().insertOne(doc);
  const { _id, ...msg } = doc;
  return { id: _id, ...msg };
}

/**
 * List verified client reviews for an advocate.
 */
async function listReviews(lawyerId) {
  const docs = await reviewsCol()
    .find({ lawyerId })
    .sort({ _id: -1 })
    .toArray();

  return docs.map(({ _id, ...rev }) => ({ id: _id, ...rev }));
}

/**
 * Create a verified review (one review per accepted consultation request).
 */
async function createReview({
  requestId,
  clientId,
  clientName,
  lawyerId,
  rating,
  comment,
}) {
  const doc = {
    _id: await nextId("reviews"),
    requestId,
    clientId,
    clientName,
    lawyerId,
    rating,
    comment,
    createdAt: new Date(),
  };

  await reviewsCol().insertOne(doc);
  const { _id, ...rev } = doc;
  return { id: _id, ...rev };
}

module.exports = {
  listMessages,
  createMessage,
  listReviews,
  createReview,
};
