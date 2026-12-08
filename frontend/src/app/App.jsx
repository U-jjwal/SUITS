import { useEffect, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  Scale,
  Menu,
  X,
  Globe2,
  User,
  Settings,
  LogOut,
  Briefcase,
  LayoutDashboard,
  Shield,
  Info,
  Bell,
  MessageSquare,
  CreditCard,
  Building2,
} from "lucide-react";
import { useApp } from "./context";
import Home from "../pages/Home";
import IssueFinder from "../pages/IssueFinder";
import { Guides, Guide } from "../pages/Guides";
import Directory from "../pages/Directory";
import LawyerProfile from "../pages/LawyerProfile";
import LawyerBuilder from "../pages/LawyerBuilder";
import Dashboard from "../pages/Dashboard";
import AdminDashboard from "../pages/AdminDashboard";
import Messages from "../pages/Messages";
import Subscriptions from "../pages/Subscriptions";
import Firms from "../pages/Firms";
import FirmProfile from "../pages/FirmProfile";
import { LegalAid, About, Privacy } from "../pages/Information";
import Auth from "../features/Auth";
import { Loading, ErrorState, Modal } from "../components/common";
import { api } from "../services/api";

function RequireAuth({ openAuth, children }) {
  const { user, ready, t } = useApp();
  if (!ready) return <Loading />;
  if (!user) {
    return (
      <section className="page empty">
        <p className="eyebrow">{t("MEMBERS ACCESS", "सदस्य प्रवेश")}</p>
        <h1>{t("Sign in to get inside SUITS.", "SUITS के अंदर जाने के लिए लॉग इन करें।")}</h1>
        <p>
          {t(
            "Log in or create an account to explore the advocate directory, AI Legal Advisor, guides, and your consultation dashboard.",
            "वकील निर्देशिका, AI कानूनी सलाहकार, मार्गदर्शिकाएँ और डैशबोर्ड खोलने के लिए लॉग इन करें।",
          )}
        </p>
        <div className="actions">
          <button type="button" className="button" onClick={openAuth}>
            {t("Get inside", "अंदर प्रवेश करें")}
          </button>
          <Link className="button secondary" to="/">
            {t("About SUITS", "SUITS के बारे में")}
          </Link>
        </div>
      </section>
    );
  }
  return children;
}

