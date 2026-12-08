import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BookOpen, Printer } from "lucide-react";
import { useApp } from "../app/context";
import { useResource } from "../features/useResource";
import { Loading, ErrorState, Disclaimer } from "../components/common";
export function Guides() {
  const { t, text } = useApp();
  const { data, error, loading, reload } = useResource("/guides");
  return (
    <section className="page">
      <div className="page-heading">
        <p className="eyebrow">
          {t("A LITTLE KNOWLEDGE GOES A LONG WAY", "थोड़ी जानकारी, बड़ा सहारा")}
        </p>
        <h1>
          {t("Understand. Prepare. Move forward.", "समझें। तैयारी करें। आगे बढ़ें।")}
        </h1>
        <p>
          {t(
            "Practical starting points for your next conversation.",
            "आपकी अगली बातचीत के लिए उपयोगी शुरुआत।",
          )}
        </p>
      </div>
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} retry={reload} />
      ) : (
        <>
          {data.preview && (
            <p className="notice">
              {t(
                "Preview library · These drafts are awaiting advocate review and are not published legal guidance.",
                "पूर्वावलोकन लाइब्रेरी · इन मसौदों की वकील द्वारा समीक्षा बाकी है। ये प्रकाशित कानूनी मार्गदर्शन नहीं हैं।",
              )}
            </p>
          )}
          <div className="guide-grid">
            {data.guides.map((g) => (
              <Link to={`/guides/${g.id}`} className="guide-card" key={g.id}>
                <BookOpen size={30} />
                <span className="tag">
                  {g.status === "draft"
                    ? t("Draft · review pending", "मसौदा · समीक्षा बाकी")
                    : t("Reviewed guide", "समीक्षित मार्गदर्शिका")}
                </span>
                <h2>{text(g.title)}</h2>
                <p>{text(g.description)}</p>
                <span className="text-link">
                  {t("Read guide & checklist", "मार्गदर्शिका और सूची पढ़ें")}
                </span>
              </Link>
            ))}
          </div>
          {!data.guides.length && (
            <div className="empty">
              <BookOpen />
              <h2>
                {t(
                  "Our guide library is being reviewed.",
                  "हमारी मार्गदर्शिकाओं की समीक्षा हो रही है।",
                )}
              </h2>
              <p>
                {t(
                  "In the meantime, explore official sources of legal assistance.",
                  "तब तक सरकारी कानूनी सहायता के विकल्प देखें।",
                )}
              </p>
              <Link className="button" to="/legal-aid">
                {t("Explore legal aid", "कानूनी सहायता देखें")}
              </Link>
            </div>
          )}
        </>
      )}
      <Disclaimer />
    </section>
  );
}
export function Guide() {
  const { id } = useParams();
  const { data, error, loading, reload } = useResource(`/guides/${id}`);
  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} retry={reload} />;
  return <GuideBody key={id} guide={data.guide} />;
}
function GuideBody({ guide: g }) {
  const { t, text } = useApp();
  const key = `suits-checklist-${g.id}`;
  const [checked, setChecked] = useState(() => {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(value)
        ? value.filter((x) => g.checklist.some((c) => c.id === x))
        : [];
    } catch {
      return [];
    }
  });
  const [save, setSave] = useState(() => {
      try {
        return localStorage.getItem(key) !== null;
      } catch {
        return false;
      }
    }),
    [storageError, setStorageError] = useState(false);
  useEffect(() => {
    try {
      if (save) localStorage.setItem(key, JSON.stringify(checked));
      else localStorage.removeItem(key);
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [checked, save, key]);
  return (
    <article className="page guide-page">
      <Link className="breadcrumb" to="/guides">
        {t("Legal guides /", "मार्गदर्शिकाएँ /")}
      </Link>
      <div className="page-heading">
        <p className="eyebrow">
          {t("PREPARE FOR YOUR NEXT CONVERSATION", "अगली बातचीत की तैयारी")}
        </p>
        <h1>{text(g.title)}</h1>
        <p>{text(g.description)}</p>
        <span className="tag">
          {g.reviewer
            ? `${t("Reviewed by", "समीक्षक")} ${g.reviewer} · ${g.reviewedAt}`
            : t(
                "Draft · Advocate review pending · No review date yet",
                "मसौदा · वकील की समीक्षा बाकी · समीक्षा तारीख उपलब्ध नहीं",
              )}
        </span>
      </div>
      <div className="guide-layout">
        <div>
          {g.status === "draft" && (
            <p className="notice">
              {t(
                "Preview content. This draft has not been reviewed by an advocate.",
                "पूर्वावलोकन सामग्री। वकील ने इस मसौदे की समीक्षा नहीं की है।",
              )}
            </p>
          )}
          {g.steps.map((s, i) => (
            <section className="guide-step" key={i}>
              <span className="step-index">{i + 1}</span>
              <div>
                <h2>{text(s.title)}</h2>
                <p>{text(s.body)}</p>
              </div>
            </section>
          ))}
          <section className="glossary">
            <h2>{t("Words, made simpler", "शब्दों का सरल अर्थ")}</h2>
            {g.glossary.map((v, i) => (
              <details key={i}>
                <summary>{text(v.term)}</summary>
                <p>{text(v.definition)}</p>
              </details>
            ))}
          </section>
          <section className="cost-note">
            <h2>{t("A note on costs & timing", "खर्च और समय के बारे में")}</h2>
            <p>
              {t(
                "Fees and timelines depend on the location, process and circumstances. Ask for a written explanation of consultation fees, court fees and other expenses. No estimate or outcome is promised here.",
                "शुल्क और समय स्थान, प्रक्रिया और परिस्थिति पर निर्भर हैं। परामर्श शुल्क, कोर्ट फीस और अन्य खर्च का लिखित विवरण माँगें। यहाँ खर्च या परिणाम का वादा नहीं किया जाता।",
              )}
            </p>
          </section>
          <section className="sources">
            <h3>{t("Official starting points", "सरकारी स्रोत")}</h3>
            {g.sources.map((s) => (
              <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
                {s.label}
              </a>
            ))}
            <p className="fine-print">
              {t(
                "These links are reference resources, not an endorsement or review of this draft.",
                "ये लिंक संदर्भ संसाधन हैं; ये इस मसौदे की समीक्षा या समर्थन नहीं हैं।",
              )}
            </p>
          </section>
          <Disclaimer />
        </div>
        <aside className="checklist">
          <div className="checklist-heading">
            <BookOpen size={24} />
            <span>{t("YOUR DOCUMENT CHECKLIST", "आपकी दस्तावेज़ सूची")}</span>
          </div>
          <h2>{t("Get a little more organised.", "थोड़ा और व्यवस्थित हों।")}</h2>
          <p>
            {checked.length} / {g.checklist.length}{" "}
            {t("items ready", "दस्तावेज़ तैयार")}
          </p>
          <progress
            value={checked.length}
            max={g.checklist.length}
            aria-label={t("Checklist progress", "सूची की प्रगति")}
          />
          {g.checklist.map((c) => (
            <label className="check-item" key={c.id}>
              <input
                type="checkbox"
                checked={checked.includes(c.id)}
                onChange={() =>
                  setChecked((previous) =>
                    previous.includes(c.id)
                      ? previous.filter((x) => x !== c.id)
                      : [...previous, c.id],
                  )
                }
              />
              <span>{text(c.label)}</span>
            </label>
          ))}
          <label className="save-choice">
            <input
              type="checkbox"
              checked={save}
              onChange={(e) => setSave(e.target.checked)}
            />
            {t("Remember progress on this device", "इस डिवाइस पर प्रगति याद रखें")}
          </label>
          {storageError && (
            <p role="alert">
              {t(
                "Storage is unavailable. Progress will last only while this page is open.",
                "स्टोरेज उपलब्ध नहीं। प्रगति पेज खुला रहने तक रहेगी।",
              )}
            </p>
          )}
          <button className="button dark" onClick={() => window.print()}>
            <Printer size={17} />
            {t("Print / Save as PDF", "प्रिंट / PDF सहेजें")}
          </button>
          <button
            className="text-link reset"
            onClick={() => {
              setChecked([]);
              setSave(false);
            }}
          >
            {t("Clear checklist", "सूची साफ़ करें")}
          </button>
          <p className="fine-print">
            {t(
              "Tick off what you have. No files are uploaded to SUITS.",
              "जो दस्तावेज़ हैं, उन्हें चुनें। SUITS पर फ़ाइल अपलोड नहीं होती।",
            )}
          </p>
        </aside>
      </div>
    </article>
  );
}
