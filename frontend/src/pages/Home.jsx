import { Link } from "react-router-dom";
import {
  House,
  ShoppingBag,
  BriefcaseBusiness,
  Users,
  Scale,
  FileText,
  Check,
  BookOpen,
  Languages,
  ShieldCheck,
  Video,
  MessageSquare,
  ArrowRight,
  Bot,
} from "lucide-react";
import { useApp } from "../app/context";

const areas = [
  [
    "property",
    House,
    "Property & housing",
    "संपत्ति और आवास",
    "Land, ownership, rent & RERA",
    "ज़मीन, मालिकाना हक, किराया और RERA",
  ],
  [
    "consumer",
    ShoppingBag,
    "Consumer concerns",
    "उपभोक्ता समस्याएँ",
    "Purchases, refunds & insurance",
    "खरीदारी, रिफ़ंड और बीमा",
  ],
  [
    "employment",
    BriefcaseBusiness,
    "Work & employment",
    "काम और रोज़गार",
    "Salary, contracts & workplace",
    "वेतन, अनुबंध और कार्यस्थल",
  ],
  [
    "family",
    Users,
    "Family matters",
    "पारिवारिक मामले",
    "Marriage, custody & mediation",
    "विवाह, कस्टडी और मध्यस्थता",
  ],
];

