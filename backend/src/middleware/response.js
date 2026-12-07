/**
 * Send a non-cacheable JSON response.
 */
const json = (res, status, body) =>
  res.status(status).set("Cache-Control", "no-store").json(body);

/**
 * Send a standardized JSON error response: { error: "message" }.
 */
const fail = (res, status, error) => json(res, status, { error });

/**
 * Ensure the parsed request body is a plain JSON object.
 */
const readBody = async (req) => {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    throw Object.assign(new Error("Request body must be a JSON object."), {
      status: 400,
    });
  }
  return req.body;
};

module.exports = { json, fail, readBody };