export default function App() {
  const { t, lang, setLang, user, logout } = useApp();
  const [menu, setMenu] = useState(false),
    [drawerOpen, setDrawerOpen] = useState(false),
    [notifOpen, setNotifOpen] = useState(false),
    [notifications, setNotifications] = useState([]),
    [unreadCount, setUnreadCount] = useState(0),
    [scrolled, setScrolled] = useState(false),
    [auth, setAuth] = useState(null),
    [settingsOpen, setSettingsOpen] = useState(false),
    [pwMsg, setPwMsg] = useState(""),
    [pwError, setPwError] = useState(""),
    [error, setError] = useState("");
  const location = useLocation();
  const navigate = useNavigate();

  const loadNotifications = async () => {
    if (!user) return;
    try {
      const data = await api("/notifications");
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      /* Ignore background poll failures */
    }
  };

  useEffect(() => {
    if (user) loadNotifications();
    else {
      setNotifications([]);
      setUnreadCount(0);
    }
  }, [user, location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    setMenu(false);
    setDrawerOpen(false);
    setNotifOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  const links = [
    ["/issue-finder", t("Find your next step", "अगला कदम")],
    ["/lawyers", t("Find a lawyer", "वकील खोजें")],
    ["/firms", t("Firms", "लॉ फ़र्म")],
    ["/messages", t("Chat", "चैट")],
    ["/legal-aid", t("AI Legal Advisor", "AI सलाहकार")],
  ];
  return (
    <>
      <a className="skip" href="#main">
        {t("Skip to content", "मुख्य सामग्री पर जाएँ")}
      </a>
      <header className={scrolled && !user ? "site-header scrolled" : "site-header"}>
        <Link to="/" className="brand" aria-label="SUITS home">
          <span className="brand-mark">
            <Scale size={22} />
          </span>
          SUITS<span className="brand-dot">.</span>
        </Link>
        {user && (
          <nav
            className={menu ? "navigation open" : "navigation"}
            aria-label={t("Main navigation", "मुख्य नेविगेशन")}
          >
            {links.map(([url, label]) => (
              <NavLink key={url} to={url}>
                {label}
              </NavLink>
            ))}
          </nav>
        )}
        <div className="header-actions">
          {user ? (
            <>
              <div className="notif-wrap">
                <button
                  type="button"
                  className="notif-trigger"
                  aria-label={t("Notifications", "सूचनाएँ")}
                  aria-expanded={notifOpen}
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    if (!notifOpen) loadNotifications();
                  }}
                >
                  <Bell size={18} />
                  {unreadCount > 0 && (
                    <span className="notif-badge">{unreadCount}</span>
                  )}
                </button>
                {notifOpen && (
                  <div className="notif-panel">
                    <div className="notif-head">
                      <strong>{t("Notifications", "सूचनाएँ")}</strong>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          className="text-link"
                          onClick={async () => {
                            await api("/notifications/read", {
                              method: "POST",
                              body: "{}",
                            });
                            loadNotifications();
                          }}
                        >
                          {t("Mark all read", "सभी पढ़ा मानें")}
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <p className="muted-note" style={{ margin: 0 }}>
                        {t("No notifications yet.", "अभी कोई सूचना नहीं।")}
                      </p>
                    ) : (
                      <div className="notif-list">
                        {notifications.map((n) => (
                          <button
                            type="button"
                            key={n.id}
                            className={n.read ? "notif-item" : "notif-item unread"}
                            onClick={async () => {
                              await api("/notifications/read", {
                                method: "POST",
                                body: JSON.stringify({ id: n.id }),
                              });
                              setNotifOpen(false);
                              loadNotifications();
                              if (n.link) navigate(n.link);
                            }}
                          >
                            <strong>{n.title}</strong>
                            <span>{n.body}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
              <button
                type="button"
                className="drawer-trigger"
                aria-expanded={drawerOpen}
                aria-label={t("Open account and settings", "खाता और सेटिंग्स खोलें")}
                onClick={() => setDrawerOpen(true)}
              >
                <span className="drawer-avatar-mini" aria-hidden="true">
                  {user.name
                    .split(" ")
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")}
                </span>
                <span className="drawer-user-name">{user.name.split(" ")[0]}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="register-pill"
                onClick={() => setAuth("register")}
              >
                {t("Create account", "खाता बनाएँ")}
              </button>
              <button
                type="button"
                className="login-button"
                onClick={() => setAuth("login")}
              >
                {t("Log in", "लॉग इन")}
              </button>
            </>
          )}
          {user && (
            <button
              className="icon-button mobile-toggle"
              aria-expanded={menu}
              aria-label={t("Toggle menu", "मेनू खोलें या बंद करें")}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          )}
        </div>
      </header>

      {drawerOpen && (
        <div
          className="drawer-backdrop"
          onClick={() => setDrawerOpen(false)}
          role="presentation"
        >
          <aside
            className="side-drawer"
            aria-label={t("Account & Settings", "खाता और सेटिंग्स")}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drawer-top">
              <span className="brand">
                <span className="brand-mark">
                  <Scale size={18} />
                </span>
                SUITS<span className="brand-dot">.</span>
              </span>
              <button
                type="button"
                className="icon-button"
                aria-label={t("Close drawer", "बंद करें")}
                onClick={() => setDrawerOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            {user ? (
              <div className="drawer-profile-card">
                <div className="drawer-avatar-lg" aria-hidden="true">
                  {user.name
                    .split(" ")
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")}
                </div>
                <div className="drawer-profile-meta">
                  <strong>{user.name}</strong>
                  <span>{user.email}</span>
                  <span className="drawer-role-pill">
                    {user.role === "lawyer"
                      ? t("Advocate", "वकील")
                      : t("Client", "क्लाइंट")}{" "}
                    · {user.status}
                  </span>
                </div>
              </div>
            ) : (
              <div className="drawer-profile-card">
                <div className="drawer-profile-meta">
                  <strong>{t("Welcome to SUITS", "SUITS में स्वागत है")}</strong>
                  <span>
                    {t(
                      "Sign in to manage bookings, profile, and preferences.",
                      "बुकिंग, प्रोफ़ाइल और सेटिंग्स के लिए लॉग इन करें।",
                    )}
                  </span>
                </div>
              </div>
            )}

            <div className="drawer-section">
              <p className="drawer-section-title">{t("PROFILE", "प्रोफ़ाइल")}</p>
              {user ? (
                <>
                  <Link
                    to="/dashboard"
                    className="drawer-item"
                    onClick={() => setDrawerOpen(false)}
                  >
                    <LayoutDashboard size={17} />
                    <span>{t("My account & bookings", "मेरा खाता व बुकिंग")}</span>
                  </Link>
                  <Link
                    to="/firms"
                    className="drawer-item"
                    onClick={() => setDrawerOpen(false)}
                  >
                    <Building2 size={17} />
                    <span>{t("Law firms & chambers", "लॉ फ़र्म और चैंबर्स")}</span>
                  </Link>
                  <Link
                    to="/messages"
                    className="drawer-item"
                    onClick={() => setDrawerOpen(false)}
                  >
                    <MessageSquare size={17} />
                    <span>{t("Chat", "चैट")}</span>
                  </Link>
                  <Link
                    to="/pricing"
                    className="drawer-item"
                    onClick={() => setDrawerOpen(false)}
                  >
                    <CreditCard size={17} />
                    <span>
                      {t("Subscriptions", "सदस्यता योजनाएँ")}
                      {user.subscription ? ` (${user.subscription.planName})` : ""}
                    </span>
                  </Link>
                  <Link
                    to="/guides"
                    className="drawer-item"
                    onClick={() => setDrawerOpen(false)}
                  >
                    <Info size={17} />
                    <span>{t("Legal guides & checklists", "कानूनी मार्गदर्शिकाएँ")}</span>
                  </Link>
                  {user.role === "lawyer" && (
                    <Link
                      to="/lawyer/profile"
                      className="drawer-item"
                      onClick={() => setDrawerOpen(false)}
                    >
                      <Briefcase size={17} />
                      <span>
                        {t("Advocate profile & sessions", "वकील प्रोफ़ाइल व सत्र")}
                      </span>
                    </Link>
                  )}
                  {user.role === "admin" && (
                    <Link
                      to="/admin"
                      className="drawer-item"
                      onClick={() => setDrawerOpen(false)}
                    >
                      <Shield size={17} />
                      <span>{t("Admin Console", "प्रशासक कंसोल")}</span>
                    </Link>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  className="drawer-item"
                  onClick={() => {
                    setDrawerOpen(false);
                    setAuth("login");
                  }}
                >
                  <User size={17} />
                  <span>{t("Log in / Create account", "लॉग इन / खाता बनाएँ")}</span>
                </button>
              )}
            </div>

            <div className="drawer-section">
              <p className="drawer-section-title">
                <Settings size={13} /> {t("SETTINGS", "सेटिंग्स")}
              </p>
              <button
                type="button"
                className="drawer-item"
                aria-label={t("Switch to Hindi", "Switch to English")}
                onClick={() => setLang(lang === "en" ? "hi" : "en")}
              >
                <Globe2 size={17} />
                <span>
                  {t("Language:", "भाषा:")}{" "}
                  <strong>{lang === "en" ? "English → हिन्दी" : "हिन्दी → English"}</strong>
                </span>
              </button>
              {user && (
                <button
                  type="button"
                  className="drawer-item"
                  onClick={() => {
                    setDrawerOpen(false);
                    setPwMsg("");
                    setPwError("");
                    setSettingsOpen(true);
                  }}
                >
                  <Settings size={17} />
                  <span>{t("Account security & privacy", "खाता सुरक्षा और गोपनीयता")}</span>
                </button>
              )}
              <Link
                to="/privacy"
                className="drawer-item"
                onClick={() => setDrawerOpen(false)}
              >
                <Shield size={17} />
                <span>{t("Privacy & your data", "गोपनीयता और डेटा")}</span>
              </Link>
              <Link
                to="/about"
                className="drawer-item"
                onClick={() => setDrawerOpen(false)}
              >
                <Info size={17} />
                <span>{t("About SUITS", "SUITS के बारे में")}</span>
              </Link>
            </div>

            {user && (
              <div className="drawer-footer">
                <button
                  type="button"
                  className="drawer-logout-btn"
                  onClick={async () => {
                    try {
                      await logout();
                      setDrawerOpen(false);
                    } catch (e) {
                      setError(e.message);
                    }
                  }}
                >
                  <LogOut size={17} />
                  <span>{t("Log out", "लॉग आउट")}</span>
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
      {error && <ErrorState error={error} retry={() => setError("")} />}
      <main id="main">
        <Routes>
          <Route path="/" element={<Home openAuth={(m) => setAuth(m || "login")} />} />
          <Route
            path="/issue-finder"
            element={
              <RequireAuth openAuth={() => setAuth("login")}>
                <IssueFinder />
              </RequireAuth>
            }
          />
          <Route
            path="/lawyers"
            element={
              <RequireAuth openAuth={() => setAuth("login")}>
                <Directory openAuth={() => setAuth("login")} />
              </RequireAuth>
            }
          />
          <Route
            path="/lawyers/:id"
            element={
              <RequireAuth openAuth={() => setAuth("login")}>
                <LawyerProfile openAuth={() => setAuth("login")} />
              </RequireAuth>
            }
          />
          <Route
            path="/lawyer/profile"
            element={
              <RequireAuth openAuth={() => setAuth("login")}>
                <LawyerBuilder openAuth={() => setAuth("login")} />
              </RequireAuth>
            }
          />
          <Route
            path="/guides"
            element={
              <RequireAuth openAuth={() => setAuth("login")}>
                <Guides />
              </RequireAuth>
            }
          />
          <Route
            path="/guides/:id"
            element={
              <RequireAuth openAuth={() => setAuth("login")}>
                <Guide />
              </RequireAuth>
            }
          />
          <Route
            path="/dashboard"
            element={
              <RequireAuth openAuth={() => setAuth("login")}>
                <Dashboard openAuth={() => setAuth("login")} />
              </RequireAuth>
            }
          />
          <Route
            path="/admin"
            element={
              <RequireAuth openAuth={() => setAuth("login")}>
                <AdminDashboard openAuth={() => setAuth("login")} />
              </RequireAuth>
            }
          />
          <Route
            path="/legal-aid"
            element={
              <RequireAuth openAuth={() => setAuth("login")}>
                <LegalAid />
              </RequireAuth>
            }
          />
          <Route
            path="/messages"
            element={
              <RequireAuth openAuth={() => setAuth("login")}>
                <Messages />
              </RequireAuth>
            }
          />
          <Route
            path="/pricing"
            element={
              <RequireAuth openAuth={() => setAuth("login")}>
                <Subscriptions />
              </RequireAuth>
            }
          />
          <Route
            path="/firms"
            element={
              <RequireAuth openAuth={() => setAuth("login")}>
                <Firms />
              </RequireAuth>
            }
          />
          <Route
            path="/firms/:id"
            element={
              <RequireAuth openAuth={() => setAuth("login")}>
                <FirmProfile />
              </RequireAuth>
            }
          />
          <Route path="/about" element={<About />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route
            path="*"
            element={
              <section className="page">
                <h1>{t("Page not found", "पेज नहीं मिला")}</h1>
                <Link className="button" to="/">
                  {t("Back to home", "होम पर लौटें")}
                </Link>
              </section>
            }
          />
        </Routes>
      </main>
      <footer>
        <div className="footer-top">
          <div>
            <Link to="/" className="brand">
              <Scale />
              SUITS.
            </Link>
            <p>
              {t(
                "A clearer beginning. A more informed next step.",
                "एक स्पष्ट शुरुआत। सोच-समझकर अगला कदम।",
              )}
            </p>
          </div>
          <div className="footer-links">
            <Link to="/about">{t("About SUITS", "SUITS के बारे में")}</Link>
            <Link to="/privacy">
              {t("Privacy & your data", "गोपनीयता और डेटा")}
            </Link>
            <Link to="/legal-aid">
              {t("AI Legal Advisor", "AI कानूनी सलाहकार")}
            </Link>
          </div>
        </div>
        <div className="footer-bottom">
          <p>
            {t(
              "SUITS provides general information and lawyer discovery. It is not a law firm or an emergency service.",
              "SUITS सामान्य जानकारी और वकील खोजने की सुविधा देता है। यह लॉ फ़र्म या आपातकालीन सेवा नहीं है।",
            )}
          </p>
          <span>© {new Date().getFullYear()} SUITS</span>
        </div>
      </footer>
      {auth && <Auth initial={auth} onClose={() => setAuth(null)} />}
      {settingsOpen && user && (
        <Modal
          title={t("Account Security & DPDP Privacy", "खाता सुरक्षा और गोपनीयता")}
          onClose={() => setSettingsOpen(false)}
        >
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              setPwMsg("");
              setPwError("");
              const data = Object.fromEntries(new FormData(e.currentTarget));
              try {
                await api("/account/password", {
                  method: "POST",
                  body: JSON.stringify(data),
                });
                setPwMsg("Password updated successfully.");
                e.currentTarget.reset();
              } catch (err) {
                setPwError(err.message);
              }
            }}
          >
            <strong>{t("Change password", "पासवर्ड बदलें")}</strong>
            <label>
              Current password
              <input name="currentPassword" type="password" required />
            </label>
            <label>
              New password
              <input name="newPassword" type="password" minLength={4} required />
            </label>
            {pwError && <ErrorState error={pwError} />}
            {pwMsg && <p className="notice">{pwMsg}</p>}
            <button className="button">Update password</button>
          </form>
          <div className="dpdp-danger-box">
            <strong>{t("Delete account (DPDP Privacy)", "खाता हटाएँ")}</strong>
            <p className="muted-note">
              Permanently remove your SUITS account and sign out.
            </p>
            <button
              type="button"
              className="button secondary"
              onClick={async () => {
                try {
                  await api("/account", { method: "DELETE" });
                  setSettingsOpen(false);
                  window.location.href = "/";
                } catch (err) {
                  setPwError(err.message);
                }
              }}
            >
              Delete my account
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
