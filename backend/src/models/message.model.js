const { numericId } = require("./user.model");

/**
 * MongoDB JSON schema validator for the `messages` collection
 * (in-app messaging between client and advocate per consultation).
 */
const messageSchema = {
  bsonType: "object",
  required: ["_id", "requestId", "senderId", "senderName", "senderRole", "text", "createdAt"],
  properties: {
    _id: numericId,
    requestId: numericId,
    senderId: numericId,
    senderName: { bsonType: "string", minLength: 1, maxLength: 120 },
    senderRole: { enum: ["client", "lawyer"] },
    text: { bsonType: "string", minLength: 1, maxLength: 2000 },
    createdAt: { bsonType: "date" },
  },
};

module.exports = { messageSchema };
