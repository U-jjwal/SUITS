import { useState } from "react";
import { Check, CreditCard, ShieldCheck } from "lucide-react";
import { useApp } from "../app/context";
import { useResource } from "../features/useResource";
import { post } from "../services/api";
import { ErrorState, Loading, Modal } from "../components/common";

export default function Subscriptions() {
  const { user, refreshSession, t } = useApp();
  const { data, loading, error, reload } = useResource("/subscriptions");
  const [audience, setAudience] = useState(
    user?.role === "lawyer" ? "lawyer" : "client",
  );
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [busy, setBusy] = useState(false);
  const [payError, setPayError] = useState("");
  const [activated, setActivated] = useState(false);

  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} retry={reload} />;

  const plans =
    audience === "lawyer" ? data.lawyerPlans || [] : data.clientPlans || [];
  const activeSub = user?.subscription || data.currentPlan;

  async function confirmSubscribe(e) {
    e.preventDefault();
    if (!selectedPlan || busy) return;
    setBusy(true);
    setPayError("");
    try {
      await post("/subscriptions/subscribe", {
        planId: selectedPlan.id,
        paymentMethod,
      });
      await refreshSession();
      reload();
      setActivated(true);
    } catch (err) {
      setPayError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="page">
      <div className="page-heading pricing-head">
        <p className="eyebrow">
          {t("SUITS MEMBERSHIPS & PLANS", "SUITS सदस्यता योजनाएँ")}
        </p>
        <h1>
          {t(
            "Simple plans for citizens & advocates.",
            "नागरिकों और वकीलों के लिए सरल योजनाएँ।",
          )}
        </h1>
        <p>
          {t(
            "Client plans start at ₹499/month with AI tools & free consultations. Advocate plans start at ₹2,000/month with zero commission & analytics.",
            "ग्राहक योजनाएँ ₹499/माह से और वकील योजनाएँ ₹2,000/माह से शुरू होती हैं।",
          )}
        </p>

        <div className="quick-chips pricing-toggle">
          <button
            type="button"
            className={audience === "client" ? "chip active" : "chip"}
            onClick={() => setAudience("client")}
          >
            {t("For Citizens / Clients (from ₹499)", "ग्राहकों के लिए (₹499 से)")}
          </button>
          <button
            type="button"
            className={audience === "lawyer" ? "chip active" : "chip"}
            onClick={() => setAudience("lawyer")}
          >
            {t("For Advocates / Lawyers (from ₹2,000)", "वकीलों के लिए (₹2,000 से)")}
          </button>
        </div>
      </div>

      {activeSub && (
        <div className="notice builder-banner" style={{ marginBottom: "24px" }}>
          <span>
            <ShieldCheck size={16} style={{ verticalAlign: "text-bottom" }} />{" "}
            <strong>Active Plan:</strong> {activeSub.planName} (₹{activeSub.price}
            /month · Paid via {activeSub.paymentMethod})
          </span>
        </div>
      )}

      <div className="plans-grid">
        {plans.map((plan) => {
          const isCurrent = activeSub?.planId === plan.id;
          return (
            <article
              key={plan.id}
              className={
                plan.badge === "Most Popular" || plan.badge === "Best Value"
                  ? "plan-card featured"
                  : "plan-card"
              }
            >
              <div className="plan-top">
                <span className="practice-badge">{plan.badge}</span>
                <h2>{plan.name}</h2>
                <div className="plan-price">
                  <strong>₹{plan.price.toLocaleString("en-IN")}</strong>
                  <span>/ {plan.period}</span>
                </div>
              </div>

              <ul className="plan-features">
                {plan.features.map((feat) => (
                  <li key={feat}>
                    <Check size={16} />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                className={
                  isCurrent
                    ? "button secondary pill-btn full-width"
                    : "button pill-btn full-width"
                }
                disabled={isCurrent}
                onClick={() => {
                  setSelectedPlan(plan);
                  setActivated(false);
                  setPayError("");
                }}
              >
                {isCurrent
                  ? t("Current Active Plan", "वर्तमान सक्रिय योजना")
                  : t(`Choose ${plan.name}`, `${plan.name} चुनें`)}
              </button>
            </article>
          );
        })}
      </div>

      {selectedPlan && (
        <Modal
          title={
            activated
              ? "Subscription Activated!"
              : `Subscribe to ${selectedPlan.name}`
          }
          onClose={() => setSelectedPlan(null)}
        >
          {activated ? (
            <div className="stack">
              <p>
                Your <strong>{selectedPlan.name}</strong> plan (₹
                {selectedPlan.price}/month) is now active on your account.
              </p>
              <button
                type="button"
                className="button"
                onClick={() => setSelectedPlan(null)}
              >
                Done
              </button>
            </div>
          ) : (
            <form className="form" onSubmit={confirmSubscribe}>
              <div className="booking-summary-box">
                <div>
                  <strong>{selectedPlan.name}</strong> ({selectedPlan.audience})
                </div>
                <div className="summary-price">₹{selectedPlan.price}/mo</div>
              </div>
              <div className="payment-box">
                <span className="payment-label">
                  <CreditCard size={16} /> Payment option
                </span>
                <div className="payment-options">
                  {["UPI", "Card", "NetBanking"].map((method) => (
                    <button
                      type="button"
                      key={method}
                      className={
                        paymentMethod === method
                          ? "payment-pill active"
                          : "payment-pill"
                      }
                      onClick={() => setPaymentMethod(method)}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>
              {payError && <ErrorState error={payError} />}
              <button className="button" disabled={busy}>
                {busy
                  ? "Activating…"
                  : `Pay ₹${selectedPlan.price} via ${paymentMethod} & Activate`}
              </button>
            </form>
          )}
        </Modal>
      )}
    </section>
  );
}
