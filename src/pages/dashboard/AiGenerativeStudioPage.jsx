import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { Icon } from "../../layouts/icons.jsx";
import { aiChatRequest, aiStatusRequest } from "../../services/appApi.js";
import { fmtDate } from "../../utils/format.js";
import "./AiGenerativeStudioPage.css";
import "./DashForms.css";

const MAX_CONTEXT = 7; // jumlah pesan terakhir yang dikirim sebagai konteks (harus ganjil: mulai & akhir "user")

const greetingByHour = () => {
  const h = new Date().getHours();
  if (h < 11) return "Good morning";
  if (h < 15) return "Good afternoon";
  if (h < 19) return "Good evening";
  return "Good night";
};

const SpeechRecognition = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

export default function AiGenerativeStudioPage() {
  const { user } = useAuth();
  const firstName = (user?.name || "Pengguna").split(" ")[0];

  const [status, setStatus] = useState(null); // dari server: enabled, configured, used, quota, outputs, models
  const [statusError, setStatusError] = useState("");
  const [messages, setMessages] = useState([]); // {role, content}
  const [prompt, setPrompt] = useState("");
  const [output, setOutput] = useState("bebas");
  const [model, setModel] = useState("cepat");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [copiedIdx, setCopiedIdx] = useState(-1);
  const [listening, setListening] = useState(false);
  const endRef = useRef(null);
  const recRef = useRef(null);

  const loadStatus = useCallback(() => {
    aiStatusRequest().then(setStatus).catch((err) => setStatusError(err.message));
  }, []);
  useEffect(loadStatus, [loadStatus]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  useEffect(() => () => recRef.current?.stop(), []);

  const blocked = !status ? "" : !status.enabled ? "Fitur AI sedang dinonaktifkan oleh admin." : !status.configured ? "Fitur AI belum siap dipakai: admin belum mengisi kunci API di server." : status.remaining <= 0 ? `Kuota AI bulan ini sudah habis. Kuota diperbarui ${fmtDate(status.resetsOn)}.` : "";

  const send = async () => {
    const text = prompt.trim();
    if (!text || sending || blocked) return;
    setError("");
    const next = [...messages, { role: "user", content: text }];
    setMessages(next);
    setPrompt("");
    setSending(true);
    try {
      const res = await aiChatRequest({ messages: next.slice(-MAX_CONTEXT), output, model });
      setMessages([...next, { role: "assistant", content: res.reply }]);
      setStatus((s) => (s ? { ...s, used: res.usage.used, quota: res.usage.quota, remaining: res.usage.remaining } : s));
    } catch (err) {
      // Gagal: pesan dikembalikan ke kotak supaya tidak perlu mengetik ulang.
      setMessages(messages);
      setPrompt(text);
      setError(err.message);
      loadStatus();
    } finally {
      setSending(false);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const newChat = () => {
    setMessages([]);
    setError("");
  };

  const copy = async (text, idx) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(-1), 1500);
    } catch {
      /* abaikan */
    }
  };

  const toggleMic = () => {
    if (!SpeechRecognition) return;
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = "id-ID";
    rec.interimResults = false;
    rec.onresult = (e) => {
      const said = Array.from(e.results).map((r) => r[0].transcript).join(" ");
      setPrompt((p) => (p ? `${p} ${said}` : said));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  const hasChat = messages.length > 0;

  return (
    <div className={`ags ${hasChat ? "ags--chat" : ""}`}>
      {!hasChat ? (
        <div className="ags__greeting">
          <p>
            {greetingByHour()}, {firstName}.
          </p>
          <p>How can I help move your business forward today?</p>
        </div>
      ) : (
        <div className="ags__thread" aria-live="polite">
          {messages.map((m, i) => (
            <div key={i} className={`ags-msg ags-msg--${m.role}`}>
              <div className="ags-msg__bubble">{m.content}</div>
              {m.role === "assistant" && (
                <button type="button" className="ags-msg__copy" onClick={() => copy(m.content, i)}>
                  {copiedIdx === i ? "Tersalin!" : "Salin"}
                </button>
              )}
            </div>
          ))}
          {sending && (
            <div className="ags-msg ags-msg--assistant">
              <div className="ags-msg__bubble ags-msg__bubble--typing">AI sedang menulis…</div>
            </div>
          )}
          <div ref={endRef} />
        </div>
      )}

      <div className="ags__wrap">
        {(blocked || statusError) && (
          <p className="dash-msg dash-msg--err" role="alert">
            {blocked || statusError}
          </p>
        )}
        {error && (
          <p className="dash-msg dash-msg--err" role="alert">
            {error}
          </p>
        )}

        <div className="ags__box">
          <textarea
            className="ags__input"
            placeholder={blocked ? "Fitur AI belum bisa dipakai saat ini" : "Ask me..."}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={onKeyDown}
            rows={2}
            maxLength={2000}
            disabled={Boolean(blocked) || sending}
            aria-label="Pertanyaan untuk AI"
          />
          <div className="ags__toolbar">
            <button type="button" className="ags__tool" onClick={newChat} disabled={!hasChat || sending} aria-label="Percakapan baru" title="Percakapan baru">
              <Icon name="plus" />
            </button>
            <label className="ags__dropdown">
              <span className="ags__dropdown-label">Output</span>
              <select value={output} onChange={(e) => setOutput(e.target.value)} disabled={sending} aria-label="Jenis output">
                {(status?.outputs || [{ value: "bebas", label: "Teks bebas" }]).map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </label>
            <label className="ags__dropdown">
              <span className="ags__dropdown-label">AI Model</span>
              <select value={model} onChange={(e) => setModel(e.target.value)} disabled={sending} aria-label="Model AI">
                {(status?.models || [{ value: "cepat", label: "Cepat" }]).map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </label>

            <div className="ags__right">
            {status && status.enabled && status.configured && (
              <span className="ags__quota" title={`Kuota diperbarui ${fmtDate(status.resetsOn)}`}>
                Sisa {status.remaining}/{status.quota}
              </span>
            )}

            {SpeechRecognition && (
              <button type="button" className={`ags__mic ${listening ? "ags__mic--on" : ""}`} onClick={toggleMic} aria-label={listening ? "Berhenti merekam" : "Rekam suara"} aria-pressed={listening}>
                <Icon name="mic" />
              </button>
            )}
            <button type="button" className="ags__send" onClick={send} disabled={!prompt.trim() || sending || Boolean(blocked)} aria-label="Kirim">
              <Icon name="arrowUp" />
            </button>
            </div>
          </div>
        </div>
        <p className="dash-hint ags__note">Jawaban AI bisa keliru. Periksa kembali sebelum dipakai, terutama untuk hal hukum, pajak, dan keuangan. Percakapan tidak disimpan.</p>
      </div>
    </div>
  );
}
