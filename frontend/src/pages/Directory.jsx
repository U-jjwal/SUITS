import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Search,
  SlidersHorizontal,
  Scale,
  MapPin,
  ShieldCheck,
  Star,
  Clock,
  IndianRupee,
} from "lucide-react";
import { useApp } from "../app/context";
import { useResource } from "../features/useResource";
import { post } from "../services/api";
import { Loading, ErrorState, Modal, Disclaimer } from "../components/common";
export default function Directory({ openAuth }) {
  const { t, user } = useApp();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get("name") || "");
  const [selected, setSelected] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [sent, setSent] = useState(false);
  const {
    data,
    error: loadError,
    loading,
    reload,
  } = useResource(`/lawyers?${params}`);
  useEffect(() => {
    if (search === (params.get("name") || "")) return;
    const timer = setTimeout(
      () =>
        setParams(
          (previous) => {
            const next = new URLSearchParams(previous);
            search ? next.set("name", search) : next.delete("name");
            return next;
          },
          { replace: true },
        ),
      250,
    );
    return () => clearTimeout(timer);
  }, [search, params, setParams]);
  const change = (key, value) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      value ? next.set(key, value) : next.delete(key);
      return next;
    });
  function request(lawyer) {
    setSelected(lawyer);
    setSent(false);
    setError("");
    if (!user) openAuth();
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await post("/requests", {
        lawyerId: selected.id,
        issue: new FormData(e.currentTarget).get("issue"),
      });
      setSent(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const filters = data?.filters || {
    practiceAreas: [],
    cities: [],
    languages: [],
  };
  function applySearch(e) {
    e.preventDefault();
    change("name", search.trim());
  }
  return (
    <section className="page">
      <div className="page-heading">
        <p className="eyebrow">
          {t("THE NEXT CONVERSATION IS YOUR CHOICE", "अगली बातचीत आपकी पसंद")}
        </p>
        <h1>{t("Find an advocate.", "वकील खोजें।")}</h1>
        <p>
          {t(
            "Explore factual profiles. Choose who you would like to contact.",
            "तथ्यात्मक प्रोफ़ाइल देखें। चुनें कि आप किससे संपर्क करना चाहते हैं।",
          )}
        </p>
      </div>
      <div className="directory-layout">
        <aside className="filter-panel">
          <h2>
            <SlidersHorizontal size={18} />
            {t("Narrow your search", "अपनी खोज चुनें")}
          </h2>
          <form onSubmit={applySearch} className="search-form">
            <label>
              {t("Name or specialty", "नाम या विशेषज्ञता")}
              <div className="search-input">
                <Search size={18} />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("Search advocates", "वकील खोजें")}
                />
              </div>
            </label>
            <button type="submit" className="button search-btn">
              {t("Search", "खोजें")}
            </button>
          </form>
          {[
            [
              "practiceArea",
              "Practice area",
              "कार्यक्षेत्र",
              filters.practiceAreas,
            ],
            ["city", "City", "शहर", filters.cities],
            ["language", "Language", "भाषा", filters.languages || []],
          ].map(([key, en, hi, values]) => (
            <label key={key}>
              {t(en, hi)}
              <select
                value={params.get(key) || ""}
                onChange={(e) => change(key, e.target.value)}
              >
                <option value="">{t("All", "सभी")}</option>
                {[
                  ...new Set([
                    ...(params.get(key) ? [params.get(key)] : []),
                    ...values,
                  ]),
                ].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          ))}
          <label>
            {t("Max consultation fee", "अधिकतम शुल्क")}
            <select
              value={params.get("maxFee") || ""}
              onChange={(e) => change("maxFee", e.target.value)}
            >
              <option value="">{t("Any fee", "कोई भी शुल्क")}</option>
              <option value="800">₹800 {t("or less", "या कम")}</option>
              <option value="1200">₹1,200 {t("or less", "या कम")}</option>
              <option value="1500">₹1,500 {t("or less", "या कम")}</option>
              <option value="2000">₹2,000 {t("or less", "या कम")}</option>
            </select>
          </label>
          <button
            className="text-link"
            onClick={() => {
              setSearch("");
              setParams({});
            }}
          >
            {t("Clear filters", "फ़िल्टर हटाएँ")}
          </button>
          <div className="filter-note">
            <ShieldCheck size={22} />
            <p>
              {t(
                "Enrolment checked means the enrolment record has been checked. It is not a quality rating.",
                "पंजीकरण जाँचा गया का अर्थ रिकॉर्ड की जाँच है। यह गुणवत्ता की रेटिंग नहीं है।",
              )}
            </p>
          </div>
        </aside>
        <div>
          {filters.practiceAreas.length > 0 && (
            <div className="quick-chips" aria-label={t("Practice area filters", "कार्यक्षेत्र फ़िल्टर")}>
              <button
                type="button"
                className={!params.get("practiceArea") ? "chip active" : "chip"}
                onClick={() => change("practiceArea", "")}
              >
                {t("All", "सभी")}
              </button>
              {filters.practiceAreas.map((area) => (
                <button
                  type="button"
                  key={area}
                  className={
                    params.get("practiceArea") === area ? "chip active" : "chip"
                  }
                  onClick={() => change("practiceArea", area)}
                >
                  {area}
                </button>
              ))}
            </div>
          )}
          <div className="results-heading">
            <span>
              {loading
                ? t("Searching…", "खोज जारी…")
                : `${data?.lawyers.length || 0} ${t("advocates", "वकील")}`}
            </span>
            <span>{t("Order: alphabetical", "क्रम: वर्णानुक्रम")}</span>
          </div>
          {loading ? (
            <Loading />
          ) : loadError ? (
            <ErrorState error={loadError} retry={reload} />
          ) : data.lawyers.length ? (
            <div className="lawyer-results">
              {data.lawyers.map((l) => (
                <article className="lawyer-result linkedin-card" key={l.id}>
                  <div className="card-cover" aria-hidden="true">
                    <span>{l.practiceArea}</span>
                  </div>
                  <div className="card-body">
                    <Link
                      to={`/lawyers/${l.id}`}
                      className="card-avatar-link"
                      aria-label={l.name}
                    >
                      {l.avatarUrl ? (
                        <img
                          src={l.avatarUrl}
                          alt={l.name}
                          className="card-avatar"
                        />
                      ) : (
                        <div className="lawyer-initial card-avatar" aria-hidden="true">
                          {l.name
                            .split(" ")
                            .map((x) => x[0])
                            .slice(0, 2)
                            .join("")}
                        </div>
                      )}
                    </Link>
                    <div className="card-name-row">
                      <h2>
                        <Link to={`/lawyers/${l.id}`}>{l.name}</Link>
                      </h2>
                      <ShieldCheck
                        size={16}
                        className="verified-shield"
                        aria-label={t("Enrolment checked", "पंजीकरण जाँचा गया")}
                      />
                    </div>
                    <p className="practice-badge">{l.practiceArea}</p>
                    {l.bio && <p className="card-bio">{l.bio}</p>}
                    <div className="card-meta">
                      <span>
                        <MapPin size={14} /> {l.city}
                      </span>
                      {l.experienceYears ? (
                        <span>
                          <Clock size={14} /> {l.experienceYears}{" "}
                          {t("yrs", "वर्ष")}
                        </span>
                      ) : null}
                      {l.rating && (
                        <span>
                          <Star size={14} /> {l.rating}
                        </span>
                      )}
                    </div>
                    {(() => {
                      const fees = Array.isArray(l.sessions)
                        ? l.sessions.map((s) => Number(s.fee)).filter(Number.isFinite)
                        : [];
                      const startFee = fees.length
                        ? Math.min(...fees)
                        : l.consultationFee;
                      return startFee ? (
                        <div className="card-fee">
                          {t("From", "शुरू")} <IndianRupee size={14} />
                          {startFee} / {t("session", "सत्र")}
                        </div>
                      ) : null;
                    })()}
                    <div className="card-actions">
                      <Link className="button pill-btn full-width" to={`/lawyers/${l.id}`}>
                        {t("View profile & book", "प्रोफ़ाइल व स्लॉट देखें")}
                      </Link>
                      <button
                        className="button secondary pill-btn full-width"
                        onClick={() => request(l)}
                      >
                        {t("Request a consultation", "परामर्श का अनुरोध")}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty">
              <Scale size={40} strokeWidth={1} />
              <h2>
                {t("No advocates to show yet.", "अभी कोई वकील उपलब्ध नहीं।")}
              </h2>
              <p>
                {t(
                  "There are no approved profiles matching this search. Try another filter or explore official legal-aid services.",
                  "इस खोज से मेल खाती स्वीकृत प्रोफ़ाइल नहीं है। अन्य फ़िल्टर या सरकारी कानूनी सहायता देखें।",
                )}
              </p>
              <Link className="button dark" to="/legal-aid">
                {t("Explore legal aid", "कानूनी सहायता देखें")}
              </Link>
            </div>
          )}
          <Disclaimer />
        </div>
      </div>
      {selected && user && (
        <Modal
          title={
            sent
              ? t("Request sent.", "अनुरोध भेज दिया गया।")
              : t(`Contact ${selected.name}`, `${selected.name} से संपर्क करें`)
          }
          onClose={() => setSelected(null)}
        >
          {sent ? (
            <>
              <p>
                {t(
                  "Your request is visible to your chosen advocate. This is not a confirmed appointment.",
                  "आपका अनुरोध चुने हुए वकील को दिखाई देगा। यह पुष्टि किया हुआ अपॉइंटमेंट नहीं है।",
                )}
              </p>
              <Link className="button" to="/dashboard">
                {t("View my requests", "मेरे अनुरोध देखें")}
              </Link>
            </>
          ) : user.role !== "client" ? (
            <p>
              {t(
                "Consultation requests are available to client accounts.",
                "परामर्श अनुरोध सहायता चाहने वाले खातों के लिए हैं।",
              )}
            </p>
          ) : (
            <form className="form" onSubmit={submit}>
              <p>
                {t(
                  "Share a brief summary. Avoid identity numbers, passwords or confidential documents.",
                  "संक्षिप्त सार साझा करें। पहचान संख्या, पासवर्ड या गोपनीय दस्तावेज़ न लिखें।",
                )}
              </p>
              <label>
                {t(
                  "What would you like to discuss?",
                  "आप किस बारे में बात करना चाहते हैं?",
                )}
                <textarea name="issue" rows={5} required maxLength={3000} />
              </label>
              <label className="consent">
                <input type="checkbox" required />
                {t(
                  "Share this summary with the advocate I selected.",
                  "यह सार मेरे चुने हुए वकील से साझा करें।",
                )}
              </label>
              {error && <ErrorState error={error} />}
              <button disabled={busy} className="button">
                {busy
                  ? t("Sending…", "भेज रहे हैं…")
                  : t("Send request", "अनुरोध भेजें")}
              </button>
              <Disclaimer />
            </form>
          )}
        </Modal>
      )}
    </section>
  );
}
