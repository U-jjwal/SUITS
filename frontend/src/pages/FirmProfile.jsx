import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Award,
  Building2,
  Clock,
  IndianRupee,
  MapPin,
  Search,
  ShieldCheck,
  Star,
  UserPlus,
  Users,
} from "lucide-react";
import { useApp } from "../app/context";
import { useResource } from "../features/useResource";
import { post } from "../services/api";
import { ErrorState, Loading } from "../components/common";

export default function FirmProfile() {
  const { id } = useParams();
  const { user, t } = useApp();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [joinedMsg, setJoinedMsg] = useState("");
  const [joinErr, setJoinErr] = useState("");
  const [busy, setBusy] = useState(false);

  const endpoint = query
    ? `/firms/${id}?q=${encodeURIComponent(query)}`
    : `/firms/${id}`;
  const { data, loading, error, reload } = useResource(endpoint);

  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} retry={reload} />;

  const firm = data?.firm;
  const lawyers = data?.lawyers || [];
  if (!firm) {
    return (
      <section className="page empty">
        <h1>Law firm not found.</h1>
        <Link className="button" to="/firms">
          Back to firms
        </Link>
      </section>
    );
  }

  const monogram = firm.name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  async function joinFirm() {
    if (busy) return;
    setBusy(true);
    setJoinErr("");
    setJoinedMsg("");
    try {
      await post(`/firms/${firm.id}/join`, {});
      setJoinedMsg(`You are now listed as an advocate at ${firm.name}.`);
      reload();
    } catch (err) {
      setJoinErr(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="page">
      <Link className="breadcrumb" to="/firms">
        <ArrowLeft size={16} />
        {t("Back to all law firms", "सभी लॉ फ़र्म पर लौटें")}
      </Link>

      <div className="linkedin-profile-card" style={{ marginTop: "14px" }}>
        <div className="profile-cover">
          <div className="profile-cover-pattern" aria-hidden="true">
            <span>{firm.city}</span>
          </div>
        </div>
        <div className="profile-card-body">
          <div className="profile-avatar-row">
            <div className="firm-logo-badge lg" aria-hidden="true">
              {monogram}
            </div>
            <div className="profile-right-org">
              <span className="org-chip">
                <Building2 size={15} />
                Est. {firm.foundedYear || "2020"} · {lawyers.length}{" "}
                {t("Advocates", "वकील")}
              </span>
            </div>
          </div>

          <div className="name-verified-row">
            <h1>{firm.name}</h1>
            <ShieldCheck size={18} className="verified-shield" />
          </div>
          <p className="profile-headline">{firm.tagline}</p>
          <div className="lawyer-meta-row">
            <span>
              <MapPin size={15} /> {firm.city}, India
            </span>
            <span>
              <Users size={15} /> {lawyers.length}{" "}
              {t("Bar-verified advocates on SUITS", "SUITS पर सत्यापित वकील")}
            </span>
          </div>

          <div className="profile-action-pills">
            <a className="button pill-btn" href="#firm-lawyers">
              <Search size={15} />
              {t("Search firm’s advocates", "फ़र्म के वकील खोजें")}
            </a>
            {user?.role === "lawyer" && (
              <button
                type="button"
                className="button secondary pill-btn"
                disabled={busy}
                onClick={joinFirm}
              >
                <UserPlus size={15} />
                {busy
                  ? "Linking…"
                  : t("I work here — Join firm", "मैं यहाँ कार्यरत हूँ — जुड़ें")}
              </button>
            )}
          </div>
        </div>
      </div>

      {joinedMsg && (
        <div className="notice" style={{ marginTop: "16px" }}>
          {joinedMsg}
        </div>
      )}
      {joinErr && <ErrorState error={joinErr} />}

      <div className="profile-two-col" style={{ marginTop: "22px" }}>
        <section className="profile-section" style={{ marginTop: 0 }}>
          <h2>
            <Building2 size={20} /> {t("About the firm", "फ़र्म के बारे में")}
          </h2>
          <p className="profile-bio" style={{ marginTop: 0 }}>
            {firm.about}
          </p>
          {Array.isArray(firm.practiceAreas) && firm.practiceAreas.length > 0 && (
            <div className="firm-tags" style={{ marginTop: "14px" }}>
              {firm.practiceAreas.map((a) => (
                <span className="practice-badge" key={a}>
                  {a}
                </span>
              ))}
            </div>
          )}
        </section>

        <section className="profile-section" style={{ marginTop: 0 }}>
          <h2>
            <Award size={20} />{" "}
            {t("Client & Practice Experience", "ग्राहक और कार्य अनुभव")}
          </h2>
          <div className="case-study-grid">
            {(firm.experienceHighlights || []).map((exp, idx) => (
              <article className="case-study-card" key={idx}>
                <strong>{exp.title}</strong>
                <p style={{ margin: "4px 0 0" }}>{exp.detail}</p>
              </article>
            ))}
          </div>
        </section>
      </div>

      <section className="profile-section" id="firm-lawyers">
        <div className="builder-card-head" style={{ marginBottom: "18px" }}>
          <h2>
            <Users size={20} />
            {t(`Advocates at ${firm.name}`, `${firm.name} के वकील`)} (
            {lawyers.length})
          </h2>
          <form
            className="firm-lawyer-search"
            onSubmit={(e) => {
              e.preventDefault();
              setQuery(search.trim());
            }}
          >
            <div className="conv-search" style={{ marginBottom: 0 }}>
              <Search size={15} />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(
                  "Search lawyers in this firm…",
                  "इस फ़र्म के वकील खोजें…",
                )}
              />
            </div>
            <button type="submit" className="button secondary pill-btn">
              {t("Search", "खोजें")}
            </button>
          </form>
        </div>

        {lawyers.length === 0 ? (
          <p className="muted-note">
            {t(
              "No advocates matched this search in the firm yet.",
              "इस खोज से कोई वकील नहीं मिला।",
            )}
          </p>
        ) : (
          <div className="lawyer-results">
            {lawyers.map((l) => {
              const fees = Array.isArray(l.sessions)
                ? l.sessions.map((s) => Number(s.fee)).filter(Number.isFinite)
                : [];
              const startFee = fees.length ? Math.min(...fees) : l.consultationFee;
              return (
                <article className="lawyer-result linkedin-card" key={l.id}>
                  <div className="card-cover" aria-hidden="true">
                    <span>{l.practiceArea}</span>
                  </div>
                  <div className="card-body">
                    <Link to={`/lawyers/${l.id}`} className="card-avatar-link">
                      <img
                        src={l.avatarUrl || "/assets/lawyers/ananya.svg"}
                        alt={l.name}
                        className="card-avatar"
                      />
                    </Link>
                    <div className="card-name-row">
                      <h2>
                        <Link to={`/lawyers/${l.id}`}>{l.name}</Link>
                      </h2>
                      <ShieldCheck size={16} className="verified-shield" />
                    </div>
                    <p className="practice-badge">{l.practiceArea}</p>
                    <div className="card-meta">
                      <span>
                        <MapPin size={14} /> {l.city}
                      </span>
                      {l.experienceYears && (
                        <span>
                          <Clock size={14} /> {l.experienceYears} yrs
                        </span>
                      )}
                      {l.rating && (
                        <span>
                          <Star size={14} /> {l.rating}
                        </span>
                      )}
                    </div>
                    {startFee && (
                      <div className="card-fee">
                        From <IndianRupee size={14} />
                        {startFee} / session
                      </div>
                    )}
                    <div className="card-actions">
                      <Link
                        className="button pill-btn full-width"
                        to={`/lawyers/${l.id}`}
                      >
                        View profile & book
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </section>
  );
}
