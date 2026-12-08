import { useState } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  XCircle,
  Users,
  ShieldCheck,
  Clock,
  IndianRupee,
  RefreshCw,
} from "lucide-react";
import { useApp } from "../app/context";
import { useResource } from "../features/useResource";
import { api, post } from "../services/api";
import { ErrorState, Loading } from "../components/common";

export default function AdminDashboard({ openAuth }) {
  const { user, ready, t } = useApp();
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const isAdmin = user?.role === "admin";
  const statsRes = useResource(isAdmin ? "/admin/stats" : null);
  const pendingRes = useResource(isAdmin ? "/admin/lawyers/pending" : null);

  if (!ready) return <Loading />;

  if (!user) {
    return (
      <section className="page empty">
        <h1>{t("Administrator Console", "प्रशासक कंसोल")}</h1>
        <p>
          {t(
            "Sign in with your administrator account (admin@gmail.com) to verify advocates and monitor platform metrics.",
            "वकीलों के सत्यापन और प्लेटफ़ॉर्म आँकड़ों के लिए प्रशासक खाते से लॉग इन करें।",
          )}
        </p>
        <button className="button" onClick={openAuth}>
          {t("Log in", "लॉग इन")}
        </button>
      </section>
    );
  }

  if (!isAdmin) {
    return (
      <section className="page empty">
        <h1>{t("Admin access required", "प्रशासक अनुमति आवश्यक")}</h1>
        <p>
          {t(
            "This console is restricted to SUITS administrator accounts.",
            "यह पेज केवल SUITS प्रशासक खातों के लिए है।",
          )}
        </p>
        <Link className="button" to="/dashboard">
          {t("Back to dashboard", "डैशबोर्ड पर लौटें")}
        </Link>
      </section>
    );
  }

  async function handleAction(id, action) {
    if (busyId) return;
    setBusyId(id);
    setActionError("");
    setStatusMsg("");
    try {
      await post(`/admin/lawyers/${id}/${action}`, {});
      setStatusMsg(
        action === "approve"
          ? "Advocate approved and published to the directory."
          : "Advocate application marked as rejected.",
      );
      statsRes.reload();
      pendingRes.reload();
    } catch (e) {
      setActionError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  const stats = statsRes.data?.stats || {};
  const pending = pendingRes.data?.lawyers || [];

  return (
    <section className="page">
      <div className="page-heading builder-header">
        <div>
          <p className="eyebrow">SUITS ADMIN CONSOLE</p>
          <h1>Platform Overview & Advocate Verification</h1>
          <p>
            Review Bar Council enrolment credentials before publishing advocates to the public directory.
          </p>
        </div>
        <button
          type="button"
          className="button secondary pill-btn"
          onClick={() => {
            statsRes.reload();
            pendingRes.reload();
          }}
        >
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      <div className="admin-stats-grid">
        <div className="stat-card">
          <Users size={20} />
          <div>
            <strong>{stats.clients ?? 0}</strong>
            <span>Registered Clients</span>
          </div>
        </div>
        <div className="stat-card">
          <ShieldCheck size={20} />
          <div>
            <strong>{stats.verifiedLawyers ?? 0}</strong>
            <span>Verified Advocates</span>
          </div>
        </div>
        <div className="stat-card">
          <Clock size={20} />
          <div>
            <strong>{stats.pendingLawyers ?? 0}</strong>
            <span>Pending Verification</span>
          </div>
        </div>
        <div className="stat-card">
          <IndianRupee size={20} />
          <div>
            <strong>₹{(stats.totalRevenue ?? 0).toLocaleString("en-IN")}</strong>
            <span>Paid Bookings ({stats.totalRequests ?? 0})</span>
          </div>
        </div>
      </div>

      {actionError && <ErrorState error={actionError} />}
      {statusMsg && <div className="notice">{statusMsg}</div>}

      <div className="section-heading">
        <h2>Pending Advocate Applications ({pending.length})</h2>
      </div>

      {pendingRes.loading ? (
        <Loading />
      ) : pendingRes.error ? (
        <ErrorState error={pendingRes.error} retry={pendingRes.reload} />
      ) : pending.length === 0 ? (
        <div className="empty">
          <ShieldCheck size={36} />
          <h2>All caught up!</h2>
          <p>No advocates are currently waiting for Bar Council verification.</p>
        </div>
      ) : (
        <div className="request-list">
          {pending.map((lawyer) => (
            <article className="request-card" key={lawyer.id}>
              <div className="request-card-heading">
                <div>
                  <p className="eyebrow">APPLICATION #{lawyer.id}</p>
                  <h3>{lawyer.name}</h3>
                  <p className="muted-note">
                    {lawyer.email} · {lawyer.practiceArea} · {lawyer.city}
                  </p>
                </div>
                <span className="status pending">
                  Bar ID: {lawyer.barNumber}
                </span>
              </div>
              <div className="actions">
                <button
                  type="button"
                  className="button"
                  disabled={busyId !== null}
                  onClick={() => handleAction(lawyer.id, "approve")}
                >
                  <CheckCircle2 size={16} /> Approve & Verify
                </button>
                <button
                  type="button"
                  className="button secondary"
                  disabled={busyId !== null}
                  onClick={() => handleAction(lawyer.id, "reject")}
                >
                  <XCircle size={16} /> Reject
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
