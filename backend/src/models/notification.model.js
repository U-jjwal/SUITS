const { numericId } = require("./user.model");

/**
 * MongoDB JSON schema validator for the `notifications` collection.
 */
const notificationSchema = {
  bsonType: "object",
  required: ["_id", "userId", "title", "body", "read", "createdAt"],
  properties: {
    _id: numericId,
    userId: numericId,
    title: { bsonType: "string", minLength: 1, maxLength: 160 },
    body: { bsonType: "string", minLength: 1, maxLength: 500 },
    link: { bsonType: "string", maxLength: 200 },
    read: { bsonType: "bool" },
    createdAt: { bsonType: "date" },
  },
};

module.exports = { notificationSchema };
