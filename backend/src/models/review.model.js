const { numericId } = require("./user.model");

/**
 * MongoDB JSON schema validator for the `reviews` collection
 * (verified client ratings and feedback after an accepted consultation).
 */
const reviewSchema = {
  bsonType: "object",
  required: ["_id", "requestId", "clientId", "lawyerId", "rating", "createdAt"],
  properties: {
    _id: numericId,
    requestId: numericId,
    clientId: numericId,
    lawyerId: numericId,
    rating: { bsonType: ["int", "double"], minimum: 1, maximum: 5 },
    comment: { bsonType: "string", maxLength: 1000 },
    createdAt: { bsonType: "date" },
  },
};

module.exports = { reviewSchema };
