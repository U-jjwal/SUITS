const { Router } = require("express");
const users = require("../repositories/users");
const requests = require("../repositories/requests");
const consultations = require("../repositories/consultations");
const { json, fail, readBody } = require("../middleware/response");

const router = Router();

const cleanString = (value, max = 200) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

const cleanList = (items, mapFn, limit = 20) =>
  Array.isArray(items)
    ? items.slice(0, limit).map(mapFn).filter(Boolean)
    : undefined;

/**
 * List verified advocates with optional search, practice area, city, language, and fee filters.
 */
router.get("/lawyers", async (req, res) => {
  const all = await users.listLawyers();
  const search = cleanString(req.query.name).toLowerCase();
  const area = cleanString(req.query.practiceArea).toLowerCase();
  const city = cleanString(req.query.city).toLowerCase();
  const language = cleanString(req.query.language).toLowerCase();
  const maxFee = Number(req.query.maxFee || 0);

  const matches = (value, filter) =>
    !filter || String(value || "").toLowerCase().includes(filter);

  const lawyers = all.filter(
    (lawyer) =>
      (matches(lawyer.name, search) ||
        matches(lawyer.practiceArea, search) ||
        matches(lawyer.bio, search)) &&
      matches(lawyer.practiceArea, area) &&
      matches(lawyer.city, city) &&
      (!language ||
        (Array.isArray(lawyer.languages) &&
          lawyer.languages.some((l) => l.toLowerCase().includes(language)))) &&
      (!maxFee || Number(lawyer.consultationFee || 0) <= maxFee),
  );

  return json(res, 200, {
    lawyers,
    filters: {
      practiceAreas: [
        ...new Set(all.map((lawyer) => lawyer.practiceArea).filter(Boolean)),
      ].sort(),
      cities: [
        ...new Set(all.map((lawyer) => lawyer.city).filter(Boolean)),
      ].sort(),
      languages: [
        ...new Set(
          all.flatMap((lawyer) =>
            Array.isArray(lawyer.languages) ? lawyer.languages : [],
          ),
        ),
      ].sort(),
    },
  });
});

/**
 * Get the full public profile of a verified advocate (case studies, achievements, slots, reviews).
 */
router.get("/lawyers/:id", async (req, res) => {
  const id = Number(req.params.id);
  const lawyer = Number.isSafeInteger(id)
    ? await users.findLawyerProfile(id)
    : null;

  if (!lawyer) return fail(res, 404, "Lawyer profile was not found.");
  const reviews = await consultations.listReviews(id);
  return json(res, 200, { lawyer, reviews });
});

/**
 * Submit a verified review for an advocate (requires an Accepted consultation).
 */
router.post("/lawyers/:id/reviews", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to submit a review.");
  if (req.user.role !== "client") {
    return fail(res, 403, "Only client accounts can leave reviews.");
  }

  const lawyerId = Number(req.params.id);
  const body = await readBody(req);
  const requestId = Number(body.requestId);
  const rating = Number(body.rating);
  const comment = typeof body.comment === "string" ? body.comment.trim().slice(0, 1000) : "";

  if (!Number.isSafeInteger(requestId) || !Number.isFinite(rating) || rating < 1 || rating > 5) {
    return fail(res, 400, "Provide a valid consultation ID and rating (1 to 5).");
  }

  const record = await requests.findRequestForParticipant(requestId, req.user.id);
  if (!record || record.lawyerId !== lawyerId || record.status !== "Accepted") {
    return fail(res, 403, "You can only review after an accepted consultation.");
  }

  try {
    const review = await consultations.createReview({
      requestId,
      clientId: req.user.id,
      clientName: req.user.name,
      lawyerId,
      rating: Math.round(rating),
      comment,
    });
    await users.refreshLawyerRating(lawyerId);
    return json(res, 201, { review });
  } catch (err) {
    if (err.code === 11000) {
      return fail(res, 409, "You already reviewed this consultation.");
    }
    throw err;
  }
});

/**
 * Return analytics (views, bookings, revenue) for the signed-in advocate.
 */
router.get("/lawyer/analytics", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to view analytics.");
  if (req.user.role !== "lawyer") {
    return fail(res, 403, "Only advocate accounts have analytics.");
  }
  const analytics = await users.getLawyerAnalytics(req.user.id);
  return json(res, 200, { analytics });
});

/**
 * Get the logged-in advocate's own editable profile.
 */
