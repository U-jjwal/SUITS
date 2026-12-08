import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUp,
  Scale,
  CheckCircle2,
  FileText,
  ArrowRight,
  MapPin,
  Plus,
  RotateCcw,
  FileSearch,
  Copy,
  Check,
  History,
  BookOpen,
} from "lucide-react";
import { useApp } from "../app/context";
import { api, post } from "../services/api";
import { Disclaimer, ErrorState } from "../components/common";

const QUICK_PROMPTS = [
  {
    en: "Unpaid salary after termination",
    hi: "नौकरी से निकालने के बाद बकाया वेतन",
  },
  {
    en: "Bank account frozen due to cyber lien",
    hi: "साइबर सेल के कारण बैंक खाता फ्रीज़",
  },
  {
    en: "Builder delaying flat possession",
    hi: "बिल्डर द्वारा फ्लैट देने में देरी",
  },
  {
    en: "Health insurance claim rejected",
    hi: "हेल्थ इंश्योरेंस क्लेम अस्वीकार",
  },
];

export function LegalAid() {
  const { t, lang, user } = useApp();
  const [tool, setTool] = useState("advisor");
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [sessionId, setSessionId] = useState(null);
  const [savedSessions, setSavedSessions] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(true);

  const loadSavedSessions = () => {
    api("/advisor/sessions")
      .then((d) => setSavedSessions(d.sessions || []))
      .catch(() => {});
  };

  useEffect(() => {
    setMessages([]); setSessionId(null); setSavedSessions([]);
    if (!user) return;
    let cancelled = false;
    api("/advisor/sessions").then(async (d) => {
      if (cancelled) return;
      setSavedSessions(d.sessions || []);
      if (d.sessions?.length) {
        const { session } = await api(`/advisor/sessions/${d.sessions[0].id}`);
        if (!cancelled) { setSessionId(session.id); setMessages(session.messages || []); }
      }
    }).catch(() => {}).finally(() => { if (!cancelled) setBusy(false); });
    setBusy(true);
    return () => { cancelled = true; };
  }, [user?.id]);

  async function openSavedSession(id) {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const { session } = await api(`/advisor/sessions/${id}`);
      setSessionId(session.id);
      setMessages(session.messages || []);
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  }

  // Document checker state
  const [docText, setDocText] = useState("");
  const [analysis, setAnalysis] = useState(null);

  // Draft generator state
  const [draftType, setDraftType] = useState("salary");
  const [sender, setSender] = useState("");
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [details, setDetails] = useState("");
  const [draftResult, setDraftResult] = useState("");
  const [copied, setCopied] = useState(false);

  async function runDocAnalysis(e) {
    e.preventDefault();
    if (!docText.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const data = await post("/tools/analyze-document", { text: docText });
      setAnalysis(data.analysis);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function runDraft(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setCopied(false);
    try {
      const data = await post("/tools/draft", {
        type: draftType,
        sender,
        recipient,
        amount,
        details,
      });
      setDraftResult(data.draft);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function askAdvisor(promptText) {
    const q = (promptText ?? question).trim();
    if (!q || busy) return;
    setBusy(true);
    setError("");
    const history = messages.map((m) => ({
      role: m.role,
      text:
        m.role === "user" ? m.text : `${m.advice.title}: ${m.advice.summary}`,
    }));
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    if (!promptText) setQuestion("");
    try {
      const data = await post("/advisor", {
        question: q,
        lang,
        history,
        sessionId,
      });
      if (data.sessionId) setSessionId(data.sessionId);
      setMessages((prev) => [...prev, { role: "assistant", advice: data.advice }]);
      loadSavedSessions();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const promptBar = (
    <form
      className="gpt-pill-bar"
      onSubmit={(e) => {
        e.preventDefault();
        askAdvisor();
      }}
    >
      <button
        type="button"
        className="gpt-icon-btn"
        aria-label={t("Toggle examples", "उदाहरण दिखाएँ/छुपाएँ")}
        onClick={() => setShowSuggestions((v) => !v)}
      >
        <Plus size={18} />
      </button>
      <input
        type="text"
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        maxLength={1500}
        placeholder={t(
          "Ask SUITS Legal Advisor…",
          "SUITS कानूनी सलाहकार से पूछें…",
        )}
        required
      />
      <button
        type="submit"
        className="gpt-send-btn"
        disabled={busy || !question.trim()}
        aria-label={t("Send question", "प्रश्न भेजें")}
      >
        <ArrowUp size={18} />
      </button>
    </form>
  );

  return (
    <section className="page advisor-page">
      <div className="tool-switcher" role="tablist">
        <button
          type="button"
          className={tool === "advisor" ? "chip active" : "chip"}
          onClick={() => setTool("advisor")}
        >
          <Scale size={14} /> {t("AI Legal Advisor", "AI कानूनी सलाहकार")}
        </button>
        <button
          type="button"
          className={tool === "checker" ? "chip active" : "chip"}
          onClick={() => setTool("checker")}
        >
          <FileSearch size={14} /> {t("Contract & Notice Checker", "दस्तावेज़ जाँच")}
        </button>
        <button
          type="button"
          className={tool === "draft" ? "chip active" : "chip"}
          onClick={() => setTool("draft")}
        >
          <FileText size={14} /> {t("Legal Draft Generator", "नोटिस ड्राफ़्ट बनाएँ")}
        </button>
      </div>

      {tool === "checker" ? (
        <div className="gpt-chat-stage">
          <div className="builder-card">
            <h2>{t("Contract & Notice Checker", "अनुबंध और नोटिस जाँच")}</h2>
            <p className="muted-note">
              {t(
                "Paste text from an employment offer, rent agreement, or legal notice to spot common Indian law risks and missing clauses.",
                "आम जोखिम और छूटे हुए खंड जाँचने के लिए अनुबंध या नोटिस का पाठ पेस्ट करें।",
              )}
            </p>
            <form className="form" onSubmit={runDocAnalysis}>
              <textarea
                rows={7}
                value={docText}
                onChange={(e) => setDocText(e.target.value)}
                placeholder="Paste agreement or notice text here…"
                maxLength={15000}
                required
              />
              {error && <ErrorState error={error} />}
              <button className="button" disabled={busy}>
                <FileSearch size={16} />
                {busy ? "Analyzing…" : "Check Document Risks"}
              </button>
            </form>
            {analysis && (
              <div className="analysis-results">
                <div className="advice-header">
                  <strong>Overall Assessment: {analysis.riskLevel}</strong>
                  <span className="year-pill">{analysis.wordCount} words</span>
                </div>
                {analysis.findings.map((f, idx) => (
                  <div className="case-study-card" key={idx}>
                    <div className="case-study-top">
                      <strong>{f.clause}</strong>
                      <span className="practice-badge">{f.severity}</span>
                    </div>
                    <p>{f.note}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : tool === "draft" ? (
        <div className="gpt-chat-stage">
          <div className="builder-card">
            <h2>{t("Legal Notice & Demand Draft Generator", "कानूनी नोटिस ड्राफ़्ट")}</h2>
            <form className="form" onSubmit={runDraft}>
              <div className="builder-grid">
                <label>
                  Notice Type
                  <select
                    value={draftType}
                    onChange={(e) => setDraftType(e.target.value)}
                  >
                    <option value="salary">Unpaid Salary / FnF Demand</option>
                    <option value="rent">Rent Security Deposit Refund</option>
                    <option value="consumer">Consumer Refund / Grievance</option>
                    <option value="cheque">Cheque Bounce (Sec 138 NI Act)</option>
                  </select>
                </label>
                <label>
                  Amount Claimed (₹)
                  <input
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g. ₹85,000"
                    required
                  />
                </label>
                <label>
                  Your Name
                  <input
                    value={sender}
                    onChange={(e) => setSender(e.target.value)}
                    placeholder="Full name"
                    required
                  />
                </label>
                <label>
                  Recipient / Company / Landlord
                  <input
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    placeholder="Company or person name"
                    required
                  />
                </label>
              </div>
              <label>
                Key Facts & Dates
                <textarea
                  rows={3}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Mention dates, invoice/agreement reference, and prior follow-ups…"
                  required
                />
              </label>
              {error && <ErrorState error={error} />}
              <button className="button" disabled={busy}>
                <FileText size={16} /> Generate Draft Notice
              </button>
            </form>
            {draftResult && (
              <div className="draft-output">
                <div className="advice-header">
                  <strong>Generated Draft</strong>
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => {
                      navigator.clipboard?.writeText(draftResult);
                      setCopied(true);
                    }}
                  >
                    {copied ? <Check size={15} /> : <Copy size={15} />}
                    {copied ? "Copied" : "Copy Draft"}
                  </button>
                </div>
                <pre className="draft-pre">{draftResult}</pre>
              </div>
            )}
          </div>
        </div>
      ) : messages.length === 0 ? (
        <div className="gpt-empty-stage">
          <p className="eyebrow">
            {t("SUITS LEGAL ADVISOR", "SUITS कानूनी सलाहकार")}
          </p>
          <h1 className="gpt-hero-title">
            {t("Ready when you are.", "जब आप तैयार हों, पूछें।")}
          </h1>
          <p className="gpt-hero-sub">
            {t(
              "Describe your legal situation in plain language for Indian law guidance, documents to prepare, and verified advocates.",
              "अपनी कानूनी स्थिति सरल भाषा में लिखें और भारतीय कानून, ज़रूरी दस्तावेज़ व सत्यापित वकीलों की जानकारी पाएँ।",
            )}
          </p>
          {promptBar}
          {showSuggestions && (
            <div className="gpt-suggestions">
              {QUICK_PROMPTS.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="chip"
                  onClick={() => askAdvisor(item[lang])}
                  disabled={busy}
                >
                  {item[lang]}
                </button>
              ))}
            </div>
          )}
          {error && <ErrorState error={error} />}
          {savedSessions.length > 0 && (
            <div className="gpt-saved-sessions">
              <span className="muted-note">
                <History size={14} style={{ verticalAlign: "text-bottom" }} />{" "}
                {t("Continue a saved chat:", "पिछली बातचीत जारी रखें:")}
              </span>
              <div className="gpt-suggestions">
                {savedSessions.slice(0, 4).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="chip"
                    onClick={() => openSavedSession(s.id)}
                  >
                    {s.title}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="gpt-chat-stage">
          <div className="gpt-chat-topbar">
            <span>
              <Scale size={16} />{" "}
              {t("SUITS Legal Advisor", "SUITS कानूनी सलाहकार")}
            </span>
            <button
              type="button"
              className="text-link new-chat-btn"
              onClick={() => {
                setMessages([]);
                setSessionId(null);
                setError("");
              }}
            >
              <RotateCcw size={14} /> {t("New chat", "नई बातचीत")}
            </button>
          </div>

          <div className="advisor-thread">
            {messages.map((msg, idx) =>
              msg.role === "user" ? (
                <div className="advisor-msg user" key={idx}>
                  <div className="msg-bubble user-bubble">{msg.text}</div>
                </div>
              ) : (
                <div className="advisor-msg assistant" key={idx}>
                  <div className="advisor-avatar">
                    <Scale size={18} />
                  </div>
                  <div className="msg-bubble assistant-bubble">
                    <div className="advice-header">
                      <h3>{msg.advice.title}</h3>
                      {msg.advice.practiceArea && (
                        <span className="practice-badge">
                          {msg.advice.practiceArea}
                        </span>
                      )}
                    </div>
                    {msg.advice.source === "rag-fallback" && (
                      <p role="status">{t("Live AI is unavailable. This is general fallback guidance, not a personalized AI response. Please try again later.", "लाइव AI उपलब्ध नहीं है। यह सामान्य मार्गदर्शन है, व्यक्तिगत AI उत्तर नहीं। कृपया बाद में पुनः प्रयास करें।")}</p>
                    )}
                    <p>{msg.advice.summary}</p>

                    {msg.advice.steps?.length > 0 && (
                      <div className="advice-block">
                        <strong>
                          <CheckCircle2 size={15} />{" "}
                          {t("Recommended next steps", "अगले कदम")}
                        </strong>
                        <ul>
                          {msg.advice.steps.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {msg.advice.documents?.length > 0 && (
                      <div className="advice-block">
                        <strong>
                          <FileText size={15} />{" "}
                          {t("Documents to prepare", "तैयार रखने योग्य दस्तावेज़")}
                        </strong>
                        <ul>
                          {msg.advice.documents.map((d, i) => (
                            <li key={i}>{d}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {msg.advice.laws?.length > 0 && (
                      <div className="advice-laws">
                        <Scale size={15} />
                        <span>{msg.advice.laws.join(" · ")}</span>
                      </div>
                    )}

                    {msg.advice.groundedSources?.length > 0 && (
                      <div className="advice-laws">
                        <BookOpen size={15} />
                        <span>
                          <strong>{t("Grounded references:", "संदर्भ:")}</strong>{" "}
                          {msg.advice.groundedSources
                            .map((s) => `${s.title} (${s.citation})`)
                            .join(" · ")}
                        </span>
                      </div>
                    )}

                    {msg.advice.recommendedLawyers?.length > 0 && (
                      <div className="advice-lawyers">
                        <strong>
                          {t(
                            "Verified SUITS advocates for this matter",
                            "इस विषय के सत्यापित SUITS वकील",
                          )}
                        </strong>
                        <div className="advice-lawyer-grid">
                          {msg.advice.recommendedLawyers.map((l) => (
                            <Link
                              to={`/lawyers/${l.id}`}
                              className="advice-lawyer-mini"
                              key={l.id}
                            >
                              {l.avatarUrl && (
                                <img src={l.avatarUrl} alt={l.name} />
                              )}
                              <div>
                                <div className="mini-name">{l.name}</div>
                                <div className="mini-meta">
                                  <MapPin size={12} /> {l.city} · ₹
                                  {l.consultationFee || 999}
                                </div>
                              </div>
                              <ArrowRight size={16} />
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ),
            )}
          </div>

          {error && <ErrorState error={error} />}
          <div className="gpt-bottom-bar">{promptBar}</div>
        </div>
      )}

      <div className="advisor-disclaimer-wrap">
        <Disclaimer />
      </div>
    </section>
  );
}
export function About() {
  const { t } = useApp();
  return (
    <section className="page editorial">
      <p className="eyebrow">{t("WHY SUITS EXISTS", "SUITS क्यों है")}</p>
      <h1>{t("A better first step.", "एक बेहतर पहला कदम।")}</h1>
      <p className="lead">
        {t(
          "Everyone deserves to understand their situation before deciding what comes next.",
          "अगला कदम तय करने से पहले हर व्यक्ति को अपनी स्थिति समझने का अवसर मिलना चाहिए।",
        )}
      </p>
      <h2>{t("Information you can understand", "समझने योग्य जानकारी")}</h2>
      <p>
        {t(
          "SUITS brings together general information, preparation checklists and factual advocate discovery. Case-specific advice comes from enrolled advocates.",
          "SUITS सामान्य जानकारी, तैयारी की सूची और तथ्यात्मक वकील खोज को एक जगह लाता है। मामले पर विशेष सलाह पंजीकृत वकील देते हैं।",
        )}
      </p>
      <h2>
        {t("Your choice, without paid rankings", "आपकी पसंद, बिना पैसे वाली रैंकिंग")}
      </h2>
      <p>
        {t(
          "Profiles are ordered alphabetically. There are no ratings, bidding or paid placements. An enrolment check is not a guarantee of quality or an outcome.",
          "प्रोफ़ाइल वर्णानुक्रम में हैं। रेटिंग, बोली या पैसे देकर स्थान नहीं हैं। पंजीकरण की जाँच गुणवत्ता या परिणाम की गारंटी नहीं है।",
        )}
      </p>
      <h2>
        {t("Built with care, still being developed", "सावधानी से बन रहा है")}
      </h2>
      <p>
        {t(
          "This is an early working version. Guide drafts require advocate review before publication. Public launch remains subject to legal and privacy review.",
          "यह शुरुआती कार्यशील संस्करण है। प्रकाशन से पहले मसौदों की वकील द्वारा समीक्षा ज़रूरी है। सार्वजनिक लॉन्च से पहले कानूनी और गोपनीयता समीक्षा बाकी है।",
        )}
      </p>
      <Link className="button" to="/issue-finder">
        {t("Find your next step", "अपना अगला कदम खोजें")}
      </Link>
    </section>
  );
}
export function Privacy() {
  const { t } = useApp();
  return (
    <section className="page editorial">
      <p className="eyebrow">
        {t("PRIVACY & YOUR DATA", "गोपनीयता और आपका डेटा")}
      </p>
      <h1>{t("Share only what you need to.", "केवल ज़रूरी जानकारी साझा करें।")}</h1>
      <p className="lead">
        {t(
          "Your legal situation is personal. Here is how this working version handles information.",
          "आपकी कानूनी स्थिति निजी है। यह कार्यशील संस्करण जानकारी का उपयोग ऐसे करता है।",
        )}
      </p>
      {[
        [
          "Browsing and checklists",
          "ब्राउज़िंग और सूचियाँ",
          "Guest browsing needs no account. Language is saved on your device. Checklist progress is saved locally only if you choose to remember it, and can be cleared on the guide page.",
          "बिना खाते के जानकारी देख सकते हैं। भाषा डिवाइस पर सहेजी जाती है। सूची की प्रगति आपकी अनुमति से डिवाइस पर रहती है और मार्गदर्शिका से हटाई जा सकती है।",
        ],
        [
          "Accounts and requests",
          "खाते और अनुरोध",
          "Your name, email, password hash and role are stored to operate your account. Advocate accounts also store enrolment number, practice area and city. A request summary is stored and visible to you and the advocate you selected.",
          "खाते के संचालन के लिए नाम, ईमेल, पासवर्ड हैश और भूमिका सहेजे जाते हैं। वकील की पंजीकरण संख्या, कार्यक्षेत्र और शहर भी सहेजे जाते हैं। अनुरोध का सार आपको और चुने हुए वकील को दिखता है।",
        ],
        [
          "Sessions and access",
          "सत्र और पहुँच",
          "A session cookie keeps you signed in. Logging out clears it from this browser. Authorised operators can access stored data for support and administration. Do not send sensitive identity documents through request forms.",
          "सत्र कुकी आपको लॉग इन रखती है। लॉग आउट से यह ब्राउज़र से हटती है। अधिकृत संचालक सहायता और प्रबंधन के लिए डेटा देख सकते हैं। अनुरोध में संवेदनशील पहचान दस्तावेज़ न भेजें।",
        ],
        [
          "Local pilot limitations",
          "स्थानीय पायलट की सीमाएँ",
          "This version has no document uploads, payment collection, advertising analytics or automated legal advice. A public grievance contact, retention schedule and account deletion process must be established before accepting public users.",
          "इस संस्करण में दस्तावेज़ अपलोड, भुगतान, विज्ञापन विश्लेषण या स्वचालित कानूनी सलाह नहीं है। सार्वजनिक उपयोग से पहले शिकायत संपर्क, डेटा रखने की अवधि और खाता हटाने की प्रक्रिया तय करनी होगी।",
        ],
      ].map(([a, b, c, d]) => (
        <section key={a}>
          <h2>{t(a, b)}</h2>
          <p>{t(c, d)}</p>
        </section>
      ))}
    </section>
  );
}
