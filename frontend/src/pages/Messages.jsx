import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowUp,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  Video,
} from "lucide-react";
import { useApp } from "../app/context";
import { api, post } from "../services/api";
import { ErrorState, Loading } from "../components/common";

export default function Messages() {
  const { user, t } = useApp();
  const [params, setParams] = useSearchParams();
  const [conversations, setConversations] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);

  const activeId = Number(params.get("id") || conversations[0]?.id || 0);
  const activeConv = conversations.find((c) => c.id === activeId) || null;

  async function loadConversations() {
    try {
      const data = await api("/conversations");
      setConversations(data.conversations || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadThread(reqId) {
    if (!reqId) return;
    try {
      const data = await api(`/requests/${reqId}/messages`);
      setMessages(data.messages || []);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    if (activeId) loadThread(activeId);
  }, [activeId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim() || !activeId || busy) return;
    setBusy(true);
    setError("");
    try {
      const { message } = await post(`/requests/${activeId}/messages`, {
        text: text.trim(),
      });
      setMessages((prev) => [...prev, message]);
      setText("");
      loadConversations();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loading />;

  const filtered = conversations.filter((c) => {
    const name = (user.role === "client" ? c.lawyerName : c.clientName) || "";
    return (
      !search.trim() ||
      name.toLowerCase().includes(search.trim().toLowerCase()) ||
      String(c.practiceArea || "")
        .toLowerCase()
        .includes(search.trim().toLowerCase())
    );
  });

  return (
    <section className="page">
      <div className="page-heading builder-header">
        <div>
          <p className="eyebrow">{t("DIRECT MESSAGING", "सीधी बातचीत")}</p>
          <h1>{t("Messages", "संदेश")}</h1>
          <p>
            {t(
              "One-to-one encrypted-style consultation threads with your connected advocates.",
              "अपने जुड़े हुए वकीलों के साथ सीधी और सुरक्षित बातचीत करें।",
            )}
          </p>
        </div>
        <button
          type="button"
          className="button secondary pill-btn"
          onClick={() => {
            loadConversations();
            if (activeId) loadThread(activeId);
          }}
        >
          <RefreshCw size={15} /> {t("Refresh", "रीफ़्रेश करें")}
        </button>
      </div>

      {error && <ErrorState error={error} />}

      {conversations.length === 0 ? (
        <div className="empty">
          <MessageSquare size={36} />
          <h2>{t("No conversations yet.", "अभी कोई बातचीत नहीं।")}</h2>
          <p>
            {t(
              "Visit an advocate profile and click 'Chat with advocate' or book a slot to start messaging.",
              "बातचीत शुरू करने के लिए किसी वकील की प्रोफ़ाइल खोलें।",
            )}
          </p>
          <Link className="button" to="/lawyers">
            {t("Find a lawyer", "वकील खोजें")}
          </Link>
        </div>
      ) : (
        <div className="messages-shell pro-chat">
          <aside className="conv-list">
            <div className="conv-search">
              <Search size={15} />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("Search conversations…", "बातचीत खोजें…")}
              />
            </div>
            {filtered.map((c) => {
              const title =
                user.role === "client" ? c.lawyerName : c.clientName;
              const initials = (title || "U")
                .split(" ")
                .map((x) => x[0])
                .slice(0, 2)
                .join("");
              return (
                <button
                  type="button"
                  key={c.id}
                  className={
                    c.id === activeId ? "conv-item active" : "conv-item"
                  }
                  onClick={() => setParams({ id: String(c.id) })}
                >
                  {c.avatarUrl ? (
                    <img src={c.avatarUrl} alt={title} className="conv-avatar" />
                  ) : (
                    <div className="conv-avatar initials">{initials}</div>
                  )}
                  <div className="conv-info">
                    <div className="conv-top">
                      <strong>{title}</strong>
                      <span className={`status ${c.status.toLowerCase()}`}>
                        {c.status}
                      </span>
                    </div>
                    {c.practiceArea && (
                      <small className="conv-area">{c.practiceArea}</small>
                    )}
                    <p className="conv-preview">{c.lastMessage}</p>
                  </div>
                </button>
              );
            })}
          </aside>

          <div className="conv-thread-pane">
            {activeConv && (
              <>
                <div className="conv-thread-head">
                  <div className="conv-head-person">
                    {activeConv.avatarUrl ? (
                      <img
                        src={activeConv.avatarUrl}
                        alt={activeConv.lawyerName}
                        className="conv-avatar"
                      />
                    ) : (
                      <div className="conv-avatar initials">
                        {(
                          (user.role === "client"
                            ? activeConv.lawyerName
                            : activeConv.clientName) || "U"
                        )
                          .split(" ")
                          .map((x) => x[0])
                          .slice(0, 2)
                          .join("")}
                      </div>
                    )}
                    <div>
                      <div className="name-verified-row">
                        <strong>
                          {user.role === "client"
                            ? activeConv.lawyerName
                            : activeConv.clientName}
                        </strong>
                        <ShieldCheck size={15} className="verified-shield" />
                      </div>
                      <span className="muted-note">
                        {activeConv.practiceArea
                          ? `${activeConv.practiceArea} · `
                          : ""}
                        Consultation #{activeConv.id}
                      </span>
                    </div>
                  </div>
                  <div className="conv-head-actions">
                    {user.role === "client" && activeConv.lawyerId && (
                      <Link
                        className="button secondary pill-btn"
                        to={`/lawyers/${activeConv.lawyerId}`}
                      >
                        {t("View profile", "प्रोफ़ाइल देखें")}
                      </Link>
                    )}
                    <Link className="button pill-btn" to="/dashboard">
                      <Video size={15} /> {t("Call & Docs", "कॉल व दस्तावेज़")}
                    </Link>
                  </div>
                </div>

                <div className="conv-messages">
                  <div className="conv-topic-banner">
                    <strong>{t("Consultation Topic:", "विषय:")}</strong>{" "}
                    {activeConv.issue}
                  </div>
                  {messages.length === 0 ? (
                    <p className="muted-note" style={{ textAlign: "center" }}>
                      {t(
                        "No messages yet. Send your first message below.",
                        "अभी कोई संदेश नहीं। नीचे पहला संदेश भेजें।",
                      )}
                    </p>
                  ) : (
                    messages.map((m) => (
                      <div
                        key={m.id}
                        className={
                          m.senderId === user.id
                            ? "chat-line mine"
                            : "chat-line"
                        }
                      >
                        <strong>{m.senderName}</strong>
                        <p>{m.text}</p>
                        {m.createdAt && (
                          <small className="chat-time">
                            {new Date(m.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </small>
                        )}
                      </div>
                    ))
                  )}
                  <div ref={endRef} />
                </div>

                <form className="gpt-pill-bar chat-composer" onSubmit={send}>
                  <input
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={t(
                      "Write a message…",
                      "संदेश लिखें…",
                    )}
                    maxLength={2000}
                    required
                  />
                  <button
                    type="submit"
                    className="gpt-send-btn"
                    disabled={busy || !text.trim()}
                    aria-label={t("Send message", "संदेश भेजें")}
                  >
                    <ArrowUp size={18} />
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
