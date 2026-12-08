import { useEffect, useRef } from "react";
import { X, LoaderCircle, Scale } from "lucide-react";
import { useApp } from "../app/context";
export function Icon({ name: IconComponent = Scale, ...props }) {
  return (
    <IconComponent size={22} strokeWidth={1.5} aria-hidden="true" {...props} />
  );
}
export function Loading() {
  const { t } = useApp();
  return (
    <div className="state" role="status">
      <LoaderCircle className="spin" aria-hidden="true" />
      {t("Loading…", "लोड हो रहा है…")}
    </div>
  );
}
export function ErrorState({ error, retry }) {
  const { t, errorText } = useApp();
  return (
    <div className="error" role="alert">
      <p>{errorText(error)}</p>
      {retry && (
        <button className="button secondary" onClick={retry}>
          {t("Try again", "फिर कोशिश करें")}
        </button>
      )}
    </div>
  );
}
export function Disclaimer() {
  const { t } = useApp();
  return (
    <p className="disclaimer">
      {t(
        "General information, not legal advice. An enrolled advocate can advise on your circumstances.",
        "यह सामान्य जानकारी है, कानूनी सलाह नहीं। आपकी परिस्थिति पर पंजीकृत वकील सलाह दे सकते हैं।",
      )}
    </p>
  );
}
export function Modal({ title, children, onClose }) {
  const ref = useRef(null);
  const { t } = useApp();
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    dialog.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = before;
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="modal-inner">
        <button
          className="icon-button close"
          aria-label={t("Close", "बंद करें")}
          onClick={onClose}
        >
          <X />
        </button>
        <h2 id="dialog-title">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
