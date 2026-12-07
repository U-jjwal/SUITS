const { Router } = require("express");
const users = require("../repositories/users");
const requests = require("../repositories/requests");
const consultations = require("../repositories/consultations");
const { createNotification } = require("./extras");
const { json, fail, readBody } = require("../middleware/response");

const router = Router();

/**
 * Create a consultation request or book a call slot (Client accounts only).
 */
router.post("/requests", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to send a request.");
  if (req.user.role !== "client") {
    return fail(res, 403, "Only client accounts can send lawyer requests.");
  }

  const body = await readBody(req);
  const issue = typeof body.issue === "string" ? body.issue.trim() : "";
  const lawyerId = Number(body.lawyerId);

  if (!Number.isSafeInteger(lawyerId) || lawyerId < 1) {
    return fail(res, 400, "Choose a valid advocate.");
  }
  if (!issue || issue.length > 3000) {
    return fail(res, 400, "Describe your issue (up to 3,000 characters).");
  }

  const lawyer = await users.findVerifiedLawyer(lawyerId);
  if (!lawyer) {
    return fail(res, 404, "This verified lawyer is not available.");
  }

  const booking = {};
  if (body.slot && typeof body.slot === "object") {
    booking.slot = {
      id: String(body.slot.id || "").slice(0, 40),
      day: String(body.slot.day || "").slice(0, 60),
      time: String(body.slot.time || "").slice(0, 40),
      duration: String(body.slot.duration || "30 mins").slice(0, 30),
      mode: ["Video Call", "Phone Call", "In-Person"].includes(body.slot.mode)
        ? body.slot.mode
        : "Video Call",
    };
  }

  if (["UPI", "Card", "NetBanking", "Pay Later"].includes(body.paymentMethod)) {
    booking.paymentMethod = body.paymentMethod;
    booking.paymentStatus =
      body.paymentMethod === "Pay Later" ? "Pay on Call" : "Paid";
  }

  if (Number.isFinite(Number(body.amount)) && Number(body.amount) >= 0) {
    booking.amount = Math.round(Number(body.amount));
  }

  const id = await requests.createRequest(req.user.id, lawyer.id, issue, booking);
  await createNotification(
    lawyer.id,
    "New Consultation Request",
    `${req.user.name} sent a consultation request${booking.slot ? ` (${booking.slot.mode} · ${booking.slot.day})` : ""}.`,
    "/dashboard",
  ).catch(() => {});
  return json(res, 201, { ok: true, id });
});

/**
 * List consultation requests for the signed-in Client or Advocate.
 */
router.get("/requests", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to view your requests.");
  return json(res, 200, { requests: await requests.listRequests(req.user) });
});

/**
 * Accept or decline a pending consultation request (assigned Advocate only).
 */
router.patch("/requests/:id", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to update this request.");
  if (req.user.role !== "lawyer") {
    return fail(res, 403, "Only the assigned lawyer can update a request.");
  }

  const body = await readBody(req);
  if (!["Accepted", "Declined"].includes(body.status)) {
    return fail(res, 400, "Choose Accept or Decline.");
  }

  const id = Number(req.params.id);
  const updated =
    Number.isSafeInteger(id) &&
    (await requests.updateRequest(id, req.user.id, body.status));

  if (!updated) {
    return fail(res, 404, "This pending request was not found.");
  }

  return json(res, 200, { ok: true });
});

/**
 * List messages inside a consultation thread (participant only).
 */
router.get("/requests/:id/messages", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to view messages.");
  const id = Number(req.params.id);
  const record = Number.isSafeInteger(id)
    ? await requests.findRequestForParticipant(id, req.user.id)
    : null;

  if (!record) return fail(res, 404, "Consultation not found.");
  return json(res, 200, { messages: await consultations.listMessages(id) });
});

/**
 * Send a message inside a consultation thread (participant only).
 */
