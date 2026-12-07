const { numericId, userSchema } = require("./user.model");
const { requestSchema } = require("./request.model");
const { messageSchema } = require("./message.model");
const { reviewSchema } = require("./review.model");
const { notificationSchema } = require("./notification.model");
const { firmSchema } = require("./firm.model");
const { aiSessionSchema } = require("./aiSession.model");

module.exports = {
  numericId,
  userSchema,
  requestSchema,
  messageSchema,
  reviewSchema,
  notificationSchema,
  firmSchema,
  aiSessionSchema,
};
