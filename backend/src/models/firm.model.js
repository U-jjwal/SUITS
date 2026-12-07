const { numericId } = require("./user.model");

/**
 * MongoDB JSON schema validator for the `firms` collection (Law Firms & Chambers).
 */
const firmSchema = {
  bsonType: "object",
  required: ["_id", "name", "city", "createdAt"],
  properties: {
    _id: numericId,
    name: { bsonType: "string", minLength: 2, maxLength: 140 },
    city: { bsonType: "string", minLength: 1, maxLength: 80 },
    tagline: { bsonType: "string", maxLength: 220 },
    about: { bsonType: "string", maxLength: 2000 },
    foundedYear: { bsonType: "string", maxLength: 12 },
    createdAt: { bsonType: "date" },
  },
};

module.exports = { firmSchema };
