import { createContext, useContext, useEffect, useState } from "react";
import { api, post } from "../services/api";
import { errorHindi } from "../locales/errors";
const Context = createContext(null);
export function AppProvider({ children }) {
  const [lang, setLanguage] = useState(() => {
    try {
      return localStorage.getItem("suits-language") === "hi" ? "hi" : "en";
    } catch {
      return "en";
    }
  });
  const [user, setUser] = useState(null),
    [ready, setReady] = useState(false),
    [authError, setAuthError] = useState("");
  const t = (en, hi) => (lang === "hi" ? hi : en);
  const text = (value) => value?.[lang] || value?.en || "";
  const errorText = (error) =>
    lang === "hi"
      ? errorHindi[error?.message || error] ||
        "अनुरोध पूरा नहीं हुआ। कृपया जानकारी जाँचें और फिर कोशिश करें।"
      : error?.message || error;
  const setLang = (value) => {
    setLanguage(value);
    try {
      localStorage.setItem("suits-language", value);
    } catch {
      /* Browser storage is optional. */
    }
  };
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const refreshSession = async () => {
    setAuthError("");
    try {
      setUser((await api("/me")).user);
    } catch (e) {
      setAuthError(e.message);
    } finally {
      setReady(true);
    }
  };
  useEffect(() => {
    refreshSession();
  }, []);
  const logout = async () => {
    await post("/logout", {});
    setUser(null);
  };
  return (
    <Context.Provider
      value={{
        lang,
        setLang,
        t,
        text,
        errorText,
        user,
        setUser,
        ready,
        authError,
        refreshSession,
        logout,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const useApp = () => useContext(Context);
