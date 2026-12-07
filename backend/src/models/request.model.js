const { numericId } = require("./user.model");

/**
 * MongoDB JSON schema validator for the `requests` collection
 * (consultation requests, booked call slots, documents, and post-call notes).
 */
const requestSchema = {
  bsonType: "object",
  required: ["_id", "clientId", "lawyerId", "issue", "status", "createdAt"],
  properties: {
    _id: numericId,
    clientId: numericId,
    lawyerId: numericId,
    issue: { bsonType: "string", minLength: 1, maxLength: 3000 },
    status: { enum: ["Pending", "Accepted", "Declined", "Cancelled"] },
    createdAt: { bsonType: "date" },
  },
};

module.exports = { requestSchema };
