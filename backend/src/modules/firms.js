const { Router } = require("express");
const { getDatabase, nextId } = require("../database");
const { json, fail, readBody } = require("../middleware/response");

const router = Router();
const firmsCol = () => getDatabase().collection("firms");
const usersCol = () => getDatabase().collection("users");

const cleanString = (value, max = 200) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

/**
 * List all registered law firms with team counts and search across firm name,
 * city, practice areas, or advocates working at the firm.
 */
router.get("/firms", async (req, res) => {
  const q = cleanString(req.query.q, 120).toLowerCase();
  const cityFilter = cleanString(req.query.city, 80).toLowerCase();

  const [firms, lawyers] = await Promise.all([
    firmsCol().find({}).sort({ name: 1, _id: 1 }).toArray(),
    usersCol()
      .find(
        { role: "lawyer", status: "Verified", firmId: { $exists: true, $ne: null } },
        {
          projection: {
            name: 1,
            practiceArea: 1,
            city: 1,
            avatarUrl: 1,
            firmId: 1,
          },
        },
      )
      .toArray(),
  ]);

  const enriched = firms.map(({ _id, ...firm }) => {
    const team = lawyers
      .filter((l) => l.firmId === _id)
      .map(({ _id: lid, ...rest }) => ({ id: lid, ...rest }));
    return { id: _id, ...firm, lawyersCount: team.length, teamPreview: team.slice(0, 4), allTeam: team };
  });

  const filtered = enriched.filter((firm) => {
    const cityOk = !cityFilter || firm.city.toLowerCase().includes(cityFilter);
    if (!q) return cityOk;

    const matchFirm =
      firm.name.toLowerCase().includes(q) ||
      firm.city.toLowerCase().includes(q) ||
      String(firm.tagline || "").toLowerCase().includes(q) ||
      (Array.isArray(firm.practiceAreas) &&
        firm.practiceAreas.some((a) => a.toLowerCase().includes(q)));

    const matchLawyer = firm.allTeam.some(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        String(l.practiceArea || "").toLowerCase().includes(q),
    );

    return cityOk && (matchFirm || matchLawyer);
  });

  const cities = [...new Set(firms.map((f) => f.city).filter(Boolean))].sort();
  return json(res, 200, {
    firms: filtered.map(({ allTeam, ...rest }) => rest),
    cities,
  });
});

/**
 * Get a single Law Firm's LinkedIn-style profile, experience highlights, and searchable lawyers.
 */
router.get("/firms/:id", async (req, res) => {
  const id = Number(req.params.id);
  const firmDoc = Number.isSafeInteger(id)
    ? await firmsCol().findOne({ _id: id })
    : null;
  if (!firmDoc) return fail(res, 404, "Law firm not found.");

  const q = cleanString(req.query.q, 120).toLowerCase();
  const teamDocs = await usersCol()
    .find(
      { role: "lawyer", status: "Verified", firmId: id },
      {
        projection: {
          name: 1,
          practiceArea: 1,
          city: 1,
          experienceYears: 1,
          consultationFee: 1,
          rating: 1,
          reviewsCount: 1,
          avatarUrl: 1,
          bio: 1,
          sessions: 1,
        },
      },
    )
    .sort({ name: 1 })
    .toArray();

  const lawyers = teamDocs
    .map(({ _id, ...l }) => ({ id: _id, ...l }))
    .filter(
      (l) =>
        !q ||
        l.name.toLowerCase().includes(q) ||
        String(l.practiceArea || "").toLowerCase().includes(q) ||
        String(l.city || "").toLowerCase().includes(q),
    );

  const { _id, ...firm } = firmDoc;
  return json(res, 200, { firm: { id: _id, ...firm }, lawyers });
});

/**
 * Register a new Law Firm (any signed-in user or advocate).
 */
router.post("/firms", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to register a law firm.");
  const body = await readBody(req);

  const name = cleanString(body.name, 140);
  const city = cleanString(body.city, 80);
  const tagline = cleanString(body.tagline, 220);
  const about = cleanString(body.about, 2000);
  const foundedYear = cleanString(body.foundedYear, 12);
  const practiceAreas = Array.isArray(body.practiceAreas)
    ? body.practiceAreas.map((a) => cleanString(a, 80)).filter(Boolean).slice(0, 12)
    : typeof body.practiceAreas === "string"
      ? body.practiceAreas.split(",").map((a) => a.trim()).filter(Boolean).slice(0, 12)
      : [];

  if (name.length < 2 || !city) {
    return fail(res, 400, "Enter the law firm name and city.");
  }

  const id = await nextId("firms");
  const firm = {
    _id: id,
    name,
    city,
    tagline: tagline || `Legal Practice & Chambers in ${city}`,
    about: about || `${name} is a registered legal practice on SUITS serving clients in ${city}.`,
    foundedYear: foundedYear || String(new Date().getFullYear()),
    practiceAreas,
    experienceHighlights: [
      {
        title: "Client-First Advisory & Transparent Consultation",
        detail: `Registered on SUITS with verifiable Bar-enrolled advocates in ${city}.`,
      },
    ],
    ownerId: req.user.id,
    createdAt: new Date(),
  };

  await firmsCol().insertOne(firm);

  // If the creator is an advocate, automatically link them to this firm.
  if (req.user.role === "lawyer") {
    await usersCol().updateOne(
      { _id: req.user.id },
      { $set: { firmId: id, firmName: name } },
    );
  }

  const { _id, ...rest } = firm;
  return json(res, 201, { firm: { id: _id, ...rest } });
});

/**
 * Link the logged-in advocate's profile to an existing Law Firm.
 */
router.post("/firms/:id/join", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to join a law firm.");
  if (req.user.role !== "lawyer") {
    return fail(res, 403, "Only advocate accounts can join a law firm.");
  }

  const id = Number(req.params.id);
  const firm = Number.isSafeInteger(id) ? await firmsCol().findOne({ _id: id }) : null;
  if (!firm) return fail(res, 404, "Law firm not found.");

  await usersCol().updateOne(
    { _id: req.user.id },
    { $set: { firmId: id, firmName: firm.name } },
  );

  return json(res, 200, { ok: true, firmId: id, firmName: firm.name });
});

module.exports = router;
