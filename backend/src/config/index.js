const path = require("node:path");
const fs = require("node:fs");

// Project root directory (SUITS/).
const root = path.resolve(__dirname, "../../..");

// Preserve the development signing secret if upgrading an existing checkout.
const legacyData = path.join(root, "data");
const dataDir = path.resolve(
  process.env.SUITS_DATA_DIR ||
    (fs.existsSync(path.join(legacyData, ".jwt-secret"))
      ? legacyData
      : path.join(root, "backend/data")),
);

module.exports = {
  root,
  dataDir,
  port: Number(process.env.PORT || 3000),
  production: process.env.NODE_ENV === "production",
  mongoUri:
    process.env.MONGODB_URI ||
    process.env.MONGODB_URL ||
    "mongodb://127.0.0.1:27017/suits",
  mongoDbName: process.env.MONGODB_DB_NAME || undefined,
};