router.get("/lawyer/profile", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to view your profile.");
  if (req.user.role !== "lawyer") {
    return fail(res, 403, "Only advocate accounts have a lawyer profile.");
  }

  const profile = await users.getOwnLawyerProfile(req.user.id);
  if (!profile) return fail(res, 404, "Profile not found.");

  return json(res, 200, { profile });
});

/**
 * Update the logged-in advocate's profile, pricing, case studies, certificates, and call slots.
 */
router.put("/lawyer/profile", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to update your profile.");
  if (req.user.role !== "lawyer") {
    return fail(res, 403, "Only advocate accounts can edit a lawyer profile.");
  }

  const body = await readBody(req);
  const update = {};

  // Basic text fields.
  const name = cleanString(body.name, 100);
  if (name) update.name = name;

  const practiceArea = cleanString(body.practiceArea, 80);
  if (practiceArea) update.practiceArea = practiceArea;

  const city = cleanString(body.city, 80);
  if (city) update.city = city;

  const barNumber = cleanString(body.barNumber, 60);
  if (barNumber) update.barNumber = barNumber;

  if (typeof body.bio === "string") {
    update.bio = body.bio.trim().slice(0, 1200);
  }

  if (body.firmId !== undefined) {
    if (!body.firmId) {
      update.firmId = null;
      update.firmName = null;
    } else {
      const fId = Number(body.firmId);
      if (Number.isSafeInteger(fId)) {
        const firmDoc = await require("../database")
          .getDatabase()
          .collection("firms")
          .findOne({ _id: fId }, { projection: { name: 1 } });
        if (firmDoc) {
          update.firmId = fId;
          update.firmName = firmDoc.name;
        }
      }
    }
  }

  // Numeric experience & fee fields.
  if (body.experienceYears !== undefined) {
    const years = Number(body.experienceYears);
    if (Number.isFinite(years) && years >= 0 && years <= 70) {
      update.experienceYears = Math.round(years);
    }
  }

  if (body.consultationFee !== undefined) {
    const fee = Number(body.consultationFee);
    if (Number.isFinite(fee) && fee >= 0 && fee <= 100000) {
      update.consultationFee = Math.round(fee);
    }
  }

  // Profile picture (supports local /assets/ paths, https URLs, or resized data URIs).
  if (typeof body.avatarUrl === "string") {
    const avatar = body.avatarUrl.trim();
    if (
      !avatar ||
      avatar.startsWith("https://") ||
      avatar.startsWith("http://") ||
      avatar.startsWith("/assets/") ||
      avatar.startsWith("data:image/")
    ) {
      update.avatarUrl = avatar.slice(0, 14000);
    }
  }

  // Lists: languages, achievements, certificates, case studies, and bookable sessions.
  const languages = cleanList(
    body.languages,
    (item) => cleanString(item, 40) || null,
  );
  if (languages) update.languages = languages;

  const achievements = cleanList(
    body.achievements,
    (item) => cleanString(item, 200) || null,
  );
  if (achievements) update.achievements = achievements;

  const certificates = cleanList(body.certificates, (item) => {
    if (!item || typeof item !== "object") return null;
    const title = cleanString(item.title, 120);
    if (!title) return null;
    return {
      title,
      issuer: cleanString(item.issuer, 120),
      year: cleanString(item.year, 12),
    };
  });
  if (certificates) update.certificates = certificates;

  const caseStudies = cleanList(body.caseStudies, (item) => {
    if (!item || typeof item !== "object") return null;
    const title = cleanString(item.title, 140);
    if (!title) return null;
    return {
      title,
      year: cleanString(item.year, 12),
      summary: cleanString(item.summary, 600),
      outcome: cleanString(item.outcome, 300),
    };
  });
  if (caseStudies) update.caseStudies = caseStudies;

  const sessions = cleanList(body.sessions, (item, index) => {
    if (!item || typeof item !== "object") return null;
    const day = cleanString(item.day, 60);
    const time = cleanString(item.time, 40);
    if (!day || !time) return null;

    const fee = Number(item.fee);
    return {
      id: cleanString(item.id, 40) || `slot-${Date.now()}-${index}`,
      day,
      time,
      duration: cleanString(item.duration, 30) || "30 mins",
      mode: ["Video Call", "Phone Call", "In-Person"].includes(item.mode)
        ? item.mode
        : "Video Call",
      fee: Number.isFinite(fee) && fee >= 0 ? Math.round(fee) : 0,
    };
  });
  if (sessions) update.sessions = sessions;

  await users.updateLawyerProfile(req.user.id, update);
  const profile = await users.getOwnLawyerProfile(req.user.id);
  return json(res, 200, { profile });
});

module.exports = router;
