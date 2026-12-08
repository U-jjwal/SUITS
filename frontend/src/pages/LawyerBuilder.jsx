import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Award,
  Briefcase,
  Calendar,
  Eye,
  FileBadge2,
  IndianRupee,
  Plus,
  Save,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { useApp } from "../app/context";
import { api } from "../services/api";
import { ErrorState, Loading } from "../components/common";

const LAWYER_TYPES = [
  "Property Law",
  "Family Law",
  "Employment & Labour Law",
  "Criminal Defense",
  "Cyber & Financial Fraud",
  "Consumer Protection",
  "Corporate & Startup Law",
  "Civil Litigation",
  "Taxation & GST",
];

function resizeAvatar(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 160;
        canvas.height = 160;
        const ctx = canvas.getContext("2d");
        const size = Math.min(img.width, img.height);
        const sx = (img.width - size) / 2;
        const sy = (img.height - size) / 2;
        ctx.drawImage(img, sx, sy, size, size, 0, 0, 160, 160);
        resolve(canvas.toDataURL("image/jpeg", 0.65));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function LawyerBuilder({ openAuth }) {
  const { t, user, ready } = useApp();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");
  const [analytics, setAnalytics] = useState(null);
  const [firms, setFirms] = useState([]);
  const [studioTab, setStudioTab] = useState("basic");

  const [form, setForm] = useState({
    name: "",
    practiceArea: LAWYER_TYPES[0],
    firmId: "",
    city: "",
    barNumber: "",
    experienceYears: 1,
    consultationFee: 999,
    languagesText: "English, Hindi",
    avatarUrl: "",
    bio: "",
    caseStudies: [],
    achievements: [],
    certificates: [],
    sessions: [],
  });

  useEffect(() => {
    if (!user || user.role !== "lawyer") {
      setLoading(false);
      return;
    }
    Promise.all([api("/lawyer/profile"), api("/lawyer/analytics"), api("/firms")])
      .then(([{ profile }, { analytics: stats }, { firms: firmList }]) => {
        setAnalytics(stats);
        setFirms(firmList || []);
        setForm({
          name: profile.name || "",
          practiceArea: profile.practiceArea || LAWYER_TYPES[0],
          firmId: profile.firmId ? String(profile.firmId) : "",
          city: profile.city || "",
          barNumber: profile.barNumber || "",
          experienceYears: profile.experienceYears ?? 1,
          consultationFee: profile.consultationFee ?? 999,
          languagesText: Array.isArray(profile.languages)
            ? profile.languages.join(", ")
            : "English, Hindi",
          avatarUrl: profile.avatarUrl || "",
          bio: profile.bio || "",
          caseStudies: Array.isArray(profile.caseStudies)
            ? profile.caseStudies
            : [],
          achievements: Array.isArray(profile.achievements)
            ? profile.achievements
            : [],
          certificates: Array.isArray(profile.certificates)
            ? profile.certificates
            : [],
          sessions: Array.isArray(profile.sessions) ? profile.sessions : [],
        });
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [user]);

  if (!ready || loading) return <Loading />;

  if (!user) {
    return (
      <section className="page empty">
        <h1>{t("Advocate profile builder", "वकील प्रोफ़ाइल बिल्डर")}</h1>
        <p>
          {t(
            "Log in with an advocate account to build your profile, case studies, and consultation sessions.",
            "अपनी प्रोफ़ाइल, केस स्टडी और परामर्श सत्र बनाने के लिए वकील खाते से लॉग इन करें।",
          )}
        </p>
        <button className="button" onClick={openAuth}>
          {t("Log in", "लॉग इन")}
        </button>
      </section>
    );
  }

  if (user.role !== "lawyer") {
    return (
      <section className="page empty">
        <h1>{t("Advocate accounts only", "केवल वकील खातों के लिए")}</h1>
        <p>
          {t(
            "You are signed in as a client. Browse verified advocates in the directory.",
            "आप क्लाइंट के रूप में लॉग इन हैं। निर्देशिका में वकील खोजें।",
          )}
        </p>
        <Link className="button" to="/lawyers">
          {t("Find a lawyer", "वकील खोजें")}
        </Link>
      </section>
    );
  }

  async function handleAvatarUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeAvatar(file);
      setForm((prev) => ({ ...prev, avatarUrl: dataUrl }));
    } catch {
      setError("Could not process that image file.");
    }
  }

  async function saveProfile(e) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setSavedMsg("");
    try {
      const payload = {
        name: form.name,
        practiceArea: form.practiceArea,
        firmId: form.firmId ? Number(form.firmId) : null,
        city: form.city,
        barNumber: form.barNumber,
        experienceYears: Number(form.experienceYears),
        consultationFee: Number(form.consultationFee),
        languages: form.languagesText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        avatarUrl: form.avatarUrl,
        bio: form.bio,
        caseStudies: form.caseStudies,
        achievements: form.achievements,
        certificates: form.certificates,
        sessions: form.sessions,
      };
      await api("/lawyer/profile", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setSavedMsg(
        t(
          "Your advocate profile and sessions have been saved.",
          "आपकी वकील प्रोफ़ाइल और सत्र सहेजे गए हैं।",
        ),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="page">
      <div className="page-heading builder-header">
        <div>
          <p className="eyebrow">{t("ADVOCATE STUDIO", "वकील स्टूडियो")}</p>
          <h1>
            {t(
              "Build your profile & sessions.",
              "अपनी प्रोफ़ाइल और सत्र बनाएँ।",
            )}
          </h1>
          <p>
            {t(
              "Set your practice type, pricing, bio, case studies, achievements, certificates, and bookable call slots.",
              "अपना कार्यक्षेत्र, शुल्क, परिचय, केस स्टडी, उपलब्धियाँ, प्रमाणपत्र और कॉल स्लॉट सेट करें।",
            )}
          </p>
        </div>
        <div className="builder-header-actions">
          <span className="status pending">
            {user.status}
          </span>
          {user.status === "Verified" && (
            <Link className="button secondary" to={`/lawyers/${user.id}`}>
              {t("View public profile", "सार्वजनिक प्रोफ़ाइल देखें")}
            </Link>
          )}
        </div>
      </div>

      {error && <ErrorState error={error} />}
      {savedMsg && <div className="notice">{savedMsg}</div>}

      {analytics && (
        <div className="admin-stats-grid" style={{ marginTop: "16px" }}>
          <div className="stat-card">
            <Eye size={18} />
            <div>
              <strong>{analytics.profileViews}</strong>
              <span>Profile views</span>
            </div>
          </div>
          <div className="stat-card">
            <Calendar size={18} />
            <div>
              <strong>{analytics.acceptedBookings}/{analytics.totalBookings}</strong>
              <span>Accepted / Total bookings</span>
            </div>
          </div>
          <div className="stat-card">
            <IndianRupee size={18} />
            <div>
              <strong>₹{analytics.totalRevenue.toLocaleString("en-IN")}</strong>
              <span>Earnings</span>
            </div>
          </div>
          <div className="stat-card">
            <Star size={18} />
            <div>
              <strong>{analytics.rating ? `${analytics.rating} (${analytics.reviewsCount})` : "—"}</strong>
              <span>Client rating</span>
            </div>
          </div>
        </div>
      )}

      <div className="linkedin-profile-card builder-preview-card">
        <div className="profile-cover">
          <div className="profile-cover-pattern" aria-hidden="true">
            <span>{form.practiceArea}</span>
          </div>
        </div>
        <div className="profile-card-body">
          <div className="profile-avatar-row">
            {form.avatarUrl ? (
              <img
                src={form.avatarUrl}
                alt={form.name || "Advocate"}
                className="profile-avatar-overlap"
              />
            ) : (
              <div className="lawyer-initial profile-avatar-overlap">
                {(form.name || "AD")
                  .split(" ")
                  .map((x) => x[0])
                  .slice(0, 2)
                  .join("")}
              </div>
            )}
          </div>
          <div className="name-verified-row">
            <h2>{form.name || t("Your Name", "आपका नाम")}</h2>
            <span className="status pending">{user.status}</span>
          </div>
          <p className="profile-headline">
            {form.practiceArea}
            {form.experienceYears ? ` | ${form.experienceYears}+ yrs exp` : ""}
            {form.barNumber ? ` | Bar ID: ${form.barNumber}` : ""}
          </p>
          <p className="muted-note">
            {form.city || t("City", "शहर")} · ₹{form.consultationFee || 0} /{" "}
            {t("session", "सत्र")} · {form.sessions.length}{" "}
            {t("slot(s)", "स्लॉट")}
          </p>
        </div>
      </div>

      <form className="builder-form compact-builder" onSubmit={saveProfile}>
        <div className="studio-tabs-bar">
          <div className="quick-chips" style={{ marginBottom: 0 }}>
            {[
              ["basic", t("Profile & Pricing", "प्रोफ़ाइल व शुल्क")],
              ["sessions", `${t("Sessions", "सत्र")} (${form.sessions.length})`],
              ["cases", `${t("Case Studies", "केस स्टडी")} (${form.caseStudies.length})`],
              ["credentials", t("Achievements & Certificates", "उपलब्धियाँ व प्रमाणपत्र")],
            ].map(([key, label]) => (
              <button
                type="button"
                key={key}
                className={studioTab === key ? "chip active" : "chip"}
                onClick={() => setStudioTab(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <button disabled={saving} className="button pill-btn">
            <Save size={16} />
            {saving
              ? t("Saving…", "सहेजा जा रहा है…")
              : t("Save profile", "प्रोफ़ाइल सहेजें")}
          </button>
        </div>

        {studioTab === "basic" && (
        <div className="builder-card">
          <h2>{t("Basic information & pricing", "मूल जानकारी और शुल्क")}</h2>
          <div className="avatar-upload-row">
            {form.avatarUrl ? (
              <img
                src={form.avatarUrl}
                alt={form.name}
                className="profile-avatar-lg"
              />
            ) : (
              <div className="lawyer-initial profile-avatar-lg">
                {(form.name || "AD")
                  .split(" ")
                  .map((x) => x[0])
                  .slice(0, 2)
                  .join("")}
              </div>
            )}
            <div className="avatar-controls">
              <label className="button secondary upload-label">
                <Upload size={16} />
                {t("Upload profile picture", "प्रोफ़ाइल फ़ोटो अपलोड करें")}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  hidden
                />
              </label>
              <input
                type="url"
                value={
                  form.avatarUrl.startsWith("data:") ? "" : form.avatarUrl
                }
                onChange={(e) =>
                  setForm((p) => ({ ...p, avatarUrl: e.target.value }))
                }
                placeholder={t(
                  "Or paste an image URL (https://...)",
                  "या फ़ोटो URL पेस्ट करें",
                )}
              />
            </div>
          </div>

          <div className="builder-grid">
            <label>
              {t("Full name", "पूरा नाम")}
              <input
                value={form.name}
                onChange={(e) =>
                  setForm((p) => ({ ...p, name: e.target.value }))
                }
                required
              />
            </label>
            <label>
              {t("Type of lawyer / Practice area", "वकील का प्रकार / कार्यक्षेत्र")}
              <select
                value={form.practiceArea}
                onChange={(e) =>
                  setForm((p) => ({ ...p, practiceArea: e.target.value }))
                }
              >
                {[
                  ...new Set([
                    ...(form.practiceArea ? [form.practiceArea] : []),
                    ...LAWYER_TYPES,
                  ]),
                ].map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("City", "शहर")}
              <input
                value={form.city}
                onChange={(e) =>
                  setForm((p) => ({ ...p, city: e.target.value }))
                }
                required
              />
            </label>
            <label>
              {t("Bar Council enrolment", "बार काउंसिल पंजीकरण")}
              <input
                value={form.barNumber}
                onChange={(e) =>
                  setForm((p) => ({ ...p, barNumber: e.target.value }))
                }
                required
              />
            </label>
            <label>
              {t("Years of experience", "अनुभव (वर्ष)")}
              <input
                type="number"
                min={0}
                max={70}
                value={form.experienceYears}
                onChange={(e) =>
                  setForm((p) => ({ ...p, experienceYears: e.target.value }))
                }
              />
            </label>
            <label>
              {t("Consultation pricing (₹)", "परामर्श शुल्क (₹)")}
              <input
                type="number"
                min={0}
                max={100000}
                value={form.consultationFee}
                onChange={(e) =>
                  setForm((p) => ({ ...p, consultationFee: e.target.value }))
                }
              />
            </label>
            <label>
              {t("Law Firm / Chambers Affiliation", "लॉ फ़र्म संबद्धता")}
              <select
                value={form.firmId}
                onChange={(e) =>
                  setForm((p) => ({ ...p, firmId: e.target.value }))
                }
              >
                <option value="">{t("Independent Practice", "स्वतंत्र प्रैक्टिस")}</option>
                {firms.map((f) => (
                  <option key={f.id} value={String(f.id)}>
                    {f.name} ({f.city})
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            {t("Languages spoken (comma separated)", "भाषाएँ (कॉमा से अलग करें)")}
            <input
              value={form.languagesText}
              onChange={(e) =>
                setForm((p) => ({ ...p, languagesText: e.target.value }))
              }
            />
          </label>
          <label>
            {t("Professional bio", "परिचय (बायो)")}
            <textarea
              rows={4}
              maxLength={1200}
              value={form.bio}
              onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
              placeholder={t(
                "Describe your courts of practice, key experience, and how you help clients…",
                "अपना अनुभव और आप मुवक्किलों की कैसे मदद करते हैं, लिखें…",
              )}
            />
          </label>
        </div>
        )}

        {studioTab === "sessions" && (
        <div className="builder-card">
          <div className="builder-card-head">
            <h2>
              <Calendar size={20} />
              {t("Create sessions & call slots", "सत्र और कॉल स्लॉट बनाएँ")}
            </h2>
            <button
              type="button"
              className="button secondary"
              onClick={() =>
                setForm((p) => ({
                  ...p,
                  sessions: [
                    ...p.sessions,
                    {
                      id: `slot-${Date.now()}`,
                      day: "Mon - Fri",
                      time: "05:00 PM",
                      duration: "30 mins",
                      mode: "Video Call",
                      fee: Number(p.consultationFee || 999),
                    },
                  ],
                }))
              }
            >
              <Plus size={16} />
              {t("Add session", "सत्र जोड़ें")}
            </button>
          </div>
          {form.sessions.map((slot, idx) => (
            <div className="builder-row" key={slot.id || idx}>
              <input
                placeholder={t("Day (e.g. Mon, Wed)", "दिन")}
                value={slot.day}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    sessions: p.sessions.map((s, i) =>
                      i === idx ? { ...s, day: e.target.value } : s,
                    ),
                  }))
                }
              />
              <input
                placeholder={t("Time (e.g. 05:30 PM)", "समय")}
                value={slot.time}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    sessions: p.sessions.map((s, i) =>
                      i === idx ? { ...s, time: e.target.value } : s,
                    ),
                  }))
                }
              />
              <input
                placeholder={t("Duration", "अवधि")}
                value={slot.duration}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    sessions: p.sessions.map((s, i) =>
                      i === idx ? { ...s, duration: e.target.value } : s,
                    ),
                  }))
                }
              />
              <select
                value={slot.mode}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    sessions: p.sessions.map((s, i) =>
                      i === idx ? { ...s, mode: e.target.value } : s,
                    ),
                  }))
                }
              >
                <option value="Video Call">Video Call</option>
                <option value="Phone Call">Phone Call</option>
                <option value="In-Person">In-Person</option>
              </select>
              <input
                type="number"
                placeholder="₹ Fee"
                value={slot.fee}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    sessions: p.sessions.map((s, i) =>
                      i === idx ? { ...s, fee: Number(e.target.value) } : s,
                    ),
                  }))
                }
              />
              <button
                type="button"
                className="icon-button"
                aria-label="Remove session"
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    sessions: p.sessions.filter((_, i) => i !== idx),
                  }))
                }
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
        )}

        {studioTab === "cases" && (
        <div className="builder-card">
          <div className="builder-card-head">
            <h2>
              <Briefcase size={20} />
              {t("Case studies & cases", "केस स्टडी और मामले")}
            </h2>
            <button
              type="button"
              className="button secondary"
              onClick={() =>
                setForm((p) => ({
                  ...p,
                  caseStudies: [
                    ...p.caseStudies,
                    { title: "", year: "2025", summary: "", outcome: "" },
                  ],
                }))
              }
            >
              <Plus size={16} />
              {t("Add case study", "केस स्टडी जोड़ें")}
            </button>
          </div>
          <div className="case-studies-compact">
          {form.caseStudies.map((cs, idx) => (
            <div className="builder-subcard" key={idx}>
              <div className="builder-grid">
                <input
                  placeholder={t("Case title", "केस का शीर्षक")}
                  value={cs.title}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      caseStudies: p.caseStudies.map((item, i) =>
                        i === idx ? { ...item, title: e.target.value } : item,
                      ),
                    }))
                  }
                />
                <input
                  placeholder={t("Year", "वर्ष")}
                  value={cs.year}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      caseStudies: p.caseStudies.map((item, i) =>
                        i === idx ? { ...item, year: e.target.value } : item,
                      ),
                    }))
                  }
                />
              </div>
              <textarea
                rows={2}
                placeholder={t("Case summary", "केस का सारांश")}
                value={cs.summary}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    caseStudies: p.caseStudies.map((item, i) =>
                      i === idx ? { ...item, summary: e.target.value } : item,
                    ),
                  }))
                }
              />
              <div className="builder-row">
                <input
                  placeholder={t("Outcome", "परिणाम")}
                  value={cs.outcome}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      caseStudies: p.caseStudies.map((item, i) =>
                        i === idx ? { ...item, outcome: e.target.value } : item,
                      ),
                    }))
                  }
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Remove case study"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      caseStudies: p.caseStudies.filter((_, i) => i !== idx),
                    }))
                  }
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
          </div>
        </div>
        )}

        {studioTab === "credentials" && (
        <div className="profile-two-col">
          <div className="builder-card">
            <div className="builder-card-head">
              <h2>
                <Award size={20} />
                {t("Achievements", "उपलब्धियाँ")}
              </h2>
              <button
                type="button"
                className="button secondary"
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    achievements: [...p.achievements, ""],
                  }))
                }
              >
                <Plus size={16} />
                {t("Add", "जोड़ें")}
              </button>
            </div>
            {form.achievements.map((ach, idx) => (
              <div className="builder-row" key={idx}>
                <input
                  placeholder={t("Award or achievement", "उपलब्धि")}
                  value={ach}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      achievements: p.achievements.map((item, i) =>
                        i === idx ? e.target.value : item,
                      ),
                    }))
                  }
                />
                <button
                  type="button"
                  className="icon-button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      achievements: p.achievements.filter((_, i) => i !== idx),
                    }))
                  }
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>

          <div className="builder-card">
            <div className="builder-card-head">
              <h2>
                <FileBadge2 size={20} />
                {t("Certificates", "प्रमाणपत्र")}
              </h2>
              <button
                type="button"
                className="button secondary"
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    certificates: [
                      ...p.certificates,
                      { title: "", issuer: "", year: "" },
                    ],
                  }))
                }
              >
                <Plus size={16} />
                {t("Add", "जोड़ें")}
              </button>
            </div>
            {form.certificates.map((cert, idx) => (
              <div className="builder-row" key={idx}>
                <input
                  placeholder={t("Certificate / Degree", "प्रमाणपत्र")}
                  value={cert.title}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      certificates: p.certificates.map((item, i) =>
                        i === idx ? { ...item, title: e.target.value } : item,
                      ),
                    }))
                  }
                />
                <input
                  placeholder={t("Issuer", "संस्था")}
                  value={cert.issuer}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      certificates: p.certificates.map((item, i) =>
                        i === idx ? { ...item, issuer: e.target.value } : item,
                      ),
                    }))
                  }
                />
                <input
                  placeholder={t("Year", "वर्ष")}
                  value={cert.year}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      certificates: p.certificates.map((item, i) =>
                        i === idx ? { ...item, year: e.target.value } : item,
                      ),
                    }))
                  }
                />
                <button
                  type="button"
                  className="icon-button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      certificates: p.certificates.filter((_, i) => i !== idx),
                    }))
                  }
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>
        )}
      </form>
    </section>
  );
}