export default function Home({ openAuth }) {
  const { t, user } = useApp();
  const insidePath =
    user?.role === "admin"
      ? "/admin"
      : user?.role === "lawyer"
        ? "/lawyer/profile"
        : "/lawyers";

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">
            <span />{" "}
            {t("ABOUT THE SUITS PLATFORM", "SUITS प्लेटफ़ॉर्म के बारे में")}
          </p>
          <h1>
            {t("LEGAL HELP,", "कानूनी मदद,")}
            <br />
            {t("MADE SIMPLE.", "अब आसान।")}
            <br />
            <span>{t("MOVE FORWARD", "आगे बढ़ें")}</span>
            <br />
            {t("WITH CONFIDENCE.", "आत्मविश्वास से।")}
          </h1>
          <p className="hero-intro">
            {t(
              "SUITS is a bilingual legal-clarity and advocate-discovery platform for India. Understand your legal situation, analyze contracts, generate legal notice drafts, and book video/phone consultations with Bar-verified advocates.",
              "SUITS भारत के लिए एक द्विभाषी कानूनी स्पष्टता और वकील-खोज प्लेटफ़ॉर्म है। अपनी स्थिति समझें, अनुबंध जाँचें, नोटिस ड्राफ़्ट बनाएँ और सत्यापित वकीलों से वीडियो/फ़ोन परामर्श बुक करें।",
            )}
          </p>
          <div className="actions">
            {user ? (
              <>
                <Link className="button" to={insidePath}>
                  {t("Get inside", "अंदर प्रवेश करें")} <ArrowRight size={17} />
                </Link>
                <Link className="button secondary" to="/dashboard">
                  {t("Go to dashboard", "डैशबोर्ड देखें")}
                </Link>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="button"
                  onClick={() => openAuth("login")}
                >
                  {t("Get inside", "अंदर प्रवेश करें")} <ArrowRight size={17} />
                </button>
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => openAuth("register")}
                >
                  {t("Create account", "खाता बनाएँ")}
                </button>
              </>
            )}
          </div>
          <div className="hero-note">
            <ShieldCheck size={17} />
            {user
              ? t(
                  `Signed in as ${user.name} (${user.role}). Click "Get inside" to open all SUITS tools.`,
                  `${user.name} के रूप में लॉग इन। सभी टूल खोलने के लिए "अंदर प्रवेश करें" पर क्लिक करें।`,
                )
              : t(
                  "Sign in or create a free account to unlock the advocate directory, AI Advisor, and consultation rooms.",
                  "वकील निर्देशिका, AI सलाहकार और परामर्श कक्ष खोलने के लिए लॉग इन करें।",
                )}
          </div>
        </div>

        <div className="hero-art">
          <span className="art-word" aria-hidden="true">
            JUSTICE
          </span>
          <div className="statue-ring" />
          <img
            className="statue"
            src="/assets/statue.png"
            width="650"
            height="800"
            fetchPriority="high"
            alt={t(
              "Statue holding the scales of justice",
              "न्याय का तराज़ू थामे प्रतिमा",
            )}
          />
          <aside className="hero-language">
            <Languages size={22} />
            <div>
              <strong>{t("Your language.", "आपकी भाषा।")}</strong>
              <p>{t("Bilingual support.", "द्विभाषी सुविधा।")}</p>
              <span>English / हिन्दी</span>
            </div>
          </aside>
          <aside className="prep-note">
            <div className="prep-heading">
              <span className="small-icon">
                <FileText size={18} />
              </span>
              <span>
                {t("INSIDE THE PLATFORM", "प्लेटफ़ॉर्म के भीतर")}
              </span>
            </div>
            <h2>{t("Everything in one place.", "सब कुछ एक ही जगह।")}</h2>
            {[
              t("Bar-verified advocate directory & slots", "सत्यापित वकील निर्देशिका व स्लॉट"),
              t("AI Legal Advisor, Contract Checker & Drafts", "AI सलाहकार, अनुबंध जाँच व ड्राफ़्ट"),
              t("Built-in Video Call, Chat, Docs & Invoices", "वीडियो कॉल, चैट, दस्तावेज़ व रसीद"),
            ].map((x) => (
              <div className="prep-item" key={x}>
                <Check size={15} />
                {x}
              </div>
            ))}
            {user ? (
              <Link to={insidePath}>
                {t("Enter SUITS platform", "प्लेटफ़ॉर्म में प्रवेश करें")}
              </Link>
            ) : (
              <button
                type="button"
                className="text-link"
                onClick={() => openAuth("login")}
              >
                {t("Log in to get inside", "प्रवेश के लिए लॉग इन करें")}
              </button>
            )}
          </aside>
          <span className="art-caption">
            {t("CLARITY BEFORE COMPLEXITY", "जटिलता से पहले स्पष्टता")}
          </span>
        </div>
      </section>

      <div className="principles">
        <span>
          <BookOpen size={17} />
          {t("Plain-language guidance", "सरल भाषा में जानकारी")}
        </span>
        <span>
          <Languages size={17} />
          {t("Hindi & English", "हिन्दी और अंग्रेज़ी")}
        </span>
        <span>
          <ShieldCheck size={17} />
          {t("Bar-verified advocates", "पंजीकरण जाँचे गए वकील")}
        </span>
        <span>
          <Scale size={17} />
          {t("No paid rankings", "पैसे देकर रैंकिंग नहीं")}
        </span>
      </div>

      <section className="section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">
              {t("WHAT SUITS OFFERS", "SUITS क्या प्रदान करता है")}
            </p>
            <h2>
              {t(
                "One platform for legal clarity & consultations.",
                "कानूनी स्पष्टता और परामर्श के लिए एक प्लेटफ़ॉर्म।",
              )}
            </h2>
          </div>
        </div>
        <div className="area-grid">
          {areas.map(([id, Icon, en, hi, d, dh]) => (
            <div className="area-card" key={id}>
              <Icon size={29} strokeWidth={1.3} />
              <h3>{t(en, hi)}</h3>
              <p>{t(d, dh)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="how section">
        <div>
          <p className="eyebrow">
            {t("HOW THE PLATFORM WORKS", "प्लेटफ़ॉर्म कैसे काम करता है")}
          </p>
          <h2>
            {t("Built for both citizens", "नागरिकों और वकीलों,")}
            <br />
            {t("and enrolled advocates.", "दोनों के लिए निर्मित।")}
          </h2>
          <p className="section-copy">
            {t(
              "Clients get guided issue triage, AI document checks, and transparent slot booking. Advocates get a complete LinkedIn-style profile builder, session pricing, analytics, and a live consultation workspace.",
              "ग्राहकों को स्पष्ट मार्गदर्शन, AI दस्तावेज़ जाँच और पारदर्शी स्लॉट बुकिंग मिलती है। वकीलों को प्रोफ़ाइल बिल्डर, सत्र शुल्क, एनालिटिक्स और लाइव परामर्श कक्ष मिलता है।",
            )}
          </p>
          {user ? (
            <Link className="button dark" to={insidePath}>
              {t("Get inside", "अंदर प्रवेश करें")}
            </Link>
          ) : (
            <button
              type="button"
              className="button dark"
              onClick={() => openAuth("login")}
            >
              {t("Get inside", "अंदर प्रवेश करें")}
            </button>
          )}
        </div>
        <div className="steps">
          {[
            [
              Bot,
              "AI Legal Advisor & Tools",
              "AI कानूनी सलाहकार और टूल",
              "Ask questions in English or Hindi, scan contracts for risky clauses, and generate notice drafts.",
              "अंग्रेज़ी या हिंदी में सवाल पूछें, अनुबंधों के जोखिम जाँचें और नोटिस ड्राफ़्ट बनाएँ।",
            ],
            [
              Video,
              "Live Call Room, Chat & Vault",
              "लाइव कॉल कक्ष, चैट और दस्तावेज़",
              "Book Video, Phone, or In-Person slots with UPI/Card checkout, share pre-call files, and get post-call notes.",
              "वीडियो/फ़ोन स्लॉट बुक करें, कॉल से पहले दस्तावेज़ साझा करें और कॉल के बाद सारांश पाएँ।",
            ],
            [
              MessageSquare,
              "Advocate Studio & Admin Verification",
              "वकील स्टूडियो और सत्यापन",
              "Advocates manage case studies, certificates, and slots; admins verify Bar Council enrolments.",
              "वकील केस स्टडी, प्रमाणपत्र और स्लॉट जोड़ते हैं; प्रशासक बार पंजीकरण सत्यापित करते हैं।",
            ],
          ].map(([Icon, a, b, c, d]) => (
            <div className="step" key={a}>
              <Icon size={25} strokeWidth={1.4} />
              <div>
                <h3>{t(a, b)}</h3>
                <p>{t(c, d)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="aid-banner section">
        <div>
          <p className="eyebrow">
            {t("READY TO START?", "शुरू करने के लिए तैयार?")}
          </p>
          <h2>
            {user
              ? t("Your SUITS workspace is ready.", "आपका SUITS कार्यक्षेत्र तैयार है।")
              : t("Sign in to get inside SUITS.", "SUITS के अंदर जाने के लिए लॉग इन करें।")}
          </h2>
          <p>
            {t(
              "Access Issue Finder, Legal Guides, AI Legal Advisor, and the Verified Advocate Directory.",
              "इश्यू फ़ाइंडर, कानूनी मार्गदर्शिकाएँ, AI सलाहकार और सत्यापित वकील निर्देशिका खोलें।",
            )}
          </p>
        </div>
        {user ? (
          <Link className="button secondary" to={insidePath}>
            {t("Get inside", "अंदर प्रवेश करें")}
          </Link>
        ) : (
          <button
            type="button"
            className="button secondary"
            onClick={() => openAuth("login")}
          >
            {t("Get inside", "अंदर प्रवेश करें")}
          </button>
        )}
      </section>
    </>
  );
}
