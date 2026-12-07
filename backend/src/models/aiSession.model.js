const { numericId } = require("./user.model");

/**
 * MongoDB JSON schema validator for the `ai_sessions` collection
 * (persists multi-turn AI Legal Advisor chat history per user).
 */
const aiSessionSchema = {
  bsonType: "object",
  required: ["_id", "userId", "title", "messages", "createdAt", "updatedAt"],
  properties: {
    _id: numericId,
    userId: numericId,
    title: { bsonType: "string", minLength: 1, maxLength: 160 },
    messages: { bsonType: "array" },
    createdAt: { bsonType: "date" },
    updatedAt: { bsonType: "date" },
  },
};

module.exports = { aiSessionSchema };
