import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Check,
  FileText,
  MessageSquare,
  RotateCcw,
  Home,
  ShoppingBag,
  Briefcase,
  Users,
  ShieldAlert,
  Banknote,
  HelpCircle,
} from "lucide-react";

const CATEGORY_ICONS = {
  property: Home,
  consumer: ShoppingBag,
  employment: Briefcase,
  family: Users,
  criminal: ShieldAlert,
  money: Banknote,
};
import { useApp } from "../app/context";
import { useResource } from "../features/useResource";
import { resolveIssue } from "../features/triage";
import { Loading, ErrorState, Disclaimer } from "../components/common";
export default function IssueFinder() {
  const { t, text } = useApp();
  const [params] = useSearchParams();
  const [category, setCategory] = useState(params.get("category") || ""),
    [stage, setStage] = useState(""),
    [step, setStep] = useState(0);
  const { data, error, loading, reload } = useResource("/categories");
  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} retry={reload} />;
  const selected = data.categories.find((x) => x.id === category);
  const result = resolveIssue(category, stage);
  return (
    <section className="page finder">
      <div className="page-heading">
        <p className="eyebrow">{t("YOUR STARTING POINT", "आपकी शुरुआत")}</p>
        <h1>{t("Let’s make sense of it.", "आइए इसे समझें।")}</h1>
        <p>
          {t(
            "A few simple choices. No legal jargon, no personal details needed.",
            "कुछ आसान विकल्प। न कठिन कानूनी भाषा, न निजी विवरण की ज़रूरत।",
          )}
        </p>
      </div>
      <div className="finder-layout">
        <aside className="finder-sidebar">
          <p className="eyebrow">{t("A LITTLE CLARITY", "थोड़ी स्पष्टता")}</p>
          {[
            t("Your situation", "आपकी स्थिति"),
            t("Where you are now", "आप अभी कहाँ हैं"),
            t("Your next step", "आपका अगला कदम"),
          ].map((x, i) => (
            <div
              key={x}
              className={`progress-step ${step === i ? "current" : ""}`}
            >
              <span>{step > i ? <Check size={16} /> : i + 1}</span>
              {x}
            </div>
          ))}
          <p className="fine-print">
            {t(
              "Your selections stay in this page. We do not save a description of your situation.",
              "आपके चयन इसी पेज पर रहते हैं। आपकी स्थिति का विवरण सहेजा नहीं जाता।",
            )}
          </p>
        </aside>
        <div className="finder-panel">
          <div className="finder-progress-bar" aria-hidden="true">
            <div style={{ width: `${((step + 1) / 3) * 100}%` }} />
          </div>
          {step === 0 ? (
            <>
              <h2>
                {t("What is your concern about?", "आपकी समस्या किस बारे में है?")}
              </h2>
              <div className="choice-grid">
                {data.categories.map((c) => {
                  const Icon = CATEGORY_ICONS[c.id] || FileText;
                  return (
                    <button
                      key={c.id}
                      aria-pressed={category === c.id}
                      className={category === c.id ? "choice selected" : "choice"}
                      onClick={() => setCategory(c.id)}
                    >
                      <span className="choice-icon" aria-hidden="true">
                        <Icon size={18} />
                      </span>
                      <div>
                        <strong>{text(c.title)}</strong>
                        <span>{text(c.description)}</span>
                      </div>
                    </button>
                  );
                })}
                <button
                  className={
                    category === "unsure"
                      ? "choice choice-wide selected"
                      : "choice choice-wide"
                  }
                  aria-pressed={category === "unsure"}
                  onClick={() => setCategory("unsure")}
                >
                  <span className="choice-icon" aria-hidden="true">
                    <HelpCircle size={18} />
                  </span>
                  <div>
                    <strong>{t("I’m not sure", "मुझे पता नहीं")}</strong>
                    <span>{t("Or something else", "या कोई दूसरी समस्या")}</span>
                  </div>
                </button>
              </div>
              <button
                className="button"
                disabled={!category}
                onClick={() => setStep(1)}
              >
                {t("Continue", "आगे बढ़ें")}
              </button>
            </>
          ) : step === 1 ? (
            <>
              <h2>
                {t("Where are you in the process?", "आप प्रक्रिया में कहाँ हैं?")}
              </h2>
              <div className="choice-grid single">
                {[
                  [
                    "starting",
                    "I’m trying to understand my options",
                    "मैं विकल्प समझना चाहता/चाहती हूँ",
                  ],
                  [
                    "documents",
                    "I have documents or a notice",
                    "मेरे पास दस्तावेज़ या नोटिस है",
                  ],
                  [
                    "urgent",
                    "There may be an urgent deadline",
                    "कोई तत्काल समय-सीमा हो सकती है",
                  ],
                ].map(([id, en, hi]) => (
                  <button
                    className={stage === id ? "choice selected" : "choice"}
                    aria-pressed={stage === id}
                    key={id}
                    onClick={() => setStage(id)}
                  >
                    {t(en, hi)}
                  </button>
                ))}
              </div>
              <div className="actions">
                <button className="button secondary" onClick={() => setStep(0)}>
                  {t("Back", "वापस")}
                </button>
                <button
                  className="button"
                  disabled={!stage}
                  onClick={() => setStep(2)}
                >
                  {t("See my starting point", "मेरी शुरुआत देखें")}
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="eyebrow">
                {t("A SUGGESTED STARTING POINT", "शुरुआत का एक सुझाव")}
              </p>
              <h2>
                {selected
                  ? text(selected.title)
                  : t("Start with a conversation", "बातचीत से शुरुआत करें")}
              </h2>
              {result.urgent && (
                <p className="notice">
                  {t(
                    "If a deadline may apply, contact an advocate promptly. This tool cannot calculate or confirm deadlines.",
                    "समय-सीमा हो सकती है तो वकील से जल्द संपर्क करें। यह साधन समय-सीमा की गणना या पुष्टि नहीं करता।",
                  )}
                </p>
              )}
              <p>
                {t(
                  "Keep a short timeline and any relevant paperwork ready. An advocate can assess your specific circumstances.",
                  "एक छोटी समयरेखा और संबंधित दस्तावेज़ तैयार रखें। वकील आपकी परिस्थिति का आकलन कर सकते हैं।",
                )}
              </p>
              <div className="result-links">
                {result.guide && (
                  <Link className="result-link" to={`/guides/${result.guide}`}>
                    <FileText />
                    <div>
                      <strong>
                        {t("Prepare for a conversation", "बातचीत की तैयारी करें")}
                      </strong>
                      <span>
                        {t(
                          "Guide and document checklist",
                          "मार्गदर्शिका और दस्तावेज़ सूची",
                        )}
                      </span>
                    </div>
                  </Link>
                )}
                <Link
                  className="result-link"
                  to={
                    selected
                      ? `/lawyers?practiceArea=${encodeURIComponent(selected.area)}`
                      : "/lawyers"
                  }
                >
                  <MessageSquare />
                  <div>
                    <strong>{t("Find an advocate", "वकील खोजें")}</strong>
                    <span>
                      {t(
                        "Browse factual profiles and choose whom to contact",
                        "प्रोफ़ाइल देखें और किससे संपर्क करना है, चुनें",
                      )}
                    </span>
                  </div>
                </Link>
                <Link to="/legal-aid" className="text-link">
                  {t(
                    "Prefer human support? Explore official legal aid.",
                    "मानवीय सहायता चाहिए? सरकारी कानूनी सहायता देखें।",
                  )}
                </Link>
              </div>
              <div className="actions">
                <button className="button secondary" onClick={() => setStep(1)}>
                  {t("Back", "वापस")}
                </button>
                <button
                  className="text-link"
                  onClick={() => {
                    setStep(0);
                    setCategory("");
                    setStage("");
                  }}
                >
                  <RotateCcw size={16} />
                  {t("Start again", "फिर शुरू करें")}
                </button>
              </div>
            </>
          )}
          <Disclaimer />
        </div>
      </div>
    </section>
  );
}
