const { Router } = require("express");
const { getDatabase, nextId } = require("../database");
const users = require("../repositories/users");
const requests = require("../repositories/requests");
const consultations = require("../repositories/consultations");
const { json, fail, readBody } = require("../middleware/response");

const router = Router();

const CLIENT_PLANS = [
  {
    id: "client-starter",
    audience: "client",
    name: "Starter Care",
    price: 499,
    period: "month",
    badge: "Starting Plan",
    features: [
      "Unlimited AI Legal Advisor (English & Hindi)",
      "2 Contract & Notice Risk Scans / month",
      "Legal Notice & Demand Draft Templates",
      "Direct Chat with Advocates",
    ],
  },
  {
    id: "client-pro",
    audience: "client",
    name: "Pro Legal",
    price: 999,
    period: "month",
    badge: "Most Popular",
    features: [
      "Everything in Starter Care",
      "1 Free 30-min Advocate Video Call / month",
      "Unlimited Contract Checks & Drafts",
      "Pre-Call Document Vault & GST Invoices",
      "15% off additional advocate bookings",
    ],
  },
  {
    id: "client-shield",
    audience: "client",
    name: "Family & Business Shield",
    price: 2499,
    period: "month",
    badge: "Priority",
    features: [
      "3 Free Advocate Consultations / month",
      "Dedicated Consultation Workspace & Vault",
      "Priority Advocate Matching & Support",
      "GST Business Invoicing & Multi-Matter Tracking",
    ],
  },
];

const LAWYER_PLANS = [
  {
    id: "lawyer-growth",
    audience: "lawyer",
    name: "Advocate Growth",
    price: 2000,
    period: "month",
    badge: "Starting Plan",
    features: [
      "Verified Advocate Badge & LinkedIn-style Profile",
      "Unlimited Bookable Video, Phone & In-Person Slots",
      "Client Chat, Document Vault & Call Room",
      "0% Platform Fee on first 10 bookings / month",
    ],
  },
  {
    id: "lawyer-pro",
    audience: "lawyer",
    name: "Chambers Pro",
    price: 4500,
    period: "month",
    badge: "Best Value",
    features: [
      "Everything in Advocate Growth",
      "Featured Placement in Advocate Directory",
      "Advanced Revenue & Profile View Analytics",
      "Unlimited Case Study & Certificate Showcases",
      "Priority Bar Verification & Operator Support",
    ],
  },
];

/**
 * Helper: insert a notification for a user (silently ignored in isolated tests if needed).
 */
async function createNotification(userId, title, body, link = "/dashboard") {
  const db = getDatabase();
  await db.collection("notifications").insertOne({
    _id: await nextId("notifications"),
    userId,
    title: String(title).slice(0, 160),
    body: String(body).slice(0, 500),
    link,
    read: false,
    createdAt: new Date(),
  });
}

/**
 * List notifications for the signed-in user.
 */
router.get("/notifications", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to view notifications.");
  const db = getDatabase();
  const docs = await db
    .collection("notifications")
    .find({ userId: req.user.id })
    .sort({ _id: -1 })
    .limit(20)
    .toArray();

  const notifications = docs.map(({ _id, ...n }) => ({ id: _id, ...n }));
  const unreadCount = notifications.filter((n) => !n.read).length;
  return json(res, 200, { notifications, unreadCount });
});

/**
 * Mark all (or one) notification as read.
 */
router.post("/notifications/read", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to update notifications.");
  const body = await readBody(req).catch(() => ({}));
  const db = getDatabase();
  const filter = { userId: req.user.id };
  if (Number.isSafeInteger(Number(body.id))) {
    filter._id = Number(body.id);
  }
  await db.collection("notifications").updateMany(filter, { $set: { read: true } });
  return json(res, 200, { ok: true });
});

/**
 * List all active conversations (requests with latest message preview) for /messages.
 */
router.get("/conversations", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to view conversations.");
  const list = await requests.listRequests(req.user);
  const db = getDatabase();

  const enriched = await Promise.all(
    list.map(async (item) => {
      const last = await db
        .collection("messages")
        .find({ requestId: item.id })
        .sort({ _id: -1 })
        .limit(1)
        .toArray();
      return {
        ...item,
        lastMessage: last[0]?.text || item.issue,
        lastMessageAt: last[0]?.createdAt || item.createdAt,
      };
    }),
  );

  return json(res, 200, { conversations: enriched });
});

/**
 * Start or open a direct chat thread with a verified advocate from their profile.
 */
router.post("/chat/start", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to chat with an advocate.");
  if (req.user.role !== "client") {
    return fail(res, 403, "Only client accounts can initiate advocate chats.");
  }

  const body = await readBody(req);
  const lawyerId = Number(body.lawyerId);
  if (!Number.isSafeInteger(lawyerId) || lawyerId < 1) {
    return fail(res, 400, "Choose a valid advocate.");
  }

  const lawyer = await users.findVerifiedLawyer(lawyerId);
  if (!lawyer) return fail(res, 404, "Advocate not found.");

  const db = getDatabase();
  const existing = await db
    .collection("requests")
    .find({ clientId: req.user.id, lawyerId })
    .sort({ _id: -1 })
    .limit(1)
    .toArray();

  if (existing[0]) {
    return json(res, 200, { requestId: existing[0]._id });
  }

  const initialText =
    typeof body.message === "string" && body.message.trim()
      ? body.message.trim().slice(0, 1500)
      : "Hello Advocate, I would like to discuss a legal matter with you.";

  const requestId = await requests.createRequest(
    req.user.id,
    lawyerId,
    initialText,
  );
  await consultations.createMessage(requestId, req.user, initialText);
  await createNotification(
    lawyerId,
    "New Direct Chat Started",
    `${req.user.name} started a chat with you.`,
    "/messages",
  );

  return json(res, 201, { requestId });
});

/**
 * Return all Client (from ₹499) and Advocate (from ₹2,000) subscription plans.
 */
router.get("/subscriptions", (req, res) => {
  return json(res, 200, {
    clientPlans: CLIENT_PLANS,
    lawyerPlans: LAWYER_PLANS,
    currentPlan: req.user?.subscription || null,
  });
});

/**
 * Activate a subscription plan for the signed-in user.
 */
router.post("/subscriptions/subscribe", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to activate a subscription.");
  const body = await readBody(req);
  const planId = String(body.planId || "");
  const paymentMethod = ["UPI", "Card", "NetBanking"].includes(
    body.paymentMethod,
  )
    ? body.paymentMethod
    : "UPI";

  const allPlans = [...CLIENT_PLANS, ...LAWYER_PLANS];
  const plan = allPlans.find((p) => p.id === planId);
  if (!plan) return fail(res, 400, "Choose a valid subscription plan.");

  const subscription = {
    planId: plan.id,
    planName: plan.name,
    audience: plan.audience,
    price: plan.price,
    paymentMethod,
    status: "Active",
    activatedAt: new Date().toISOString(),
  };

  const db = getDatabase();
  await db
    .collection("users")
    .updateOne({ _id: req.user.id }, { $set: { subscription } });

  await createNotification(
    req.user.id,
    `${plan.name} Plan Activated`,
    `Your ₹${plan.price}/month ${plan.name} subscription is now active via ${paymentMethod}.`,
    "/pricing",
  );

  return json(res, 200, { subscription });
});

module.exports = router;
module.exports.createNotification = createNotification;