router.post("/requests/:id/messages", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to send messages.");
  const id = Number(req.params.id);
  const record = Number.isSafeInteger(id)
    ? await requests.findRequestForParticipant(id, req.user.id)
    : null;

  if (!record) return fail(res, 404, "Consultation not found.");

  const body = await readBody(req);
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text || text.length > 2000) {
    return fail(res, 400, "Message must be between 1 and 2,000 characters.");
  }

  const message = await consultations.createMessage(id, req.user, text);
  const recipientId =
    req.user.id === record.clientId ? record.lawyerId : record.clientId;
  await createNotification(
    recipientId,
    `New message from ${req.user.name}`,
    text.slice(0, 120),
    "/messages",
  ).catch(() => {});
  return json(res, 201, { message });
});

/**
 * Attach a pre-call document/summary to a consultation (participant only).
 */
router.post("/requests/:id/documents", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to upload documents.");
  const id = Number(req.params.id);
  const record = Number.isSafeInteger(id)
    ? await requests.findRequestForParticipant(id, req.user.id)
    : null;

  if (!record) return fail(res, 404, "Consultation not found.");

  const body = await readBody(req);
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
  if (!name) return fail(res, 400, "Document name is required.");

  const doc = {
    name,
    type: String(body.type || "text/plain").slice(0, 60),
    size: Number(body.size || 0),
    content: typeof body.content === "string" ? body.content.slice(0, 10000) : "",
    uploadedBy: req.user.name,
    uploadedAt: new Date().toISOString(),
  };

  await requests.addDocument(id, doc);
  return json(res, 201, { document: doc });
});

/**
 * Save post-call summary & next steps (assigned Advocate only).
 */
router.put("/requests/:id/notes", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to save call notes.");
  if (req.user.role !== "lawyer") {
    return fail(res, 403, "Only the assigned advocate can save call notes.");
  }

  const id = Number(req.params.id);
  const body = await readBody(req);
  const summary = typeof body.summary === "string" ? body.summary.trim().slice(0, 1500) : "";
  const nextSteps = typeof body.nextSteps === "string" ? body.nextSteps.trim().slice(0, 1500) : "";

  if (!summary) return fail(res, 400, "Call summary cannot be empty.");

  const ok =
    Number.isSafeInteger(id) &&
    (await requests.saveNotes(id, req.user.id, { summary, nextSteps }));

  if (!ok) return fail(res, 404, "Consultation not found.");
  return json(res, 200, { ok: true });
});

/**
 * Reschedule a booked slot (participant only).
 */
router.patch("/requests/:id/reschedule", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to reschedule.");
  const id = Number(req.params.id);
  const record = Number.isSafeInteger(id)
    ? await requests.findRequestForParticipant(id, req.user.id)
    : null;

  if (!record) return fail(res, 404, "Consultation not found.");

  const body = await readBody(req);
  const day = typeof body.day === "string" ? body.day.trim().slice(0, 60) : "";
  const time = typeof body.time === "string" ? body.time.trim().slice(0, 40) : "";
  if (!day || !time) return fail(res, 400, "Provide new day and time.");

  const slot = {
    ...(record.slot || { duration: "30 mins", mode: "Video Call" }),
    day,
    time,
    mode: ["Video Call", "Phone Call", "In-Person"].includes(body.mode)
      ? body.mode
      : record.slot?.mode || "Video Call",
  };

  await requests.rescheduleSlot(id, slot);
  return json(res, 200, { ok: true, slot });
});

/**
 * Cancel a pending consultation request (Client only).
 */
router.post("/requests/:id/cancel", async (req, res) => {
  if (!req.user) return fail(res, 401, "Log in to cancel.");
  if (req.user.role !== "client") {
    return fail(res, 403, "Only clients can cancel pending requests.");
  }

  const id = Number(req.params.id);
  const ok =
    Number.isSafeInteger(id) && (await requests.cancelRequest(id, req.user.id));

  if (!ok) return fail(res, 404, "Pending consultation not found.");
  return json(res, 200, { ok: true });
});

module.exports = router;
