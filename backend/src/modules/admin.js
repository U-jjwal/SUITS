const { Router } = require("express");
const users = require("../repositories/users");
const { json, fail } = require("../middleware/response");
const { safeCompare } = require("./session");

const router = Router();

/**
 * Authorize either a logged-in Admin account OR a valid x-admin-token header.
 */
function requireAdmin(req, res, next) {
  if (req.user?.role === "admin") return next();

  const token = process.env.SUITS_ADMIN_TOKEN;
  if (token && safeCompare(req.headers["x-admin-token"], token)) {
    return next();
  }

  return fail(res, 403, "Admin approval is not authorized.");
}

/**
 * Return platform-wide counts & paid booking revenue for the Admin Dashboard.
 */
router.get("/admin/stats", requireAdmin, async (req, res) => {
  const stats = await users.getPlatformStats();
  return json(res, 200, { stats });
});

/**
 * List advocates waiting for Bar Council enrolment verification.
 */
router.get("/admin/lawyers/pending", requireAdmin, async (req, res) => {
  const lawyers = await users.pendingLawyers();
  return json(res, 200, { lawyers });
});

/**
 * Approve a pending advocate account so it appears in the public directory.
 */
router.post("/admin/lawyers/:id/approve", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || !(await users.approveLawyer(id))) {
    return fail(res, 404, "Pending lawyer account was not found.");
  }
  return json(res, 200, { ok: true });
});

/**
 * Reject a pending advocate application.
 */
router.post("/admin/lawyers/:id/reject", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || !(await users.rejectLawyer(id))) {
    return fail(res, 404, "Pending lawyer account was not found.");
  }
  return json(res, 200, { ok: true });
});

module.exports = router;
