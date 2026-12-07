const numericId = { bsonType: ["int", "long", "double"], minimum: 1 };

/**
 * MongoDB JSON schema validator for the `users` collection
 * (covers client, advocate, and administrator accounts).
 */
const userSchema = {
  bsonType: "object",
  required: [
    "_id",
    "name",
    "email",
    "passwordHash",
    "passwordSalt",
    "role",
    "status",
    "createdAt",
  ],
  properties: {
    _id: numericId,
    name: { bsonType: "string", minLength: 1, maxLength: 100 },
    email: { bsonType: "string", maxLength: 254 },
    passwordHash: { bsonType: "string" },
    passwordSalt: { bsonType: "string" },
    role: { enum: ["client", "lawyer", "admin"] },
    status: { enum: ["Active", "Verification pending", "Verified", "Rejected"] },
    createdAt: { bsonType: "date" },
  },
};

module.exports = { numericId, userSchema };
