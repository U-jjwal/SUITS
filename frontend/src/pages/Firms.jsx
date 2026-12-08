import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Building2,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useApp } from "../app/context";
import { useResource } from "../features/useResource";
import { post } from "../services/api";
import { ErrorState, Loading, Modal } from "../components/common";

export default function Firms() {
  const { t } = useApp();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(params.get("q") || "");
  const [regOpen, setRegOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  const { data, loading, error, reload } = useResource(`/firms?${params}`);

  function applySearch(e) {
    e.preventDefault();
    const next = new URLSearchParams(params);
    query.trim() ? next.set("q", query.trim()) : next.delete("q");
    setParams(next);
  }

  function changeCity(city) {
    const next = new URLSearchParams(params);
    city ? next.set("city", city) : next.delete("city");
    setParams(next);
  }

  async function registerFirm(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setFormError("");
    try {
      const payload = Object.fromEntries(new FormData(e.currentTarget));
      await post("/firms", payload);
      setRegOpen(false);
      reload();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const firms = data?.firms || [];
  const cities = data?.cities || [];

  return (
    <section className="page">
      <div className="page-heading builder-header">
        <div>
          <p className="eyebrow">
            {t("LAW FIRMS & CHAMBERS", "लॉ फ़र्म और चैंबर्स")}
          </p>
          <h1>{t("Discover Law Firms.", "लॉ फ़र्म खोजें।")}</h1>
          <p>
            {t(
              "Browse verified legal chambers, search for any firm or advocate working there, or register your own law firm.",
              "सत्यापित लॉ फ़र्म देखें, वहाँ कार्यरत वकीलों को खोजें, या अपनी फ़र्म पंजीकृत करें।",
            )}
          </p>
        </div>
        <button
          type="button"
          className="button pill-btn"
          onClick={() => {
            setFormError("");
            setRegOpen(true);
          }}
        >
          <Plus size={16} />
          {t("Register your firm", "अपनी फ़र्म पंजीकृत करें")}
        </button>
      </div>

      <form className="firms-search-bar" onSubmit={applySearch}>
        <div className="firms-search-input">
          <Search size={18} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              "Search firms, practice areas, cities, or any firm’s lawyer…",
              "फ़र्म, शहर, कार्यक्षेत्र या फ़र्म के वकील का नाम खोजें…",
            )}
          />
        </div>
        <select
          value={params.get("city") || ""}
          onChange={(e) => changeCity(e.target.value)}
          aria-label="Filter by city"
        >
          <option value="">{t("All cities", "सभी शहर")}</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <button type="submit" className="button">
          {t("Search", "खोजें")}
        </button>
      </form>

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} retry={reload} />
      ) : firms.length === 0 ? (
        <div className="empty">
          <Building2 size={38} />
          <h2>{t("No law firms matched.", "कोई लॉ फ़र्म नहीं मिली।")}</h2>
          <p>
            {t(
              "Try clearing your search filter or register a new law firm.",
              "खोज फ़िल्टर हटाएँ या नई लॉ फ़र्म पंजीकृत करें।",
            )}
          </p>
        </div>
      ) : (
        <div className="firms-grid">
          {firms.map((firm) => {
            const monogram = firm.name
              .split(" ")
              .map((w) => w[0])
              .slice(0, 2)
              .join("")
              .toUpperCase();
            return (
              <article className="linkedin-profile-card firm-card" key={firm.id}>
                <div className="profile-cover firm-cover-sm">
                  <div className="profile-cover-pattern" aria-hidden="true">
                    <span>{firm.city}</span>
                  </div>
                </div>
                <div className="firm-card-body">
                  <div className="firm-logo-badge" aria-hidden="true">
                    {monogram}
                  </div>
                  <div className="name-verified-row">
                    <h2>
                      <Link to={`/firms/${firm.id}`}>{firm.name}</Link>
                    </h2>
                    <ShieldCheck size={16} className="verified-shield" />
                  </div>
                  <p className="firm-tagline">{firm.tagline}</p>
                  <div className="lawyer-meta-row">
                    <span>
                      <MapPin size={14} /> {firm.city}
                    </span>
                    <span>
                      <Users size={14} /> {firm.lawyersCount || 0}{" "}
                      {t("Advocates", "वकील")}
                    </span>
                    {firm.foundedYear && <span>Est. {firm.foundedYear}</span>}
                  </div>
                  {Array.isArray(firm.practiceAreas) &&
                    firm.practiceAreas.length > 0 && (
                      <div className="firm-tags">
                        {firm.practiceAreas.slice(0, 3).map((area) => (
                          <span className="practice-badge" key={area}>
                            {area}
                          </span>
                        ))}
                      </div>
                    )}
                  {Array.isArray(firm.teamPreview) &&
                    firm.teamPreview.length > 0 && (
                      <div className="firm-team-strip">
                        {firm.teamPreview.map((member) => (
                          <img
                            key={member.id}
                            src={member.avatarUrl || "/assets/lawyers/ananya.svg"}
                            alt={member.name}
                            title={member.name}
                          />
                        ))}
                        <span>
                          {firm.teamPreview.map((m) => m.name.replace("Adv. ", "")).join(", ")}
                        </span>
                      </div>
                    )}
                  <Link
                    className="button pill-btn full-width"
                    to={`/firms/${firm.id}`}
                    style={{ marginTop: "auto" }}
                  >
                    {t("View Firm & Lawyers", "फ़र्म व वकील देखें")}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {regOpen && (
        <Modal
          title={t("Register Your Law Firm", "अपनी लॉ फ़र्म पंजीकृत करें")}
          onClose={() => setRegOpen(false)}
        >
          <form className="form" onSubmit={registerFirm}>
            <label>
              {t("Law Firm / Chambers Name", "फ़र्म का नाम")}
              <input
                name="name"
                placeholder="e.g. LexBridge Chambers"
                required
                minLength={2}
                maxLength={140}
              />
            </label>
            <div className="builder-grid">
              <label>
                {t("City / Headquarters", "शहर")}
                <input name="city" placeholder="New Delhi" required />
              </label>
              <label>
                {t("Founded Year", "स्थापना वर्ष")}
                <input name="foundedYear" placeholder="2018" maxLength={12} />
              </label>
            </div>
            <label>
              {t("Headline / Tagline", "टैगलाइन")}
              <input
                name="tagline"
                placeholder="Full-service litigation & corporate advisory chambers"
                maxLength={220}
              />
            </label>
            <label>
              {t("Practice Areas (comma separated)", "कार्यक्षेत्र")}
              <input
                name="practiceAreas"
                placeholder="Property Law, Corporate & Startup Law, Arbitration"
              />
            </label>
            <label>
              {t("About the Firm", "फ़र्म के बारे में")}
              <textarea
                name="about"
                rows={3}
                placeholder="Describe your firm’s focus, courts, and client approach…"
              />
            </label>
            {formError && <ErrorState error={formError} />}
            <button className="button" disabled={busy}>
              {busy ? "Registering…" : "Register Law Firm"}
            </button>
          </form>
        </Modal>
      )}
    </section>
  );
}
