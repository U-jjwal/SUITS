const crypto = require("node:crypto");
const { promisify } = require("node:util");
const { Router } = require("express");

const users = require("../repositories/users");
const { json, fail, readBody } = require("../middleware/response");
const {
  signToken,
  setSessionCookie,
  clearSessionCookie,
  publicUser,
} = require("./session");

const scrypt = promisify(crypto.scrypt);
const router = Router();

/**
 * Return the currently logged-in user (or null for guests).
 */
router.get("/me", (req, res) => {
  return json(res, 200, { user: req.user ? publicUser(req.user) : null });
});

/**
 * Register a new Client or Advocate account and start a session cookie.
 */
router.post("/register", async (req, res) => {
  const body = await readBody(req);
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const role = body.role;

  if (!name || name.length > 100) {
    return fail(res, 400, "Enter your full name (up to 100 characters).");
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return fail(res, 400, "Enter a valid email address.");
  }
  if (!["client", "lawyer"].includes(role)) {
    return fail(res, 400, "Choose Client or Lawyer.");
  }
  if (password.length < 8 || password.length > 128) {
    return fail(res, 400, "Password must be between 8 and 128 characters.");
  }
  if (body.confirmPassword !== password) {
    return fail(res, 400, "Passwords do not match.");
  }

  let lawyerFields = {};
  if (role === "lawyer") {
    const barNumber =
      typeof body.barNumber === "string" ? body.barNumber.trim() : "";
    const practiceArea =
      typeof body.practiceArea === "string" ? body.practiceArea.trim() : "";
    const city = typeof body.city === "string" ? body.city.trim() : "";

    if (
      !barNumber ||
      !practiceArea ||
      !city ||
      barNumber.length > 80 ||
      practiceArea.length > 100 ||
      city.length > 100
    ) {
      return fail(
        res,
        400,
        "Enter your Bar Council enrolment number, practice area, and city.",
      );
    }

    lawyerFields = { barNumber, practiceArea, city };
  }

  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, 64);

  try {
    const created = await users.createUser({
      name,
      email,
      passwordHash: hash.toString("hex"),
      passwordSalt: salt.toString("hex"),
      role,
      barNumber: lawyerFields.barNumber || null,
      practiceArea: lawyerFields.practiceArea || null,
      city: lawyerFields.city || null,
      status: role === "lawyer" ? "Verification pending" : "Active",
    });

    setSessionCookie(res, signToken(created));
    return json(res, 201, { user: publicUser(created) });
  } catch (error) {
    if (error.code === 11000) {
      return fail(res, 409, "An account with this email already exists.");
    }
    throw error;
  }
});

/**
 * Verify email + password and issue an HttpOnly session cookie.
 */
router.post("/login", async (req, res) => {
  const body = await readBody(req);
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  const account = await users.findByEmail(email);
  if (!account || password.length > 128) {
    return fail(res, 401, "Email or password is incorrect.");
  }

  const hash = await scrypt(
    password,
    Buffer.from(account.passwordSalt, "hex"),
    64,
  );
  const savedHash = Buffer.from(account.passwordHash, "hex");

  if (
    hash.length !== savedHash.length ||
    !crypto.timingSafeEqual(hash, savedHash)
  ) {
    return fail(res, 401, "Email or password is incorrect.");
  }

  setSessionCookie(res, signToken(account));
  return json(res, 200, { user: publicUser(account) });
});

/**
 * Change password for the currently signed-in user.
 */
router.post("/account/password", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to change your password.");
  const body = await readBody(req);
  const current = typeof body.currentPassword === "string" ? body.currentPassword : "";
  const next = typeof body.newPassword === "string" ? body.newPassword : "";

  if (next.length < 4 || next.length > 128) {
    return fail(res, 400, "New password must be 4 to 128 characters.");
  }

  const account = await users.findByEmail(req.user.email);
  const currentHash = await scrypt(
    current,
    Buffer.from(account.passwordSalt, "hex"),
    64,
  );
  const savedHash = Buffer.from(account.passwordHash, "hex");

  if (
    currentHash.length !== savedHash.length ||
    !crypto.timingSafeEqual(currentHash, savedHash)
  ) {
    return fail(res, 401, "Current password is incorrect.");
  }

  const salt = crypto.randomBytes(16);
  const hash = await scrypt(next, salt, 64);
  await users.updateUserPassword(
    req.user.id,
    hash.toString("hex"),
    salt.toString("hex"),
  );

  return json(res, 200, { ok: true });
});

/**
 * Delete the signed-in user's account (DPDP privacy control).
 */
router.delete("/account", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to delete your account.");
  await users.deleteUserAccount(req.user.id);
  clearSessionCookie(res);
  return json(res, 200, { ok: true });
});

/**
 * Clear the session cookie on logout.
 */
router.post("/logout", (req, res) => {
  clearSessionCookie(res);
  return json(res, 200, { ok: true });
});

module.exports = router;
