import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../app/context";
import { post } from "../services/api";
import { Modal, ErrorState } from "../components/common";
export default function Auth({ initial = "login", onClose }) {
  const { t, setUser } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState(initial),
    [role, setRole] = useState("client"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const register = mode === "register";
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const values = Object.fromEntries(new FormData(e.currentTarget));
      const data = await post(register ? "/register" : "/login", values);
      setUser(data.user);
      onClose();
      if (location.pathname === "/") {
        navigate(
          data.user.role === "admin"
            ? "/admin"
            : data.user.role === "lawyer"
              ? "/lawyer/profile"
              : "/lawyers",
        );
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={
        register
          ? t("Your next step starts here.", "आपका अगला कदम यहीं से।")
          : t("Welcome back.", "फिर से स्वागत है।")
      }
      onClose={onClose}
    >
      <p>
        {t(
          "Browsing is always open. Sign in to contact an advocate.",
          "बिना खाते के जानकारी देखें। वकील से संपर्क के लिए लॉग इन करें।",
        )}
      </p>
      <div className="tabs">
        <button
          className={!register ? "selected" : ""}
          onClick={() => {
            setMode("login");
            setError("");
          }}
        >
          {t("Log in", "लॉग इन")}
        </button>
        <button
          className={register ? "selected" : ""}
          onClick={() => {
            setMode("register");
            setError("");
          }}
        >
          {t("Create account", "खाता बनाएँ")}
        </button>
      </div>
      <form onSubmit={submit} className="form" key={mode}>
        {register && (
          <>
            <label>
              {t("I am", "मैं हूँ")}
              <select
                name="role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                <option value="client">
                  {t("Looking for legal help", "कानूनी मदद चाहिए")}
                </option>
                <option value="lawyer">
                  {t("An enrolled advocate", "पंजीकृत वकील")}
                </option>
              </select>
            </label>
            <label>
              {t("Full name", "पूरा नाम")}
              <input name="name" autoComplete="name" maxLength={100} required />
            </label>
          </>
        )}
        <label>
          {t("Email address", "ईमेल पता")}
          <input
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
          />
        </label>
        <label>
          {t("Password", "पासवर्ड")}
          <input
            name="password"
            type="password"
            autoComplete={register ? "new-password" : "current-password"}
            minLength={register ? 8 : undefined}
            maxLength={128}
            required
          />
        </label>
        {register && (
          <>
            <label>
              {t("Confirm password", "पासवर्ड दोहराएँ")}
              <input
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
              />
            </label>
            {role === "lawyer" && (
              <>
                <p className="notice">
                  {t(
                    "Your profile stays private until enrolment is checked by an administrator.",
                    "पंजीकरण की जाँच होने तक प्रोफ़ाइल सार्वजनिक नहीं होगी।",
                  )}
                </p>
                <label>
                  {t("Bar Council enrolment number", "बार काउंसिल पंजीकरण संख्या")}
                  <input name="barNumber" required maxLength={80} />
                </label>
                <label>
                  {t("Practice area", "कार्यक्षेत्र")}
                  <select name="practiceArea">
                    {[
                      ["Property Law", "संपत्ति कानून"],
                      ["Consumer Law", "उपभोक्ता कानून"],
                      ["Employment Law", "रोज़गार कानून"],
                      ["Family Law", "पारिवारिक कानून"],
                      ["Criminal Law", "आपराधिक कानून"],
                      ["Civil Law", "दीवानी कानून"],
                    ].map(([en, hi]) => (
                      <option key={en} value={en}>
                        {t(en, hi)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("City", "शहर")}
                  <input name="city" required maxLength={100} />
                </label>
              </>
            )}
            <p className="fine-print">
              {t(
                "Your details are used to operate your account and requests. Read Privacy & your data in the footer.",
                "आपका विवरण खाते और अनुरोधों के संचालन में उपयोग होता है। नीचे गोपनीयता और डेटा पढ़ें।",
              )}
            </p>
          </>
        )}
        {error && <ErrorState error={error} />}
        <button className="button" disabled={busy}>
          {busy
            ? t("Please wait…", "कृपया प्रतीक्षा करें…")
            : register
              ? t("Create account", "खाता बनाएँ")
              : t("Log in", "लॉग इन")}
        </button>
      </form>
    </Modal>
  );
}
