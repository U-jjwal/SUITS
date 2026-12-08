import { useEffect, useRef, useState } from "react";
import {
  FileText,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  Receipt,
  Send,
  Star,
  Upload,
  Video,
  VideoOff,
} from "lucide-react";
import { useApp } from "../app/context";
import { api, post } from "../services/api";
import { ErrorState, Modal } from "../components/common";

export default function ConsultationWorkspace({ request, onClose, onRefresh }) {
  const { user, t } = useApp();
  const [tab, setTab] = useState("chat");
  const [messages, setMessages] = useState([]);
  const [msgText, setMsgText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Call room state
  const [inCall, setInCall] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [seconds, setSeconds] = useState(0);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  // Notes, reschedule, and review state
  const [summary, setSummary] = useState(request.notes?.summary || "");
  const [nextSteps, setNextSteps] = useState(request.notes?.nextSteps || "");
  const [day, setDay] = useState(request.slot?.day || "Mon, Wed, Fri");
  const [time, setTime] = useState(request.slot?.time || "11:00 AM");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  async function loadMessages() {
    try {
      const data = await api(`/requests/${request.id}/messages`);
      setMessages(data.messages || []);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    loadMessages();
  }, [request.id]);

  useEffect(() => {
    if (!inCall) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [inCall]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
      }
    };
  }, []);

  async function startCall() {
    setError("");
    setInCall(true);
    setSeconds(0);
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      }
    } catch {
      // Headless or permission denied: keep simulated audio/video session active.
    }
  }

  function endCall() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setInCall(false);
  }

  async function sendMessage(e) {
    e.preventDefault();
    if (!msgText.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const { message } = await post(`/requests/${request.id}/messages`, {
        text: msgText.trim(),
      });
      setMessages((prev) => [...prev, message]);
      setMsgText("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function uploadDoc(e) {
    const file = e.target.files?.[0];
    if (!file || busy) return;
    setBusy(true);
    setError("");
    try {
      const content = file.type.startsWith("text/")
        ? (await file.text()).slice(0, 8000)
        : "";
      await post(`/requests/${request.id}/documents`, {
        name: file.name,
        type: file.type || "application/octet-stream",
        size: file.size,
        content,
      });
      setNotice(`Attached "${file.name}" to this consultation.`);
      onRefresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveNotes(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api(`/requests/${request.id}/notes`, {
        method: "PUT",
        body: JSON.stringify({ summary, nextSteps }),
      });
      setNotice("Post-call summary saved and shared with the client.");
      onRefresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function reschedule(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api(`/requests/${request.id}/reschedule`, {
        method: "PATCH",
        body: JSON.stringify({ day, time }),
      });
      setNotice(`Slot updated to ${day} at ${time}.`);
      onRefresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function cancelBooking() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await post(`/requests/${request.id}/cancel`, {});
      onRefresh();
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitReview(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await post(`/lawyers/${request.lawyerId}/reviews`, {
        requestId: request.id,
        rating,
        comment,
      });
      setNotice("Thank you! Your verified review has been published.");
      setComment("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const counterparty =
    user.role === "client" ? request.lawyerName : request.clientName;
  const totalAmount = Number(request.amount || 0);
  const baseFee = Math.round(totalAmount / 1.18);
  const gstAmount = totalAmount - baseFee;
  const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secs = String(seconds % 60).padStart(2, "0");

  return (
    <Modal
      title={`${t("Consultation Workspace", "परामर्श कार्यक्षेत्र")} #${request.id} · ${counterparty}`}
      onClose={() => {
        endCall();
        onClose();
      }}
    >
      <div className="workspace-tabs">
        <button
          type="button"
          className={tab === "chat" ? "chip active" : "chip"}
          onClick={() => setTab("chat")}
        >
          <MessageSquare size={14} /> Chat & Docs
        </button>
        <button
          type="button"
          className={tab === "call" ? "chip active" : "chip"}
          onClick={() => setTab("call")}
        >
          <Video size={14} /> Call Room
        </button>
        <button
          type="button"
          className={tab === "notes" ? "chip active" : "chip"}
          onClick={() => setTab("notes")}
        >
          <FileText size={14} /> Notes & Manage
        </button>
        {totalAmount > 0 && (
          <button
            type="button"
            className={tab === "invoice" ? "chip active" : "chip"}
            onClick={() => setTab("invoice")}
          >
            <Receipt size={14} /> Invoice
          </button>
        )}
      </div>

      {error && <ErrorState error={error} />}
      {notice && <p className="notice">{notice}</p>}

      {tab === "chat" && (
        <div className="workspace-panel">
          <div className="chat-box">
            {messages.length === 0 ? (
              <p className="muted-note">No messages yet. Start the conversation below.</p>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={
                    m.senderId === user.id ? "chat-line mine" : "chat-line"
                  }
                >
                  <strong>{m.senderName}</strong>
                  <p>{m.text}</p>
                </div>
              ))
            )}
          </div>
          <form className="chat-form" onSubmit={sendMessage}>
            <input
              value={msgText}
              onChange={(e) => setMsgText(e.target.value)}
              placeholder="Write a message…"
              maxLength={2000}
              required
            />
            <button type="submit" className="button" disabled={busy}>
              <Send size={15} /> Send
            </button>
          </form>

          <div className="docs-vault">
            <div className="docs-head">
              <strong>Pre-Call Documents ({request.documents?.length || 0})</strong>
              <label className="button secondary upload-label">
                <Upload size={14} /> Attach File
                <input type="file" onChange={uploadDoc} hidden />
              </label>
            </div>
            {request.documents?.length > 0 && (
              <ul className="docs-list">
                {request.documents.map((doc, i) => (
                  <li key={i}>
                    <FileText size={14} />
                    <span>{doc.name}</span>
                    <small className="muted-note">by {doc.uploadedBy}</small>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === "call" && (
        <div className="workspace-panel call-room">
          <div className="call-stage">
            {inCall ? (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="call-video"
                />
                <div className="call-overlay">
                  <span>Room: {request.meetingRoomId || `SUITS-ROOM-${request.id}`}</span>
                  <strong>
                    {mins}:{secs}
                  </strong>
                </div>
              </>
            ) : (
              <div className="call-idle">
                <Video size={34} />
                <strong>
                  {request.status === "Accepted"
                    ? `Ready to join ${request.slot?.mode || "Video Call"}`
                    : "Waiting for advocate acceptance"}
                </strong>
                <p className="muted-note">
                  Room ID: {request.meetingRoomId || `SUITS-ROOM-${request.id}`}
                </p>
              </div>
            )}
          </div>
          <div className="call-controls">
            {inCall ? (
              <>
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => setMicOn((v) => !v)}
                >
                  {micOn ? <Mic size={16} /> : <MicOff size={16} />}
                  {micOn ? "Mute" : "Unmute"}
                </button>
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => setCamOn((v) => !v)}
                >
                  {camOn ? <Video size={16} /> : <VideoOff size={16} />}
                  {camOn ? "Camera Off" : "Camera On"}
                </button>
                <button type="button" className="button" onClick={endCall}>
                  <PhoneOff size={16} /> End Call
                </button>
              </>
            ) : (
              <button
                type="button"
                className="button"
                disabled={request.status !== "Accepted"}
                onClick={startCall}
              >
                <Video size={16} /> Join Call Room
              </button>
            )}
          </div>
        </div>
      )}

      {tab === "notes" && (
        <div className="workspace-panel stack">
          {user.role === "lawyer" ? (
            <form className="form" onSubmit={saveNotes}>
              <label>
                Post-Call Summary
                <textarea
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  required
                />
              </label>
              <label>
                Recommended Next Steps
                <textarea
                  rows={2}
                  value={nextSteps}
                  onChange={(e) => setNextSteps(e.target.value)}
                />
              </label>
              <button className="button" disabled={busy}>
                Save Notes for Client
              </button>
            </form>
          ) : (
            <div className="booking-summary-box">
              <div>
                <strong>Advocate Post-Call Summary</strong>
                <p>{request.notes?.summary || "No post-call notes recorded yet."}</p>
                {request.notes?.nextSteps && (
                  <p>
                    <strong>Next steps:</strong> {request.notes.nextSteps}
                  </p>
                )}
              </div>
            </div>
          )}

          {["Pending", "Accepted"].includes(request.status) && (
            <form className="form" onSubmit={reschedule}>
              <strong>Reschedule Consultation Slot</strong>
              <div className="builder-row">
                <input
                  value={day}
                  onChange={(e) => setDay(e.target.value)}
                  placeholder="Day"
                  required
                />
                <input
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  placeholder="Time"
                  required
                />
                <button className="button secondary" disabled={busy}>
                  Update Slot
                </button>
              </div>
            </form>
          )}

          {user.role === "client" && request.status === "Pending" && (
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              onClick={cancelBooking}
            >
              Cancel Pending Request
            </button>
          )}

          {user.role === "client" && request.status === "Accepted" && (
            <form className="form" onSubmit={submitReview}>
              <strong>
                <Star size={15} /> Rate Your Consultation
              </strong>
              <div className="builder-row">
                <select
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                >
                  <option value={5}>5 Stars — Excellent</option>
                  <option value={4}>4 Stars — Very Good</option>
                  <option value={3}>3 Stars — Helpful</option>
                  <option value={2}>2 Stars — Fair</option>
                  <option value={1}>1 Star — Poor</option>
                </select>
                <input
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share your feedback…"
                  maxLength={1000}
                />
                <button className="button" disabled={busy}>
                  Submit Review
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {tab === "invoice" && (
        <div className="workspace-panel invoice-card">
          <div className="invoice-head">
            <div>
              <strong>TAX INVOICE · SUITS-INV-{request.id}</strong>
              <p className="muted-note">SUITS Legal Discovery Platform</p>
            </div>
            <span className="payment-tag">{request.paymentStatus || "Paid"}</span>
          </div>
          <div className="invoice-rows">
            <div>
              <span>Advocate</span>
              <strong>{request.lawyerName || counterparty}</strong>
            </div>
            <div>
              <span>Payment Method</span>
              <strong>{request.paymentMethod || "UPI"}</strong>
            </div>
            <div>
              <span>Consultation Fee (Base)</span>
              <strong>₹{baseFee}</strong>
            </div>
            <div>
              <span>GST (18%)</span>
              <strong>₹{gstAmount}</strong>
            </div>
            <div className="invoice-total">
              <span>Total Paid</span>
              <strong>₹{totalAmount}</strong>
            </div>
          </div>
          <button
            type="button"
            className="button secondary"
            onClick={() => window.print()}
          >
            Print Receipt
          </button>
        </div>
      )}
    </Modal>
  );
}
