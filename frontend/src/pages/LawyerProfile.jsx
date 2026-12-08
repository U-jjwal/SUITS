import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Award,
  Briefcase,
  Calendar,
  CheckCircle2,
  CreditCard,
  FileBadge2,
  Globe2,
  MapPin,
  MessageSquare,
  PhoneCall,
  ShieldCheck,
  Star,
  Video,
} from "lucide-react";
import { useApp } from "../app/context";
import { useResource } from "../features/useResource";
import { post } from "../services/api";
import { Disclaimer, ErrorState, Loading, Modal } from "../components/common";

export default function LawyerProfile({ openAuth }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, user } = useApp();
  const { data, error, loading, reload } = useResource(`/lawyers/${id}`);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [booked, setBooked] = useState(false);

  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} retry={reload} />;
  const lawyer = data?.lawyer;
  const reviews = data?.reviews || [];
  if (!lawyer) {
    return (
      <section className="page empty">
        <h1>{t("Advocate not found.", "वकील नहीं मिले।")}</h1>
        <Link className="button" to="/lawyers">
          {t("Back to directory", "निर्देशिका पर लौटें")}
        </Link>
      </section>
    );
  }

  const slots =
    Array.isArray(lawyer.sessions) && lawyer.sessions.length
      ? lawyer.sessions
      : [
          {
            id: "default-call",
            day: "Flexible",
            time: "Next available",
            duration: "30 mins",
            mode: "Video Call",
            fee: lawyer.consultationFee || 999,
          },
        ];

  const activeSlot = selectedSlot || slots[0];
  const minSlotFee = Math.min(
    ...slots.map((s) => Number(s.fee ?? lawyer.consultationFee ?? 999)),
  );

  function startBooking(slot) {
    setSelectedSlot(slot);
    setBooked(false);
    setSubmitError("");
    if (!user) {
      openAuth();
      return;
    }
    setBookingOpen(true);
  }

  async function startDirectChat() {
    if (!user) {
      openAuth();
      return;
    }
    try {
      const { requestId } = await post("/chat/start", { lawyerId: lawyer.id });
      navigate(`/messages?id=${requestId}`);
    } catch (err) {
      setSubmitError(err.message);
    }
  }

  async function confirmBooking(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setSubmitError("");
    try {
      const issue = new FormData(e.currentTarget).get("issue");
      await post("/requests", {
        lawyerId: lawyer.id,
        issue,
        slot: activeSlot,
        paymentMethod,
        amount: Number(activeSlot.fee || lawyer.consultationFee || 0),
      });
      setBooked(true);
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="page">
      <Link className="breadcrumb" to="/lawyers">
        <ArrowLeft size={16} />
        {t("Back to all advocates", "सभी वकीलों पर लौटें")}
      </Link>

      <div className="profile-layout">
        <div className="profile-main">
          <div className="linkedin-profile-card">
            <div className="profile-cover">
              <div className="profile-cover-pattern" aria-hidden="true">
                <span>{lawyer.practiceArea}</span>
              </div>
            </div>
            <div className="profile-card-body">
              <div className="profile-avatar-row">
                {lawyer.avatarUrl ? (
                  <img
                    src={lawyer.avatarUrl}
                    alt={lawyer.name}
                    className="profile-avatar-overlap"
                  />
                ) : (
                  <div className="lawyer-initial profile-avatar-overlap">
                    {lawyer.name
                      .split(" ")
                      .map((x) => x[0])
                      .slice(0, 2)
                      .join("")}
                  </div>
                )}
                <div className="profile-right-org">
                  {lawyer.firmId && lawyer.firmName && (
                    <Link to={`/firms/${lawyer.firmId}`} className="org-chip" style={{ marginBottom: "8px" }}>
                      <Briefcase size={16} />
                      <span>Works at {lawyer.firmName}</span>
                    </Link>
                  )}
                  {Array.isArray(lawyer.certificates) &&
                    lawyer.certificates[0] && (
                      <div className="org-chip">
                        <FileBadge2 size={16} />
                        <span>{lawyer.certificates[0].issuer || lawyer.certificates[0].title}</span>
                      </div>
                    )}
                </div>
              </div>

              <div className="profile-identity-grid">
                <div className="profile-hero-info">
                  <div className="name-verified-row">
                    <h1>{lawyer.name}</h1>
                    <span
                      className="verified-shield"
                      title={t("Bar Enrolment Checked", "बार पंजीकरण जाँचा गया")}
                    >
                      <ShieldCheck size={18} />
                    </span>
                    {lawyer.rating && (
                      <span className="rating-pill">
                        <Star size={14} /> {lawyer.rating} ({lawyer.reviewsCount || 0})
                      </span>
                    )}
                  </div>
                  <p className="profile-headline">
                    {lawyer.practiceArea}
                    {lawyer.experienceYears
                      ? ` | ${lawyer.experienceYears}+ ${t("Years Experience", "वर्ष अनुभव")}`
                      : ""}
                    {lawyer.barNumber ? ` | Bar ID: ${lawyer.barNumber}` : ""}
                  </p>
                  <div className="lawyer-meta-row">
                    <span>
                      <MapPin size={15} /> {lawyer.city}, India
                    </span>
                    {Array.isArray(lawyer.languages) &&
                      lawyer.languages.length > 0 && (
                        <span>
                          <Globe2 size={15} /> {lawyer.languages.join(", ")}
                        </span>
                      )}
                  </div>
                  <div className="profile-action-pills">
                    <button
                      type="button"
                      className="button pill-btn"
                      onClick={() => startBooking(activeSlot)}
                    >
                      <PhoneCall size={15} />
                      {t("Connect on call", "कॉल पर जुड़ें")}
                    </button>
                    {user?.role === "client" && (
                      <button
                        type="button"
                        className="button secondary pill-btn"
                        onClick={startDirectChat}
                      >
                        <MessageSquare size={15} />
                        {t("Chat with advocate", "वकील से चैट करें")}
                      </button>
                    )}
                    <a className="button secondary pill-btn" href="#about-section">
                      {t("About & case studies", "परिचय व केस स्टडी")}
                    </a>
                  </div>
                </div>
              </div>

              <div className="open-to-box">
                <div>
                  <strong>
                    {t("Open for consultations", "परामर्श के लिए उपलब्ध")} ·{" "}
                    {slots.map((s) => s.mode).filter((v, i, a) => a.indexOf(v) === i).join(" · ")}
                  </strong>
                  <p>
                    {t(
                      `Starting at ₹${minSlotFee} per session · ${slots.length} bookable slot(s) available`,
                      `₹${minSlotFee} प्रति सत्र से शुरू · ${slots.length} स्लॉट उपलब्ध`,
                    )}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {lawyer.bio && (
            <section className="profile-section" id="about-section">
              <h2>{t("About", "परिचय")}</h2>
              <p className="profile-bio">{lawyer.bio}</p>
            </section>
          )}

          <section className="profile-section">
            <h2>
              <Briefcase size={20} />
              {t("Case studies & notable cases", "केस स्टडी और प्रमुख मामले")}
            </h2>
            {Array.isArray(lawyer.caseStudies) && lawyer.caseStudies.length > 0 ? (
              <div className="case-study-grid">
                {lawyer.caseStudies.map((cs, idx) => (
                  <article className="case-study-card" key={idx}>
                    <div className="case-study-top">
                      <h3>{cs.title}</h3>
                      {cs.year && <span className="year-pill">{cs.year}</span>}
                    </div>
                    {cs.summary && <p>{cs.summary}</p>}
                    {cs.outcome && (
                      <p className="case-outcome">
                        <strong>{t("Outcome:", "परिणाम:")}</strong> {cs.outcome}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <p className="muted-note">
                {t(
                  "No case studies added yet.",
                  "अभी कोई केस स्टडी नहीं जोड़ी गई है।",
                )}
              </p>
            )}
          </section>

          <div className="profile-two-col">
            <section className="profile-section">
              <h2>
                <Award size={20} />
                {t("Achievements", "उपलब्धियाँ")}
              </h2>
              {Array.isArray(lawyer.achievements) &&
              lawyer.achievements.length > 0 ? (
                <ul className="profile-list">
                  {lawyer.achievements.map((item, idx) => (
                    <li key={idx}>
                      <CheckCircle2 size={16} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted-note">
                  {t("No achievements listed yet.", "कोई उपलब्धि दर्ज नहीं।")}
                </p>
              )}
            </section>

            <section className="profile-section">
              <h2>
                <FileBadge2 size={20} />
                {t("Certificates & education", "प्रमाणपत्र और शिक्षा")}
              </h2>
              {Array.isArray(lawyer.certificates) &&
              lawyer.certificates.length > 0 ? (
                <ul className="profile-list">
                  {lawyer.certificates.map((cert, idx) => (
                    <li key={idx}>
                      <FileBadge2 size={16} />
                      <div>
                        <strong>{cert.title}</strong>
                        <div className="muted-note">
                          {[cert.issuer, cert.year].filter(Boolean).join(" · ")}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted-note">
                  {t("No certificates listed yet.", "कोई प्रमाणपत्र दर्ज नहीं।")}
                </p>
              )}
            </section>
          </div>

          <section className="profile-section">
            <h2>
              <Star size={20} />
              {t("Verified client reviews", "सत्यापित ग्राहक समीक्षाएँ")} ({reviews.length})
            </h2>
            {reviews.length > 0 ? (
              <div className="case-study-grid">
                {reviews.map((rev) => (
                  <article className="case-study-card" key={rev.id}>
                    <div className="case-study-top">
                      <strong>{rev.clientName}</strong>
                      <span className="rating-pill">
                        <Star size={13} /> {rev.rating}/5
                      </span>
                    </div>
                    {rev.comment && <p>{rev.comment}</p>}
                  </article>
                ))}
              </div>
            ) : (
              <p className="muted-note">
                {t(
                  "No client reviews published yet. Reviews can be submitted after an accepted consultation.",
                  "अभी कोई समीक्षा प्रकाशित नहीं है।",
                )}
              </p>
            )}
          </section>
        </div>

        <aside className="booking-sidebar">
          <div className="booking-card">
            <p className="eyebrow">{t("CONNECT ON CALL", "कॉल पर जुड़ें")}</p>
            <h2>{t("Book a consultation slot", "परामर्श स्लॉट बुक करें")}</h2>
            <p className="muted-note">
              {t(
                "Select an available session below and pay securely to book your call.",
                "नीचे उपलब्ध सत्र चुनें और कॉल बुक करने के लिए भुगतान करें।",
              )}
            </p>
            <div className="slot-list">
              {slots.map((slot) => (
                <button
                  type="button"
                  key={slot.id}
                  className={
                    activeSlot?.id === slot.id ? "slot-item active" : "slot-item"
                  }
                  onClick={() => setSelectedSlot(slot)}
                >
                  <div className="slot-top">
                    <span className="slot-mode">
                      {slot.mode === "Phone Call" ? (
                        <PhoneCall size={15} />
                      ) : (
                        <Video size={15} />
                      )}
                      {slot.mode}
                    </span>
                    <strong>₹{slot.fee ?? lawyer.consultationFee ?? 0}</strong>
                  </div>
                  <div className="slot-meta">
                    <span>
                      <Calendar size={14} /> {slot.day} · {slot.time}
                    </span>
                    <span>{slot.duration}</span>
                  </div>
                </button>
              ))}
            </div>
            <button
              type="button"
              className="button full-width"
              onClick={() => startBooking(activeSlot)}
            >
              <PhoneCall size={17} />
              {t("Connect on call & pay", "कॉल बुक करें और भुगतान करें")} (₹
              {activeSlot?.fee ?? lawyer.consultationFee ?? 0})
            </button>
            <Disclaimer />
          </div>
        </aside>
      </div>

      {bookingOpen && user && (
        <Modal
          title={
            booked
              ? t("Slot booked!", "स्लॉट बुक हो गया!")
              : t(
                  `Book call with ${lawyer.name}`,
                  `${lawyer.name} के साथ कॉल बुक करें`,
                )
          }
          onClose={() => setBookingOpen(false)}
        >
          {booked ? (
            <div className="stack">
              <p>
                {t(
                  `Your ${activeSlot.mode} (${activeSlot.day} at ${activeSlot.time}) is scheduled with ${lawyer.name}.`,
                  `आपका ${activeSlot.mode} (${activeSlot.day}, ${activeSlot.time}) ${lawyer.name} के साथ बुक हो गया है।`,
                )}
              </p>
              <Link className="button" to="/dashboard">
                {t("Go to my bookings", "मेरे बुकिंग डैशबोर्ड पर जाएँ")}
              </Link>
            </div>
          ) : user.role !== "client" ? (
            <p>
              {t(
                "Only client accounts can book consultation slots.",
                "केवल क्लाइंट खाते ही परामर्श स्लॉट बुक कर सकते हैं।",
              )}
            </p>
          ) : (
            <form className="form" onSubmit={confirmBooking}>
              <div className="booking-summary-box">
                <div>
                  <strong>{activeSlot.mode}</strong> · {activeSlot.day} (
                  {activeSlot.time}, {activeSlot.duration})
                </div>
                <div className="summary-price">
                  ₹{activeSlot.fee ?? lawyer.consultationFee ?? 0}
                </div>
              </div>
              <label>
                {t("Describe your legal issue", "अपनी कानूनी समस्या लिखें")}
                <textarea
                  name="issue"
                  rows={4}
                  required
                  maxLength={3000}
                  placeholder={t(
                    "Briefly explain what you want to discuss on the call…",
                    "कॉल पर आप किस विषय पर बात करना चाहते हैं, संक्षेप में लिखें…",
                  )}
                />
              </label>
              <div className="payment-box">
                <span className="payment-label">
                  <CreditCard size={16} />
                  {t("Payment option", "भुगतान विकल्प")}
                </span>
                <div className="payment-options">
                  {["UPI", "Card", "NetBanking", "Pay Later"].map((method) => (
                    <button
                      type="button"
                      key={method}
                      className={
                        paymentMethod === method
                          ? "payment-pill active"
                          : "payment-pill"
                      }
                      onClick={() => setPaymentMethod(method)}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>
              {submitError && <ErrorState error={submitError} />}
              <button disabled={busy} className="button">
                {busy
                  ? t("Processing…", "प्रक्रिया जारी…")
                  : paymentMethod === "Pay Later"
                    ? t("Confirm slot (Pay on call)", "स्लॉट कन्फर्म करें")
                    : t(
                        `Pay ₹${activeSlot.fee ?? lawyer.consultationFee ?? 0} via ${paymentMethod} & book`,
                        `${paymentMethod} से ₹${activeSlot.fee ?? lawyer.consultationFee ?? 0} भुगतान करें`,
                      )}
              </button>
            </form>
          )}
        </Modal>
      )}
    </section>
  );
}
