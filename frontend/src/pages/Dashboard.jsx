import { useState } from "react";
import { Link } from "react-router-dom";
import {
  MessageSquare,
  RefreshCw,
  Calendar,
  CheckCircle2,
  Clock,
  Scale,
  Search,
} from "lucide-react";
import { useApp } from "../app/context";
import { useResource } from "../features/useResource";
import { api } from "../services/api";
import { Loading, ErrorState } from "../components/common";
import ConsultationWorkspace from "../features/ConsultationWorkspace";
export default function Dashboard({ openAuth }) {
  const { user, ready, t, authError, refreshSession } = useApp();
  if (!ready) return <Loading />;
  if (authError) return <ErrorState error={authError} retry={refreshSession} />;
  if (!user)
    return (
      <section className="page empty">
        <h1>
          {t("Your conversations, in one place.", "आपकी बातचीत, एक जगह।")}
        </h1>
        <p>
          {t(
            "Log in to view your consultation requests.",
            "अपने परामर्श अनुरोध देखने के लिए लॉग इन करें।",
          )}
        </p>
        <button className="button" onClick={openAuth}>
          {t("Log in", "लॉग इन")}
        </button>
      </section>
    );
  return <RequestList key={user.id} />;
}
function RequestList() {
  const { user, t, lang } = useApp();
  const { data, error, loading, reload } = useResource("/requests");
  const [busy, setBusy] = useState(null),
    [actionError, setActionError] = useState(""),
    [filter, setFilter] = useState("All"),
    [activeRequest, setActiveRequest] = useState(null);
  const statuses = {
    Pending: t("Pending", "लंबित"),
    Accepted: t("Accepted", "स्वीकृत"),
    Declined: t("Declined", "अस्वीकृत"),
    Cancelled: t("Cancelled", "रद्द"),
  };
  async function update(id, status) {
    if (busy) return;
    setBusy(id);
    setActionError("");
    try {
      await api(`/requests/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      reload();
    } catch (e) {
      setActionError(e.message);
    } finally {
      setBusy(null);
    }
  }
  const allRequests = data?.requests || [];
  const filtered =
    filter === "All"
      ? allRequests
      : allRequests.filter((r) => r.status === filter);
  const pendingCount = allRequests.filter((r) => r.status === "Pending").length;
  const acceptedCount = allRequests.filter(
    (r) => r.status === "Accepted",
  ).length;
  const initials = (user.name || "U")
    .split(" ")
    .map((x) => x[0])
    .slice(0, 2)
    .join("");

  return (
    <section className="page">
      <div className="linkedin-profile-card dashboard-hero-card">
        <div className="profile-cover">
          <div className="profile-cover-pattern" aria-hidden="true">
            <span>{t("YOUR SUITS ACCOUNT", "आपका SUITS खाता")}</span>
          </div>
        </div>
        <div className="profile-card-body">
          <div className="profile-avatar-row">
            <div className="lawyer-initial profile-avatar-overlap" aria-hidden="true">
              {initials}
            </div>
            <div className="profile-right-org">
              <span className="org-chip">
                <Scale size={15} />
                {user.role === "lawyer"
                  ? t("Advocate Account", "वकील खाता")
                  : t("Client Account", "क्लाइंट खाता")}{" "}
                · {user.status}
              </span>
            </div>
          </div>
          <div className="name-verified-row">
            <h1>
              {t("Hello,", "नमस्ते,")} {user.name}.
            </h1>
          </div>
          <p className="profile-headline">
            {user.email} ·{" "}
            {t(
              "Keep track of your consultation requests and call bookings.",
              "अपने परामर्श अनुरोधों और कॉल बुकिंग की स्थिति देखें।",
            )}
          </p>
          <div className="profile-action-pills">
            {user.role === "lawyer" ? (
              <Link className="button pill-btn" to="/lawyer/profile">
                {t("Edit profile & sessions", "प्रोफ़ाइल व सत्र संपादित करें")}
              </Link>
            ) : (
              <Link className="button pill-btn" to="/lawyers">
                <Search size={15} />
                {t("Find an advocate", "वकील खोजें")}
              </Link>
            )}
            <Link className="button secondary pill-btn" to="/legal-aid">
              {t("AI Legal Advisor", "AI कानूनी सलाहकार")}
            </Link>
            <button
              type="button"
              className="button secondary pill-btn"
              onClick={reload}
            >
              <RefreshCw size={15} />
              {t("Refresh", "रीफ़्रेश करें")}
            </button>
          </div>
        </div>
      </div>

      <div className="dashboard-stats">
        <div className="stat-card">
          <Calendar size={18} />
          <div>
            <strong>{allRequests.length}</strong>
            <span>{t("Total bookings", "कुल अनुरोध")}</span>
          </div>
        </div>
        <div className="stat-card">
          <Clock size={18} />
          <div>
            <strong>{pendingCount}</strong>
            <span>{t("Pending review", "लंबित")}</span>
          </div>
        </div>
        <div className="stat-card">
          <CheckCircle2 size={18} />
          <div>
            <strong>{acceptedCount}</strong>
            <span>{t("Accepted calls", "स्वीकृत")}</span>
          </div>
        </div>
      </div>

      {user.role === "lawyer" && (
        <div className="notice builder-banner">
          <span>
            {user.status === "Verified"
              ? t(
                  "Your enrolment has been checked. Your profile is visible in the directory.",
                  "आपका पंजीकरण जाँचा गया है। आपकी प्रोफ़ाइल निर्देशिका में दिखाई देती है।",
                )
              : t(
                  "Verification pending. Your profile is private until an administrator checks your enrolment.",
                  "सत्यापन बाकी है। पंजीकरण जाँच तक आपकी प्रोफ़ाइल निजी रहेगी।",
                )}
          </span>
          <Link className="button secondary" to="/lawyer/profile">
            {t("Edit profile & sessions", "प्रोफ़ाइल व सत्र संपादित करें")}
          </Link>
        </div>
      )}

      <div className="section-heading">
        <h2>
          {user.role === "lawyer"
            ? t("Incoming requests", "प्राप्त अनुरोध")
            : t("Your requests", "आपके अनुरोध")}
        </h2>
        <div className="quick-chips">
          {["All", "Pending", "Accepted", "Declined", "Cancelled"].map((tab) => (
            <button
              key={tab}
              type="button"
              className={filter === tab ? "chip active" : "chip"}
              onClick={() => setFilter(tab)}
            >
              {tab === "All" ? t("All", "सभी") : statuses[tab]}
            </button>
          ))}
        </div>
      </div>
      {actionError && <ErrorState error={actionError} />}
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} retry={reload} />
      ) : filtered.length ? (
        <div className="request-list">
          {filtered.map((r) => (
            <article className="request-card" key={r.id}>
              <div className="request-card-heading">
                <div>
                  <p className="eyebrow">
                    {t("CONSULTATION REQUEST", "परामर्श अनुरोध")} #{r.id}
                  </p>
                  <h3>
                    {user.role === "client" ? r.lawyerName : r.clientName}
                  </h3>
                </div>
                <span className={`status ${r.status.toLowerCase()}`}>
                  {statuses[r.status]}
                </span>
              </div>
              <p className="issue-summary">{r.issue}</p>
              {(r.slot || r.paymentMethod) && (
                <div className="booking-meta-strip">
                  {r.slot && (
                    <span>
                      {r.slot.mode} · {r.slot.day} {r.slot.time} (
                      {r.slot.duration})
                    </span>
                  )}
                  {r.paymentMethod && (
                    <span className="payment-tag">
                      {r.paymentStatus || "Paid"} · {r.paymentMethod}
                      {r.amount ? ` (₹${r.amount})` : ""}
                    </span>
                  )}
                </div>
              )}
              {r.createdAt && (
                <time>
                  {new Date(
                    r.createdAt.replace(" ", "T") + "Z",
                  ).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", {
                    dateStyle: "medium",
                  })}
                </time>
              )}
              <div className="actions">
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => setActiveRequest(r)}
                >
                  {r.status === "Accepted"
                    ? t("Join Call / Chat & Notes", "कॉल व चैट खोलें")
                    : t("Chat, Docs & Manage", "चैट व दस्तावेज़")}
                </button>
                {user.role === "lawyer" && r.status === "Pending" && (
                  <>
                    <button
                      className="button"
                      disabled={busy !== null}
                      onClick={() => update(r.id, "Accepted")}
                    >
                      {t("Accept request", "अनुरोध स्वीकार करें")}
                    </button>
                    <button
                      className="button secondary"
                      disabled={busy !== null}
                      onClick={() => update(r.id, "Declined")}
                    >
                      {t("Decline", "अस्वीकार करें")}
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty">
          <MessageSquare size={34} />
          <h2>{t("No requests yet.", "अभी कोई अनुरोध नहीं।")}</h2>
          <p>
            {user.role === "lawyer"
              ? t(
                  "Requests initiated by clients will appear here.",
                  "सहायता चाहने वालों के अनुरोध यहाँ दिखाई देंगे।",
                )
              : t(
                  "When you contact an advocate, your request will appear here.",
                  "वकील से संपर्क करने पर आपका अनुरोध यहाँ दिखाई देगा।",
                )}
          </p>
          {user.role === "client" && (
            <Link className="button" to="/lawyers">
              {t("Find an advocate", "वकील खोजें")}
            </Link>
          )}
        </div>
      )}
      {activeRequest && (
        <ConsultationWorkspace
          request={
            allRequests.find((item) => item.id === activeRequest.id) ||
            activeRequest
          }
          onClose={() => setActiveRequest(null)}
          onRefresh={reload}
        />
      )}
    </section>
  );
}
