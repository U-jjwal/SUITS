const { Router } = require("express");
const content = require("../content/guides.json");
const { production } = require("../config");

const router = Router();

/**
 * In production, hide draft guides until they have an approved review & date.
 */
const visibleGuides = () =>
  content.guides.filter(
    (guide) =>
      !production ||
      (guide.status === "approved" && guide.reviewer && guide.reviewedAt),
  );

router.get("/categories", (req, res) => {
  res.json({ categories: content.categories });
});

router.get("/guides", (req, res) => {
  res.json({ guides: visibleGuides(), preview: !production });
});

router.get("/guides/:id", (req, res) => {
  const guide = visibleGuides().find((item) => item.id === req.params.id);
  if (!guide) {
    return res.status(404).json({ error: "This guide is not available yet." });
  }
  res.json({ guide });
});

module.exports = router;
