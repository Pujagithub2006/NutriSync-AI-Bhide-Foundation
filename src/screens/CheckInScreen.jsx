// ─── CheckInScreen.jsx ───────────────────────────────────────
// Conversational daily check-in. Deterministic, low-friction:
// asks only what's still missing today, quick replies + free text/voice.
import { useMemo, useRef, useState } from "react";
import { Send, Mic } from "lucide-react";
import { useDayEvents, todayKey } from "../hooks/useCircadianData";
import { eventStore } from "../services/events";
import { listenOnce, parseTranscript, isVoiceSupported } from "../services/voiceLog";

const FLOW = [
  {
    id: "sleep",
    ask: "How did you sleep last night?",
    quick: [
      { label: "😴 Bed ~11 PM, up ~7 AM", action: { type: "sleep", bedH: 23, wakeH: 7 } },
      { label: "😴 Bed ~12 AM, up ~7 AM", action: { type: "sleep", bedH: 0, wakeH: 7 } },
      { label: "😴 Poor sleep", action: { type: "mood", score: 2, tag: "sleep" } },
      { label: "Skip", action: null },
    ],
    missing: (dayEvents) => !dayEvents.some((e) => e.type === "sleep"),
  },
  {
    id: "firstMeal",
    ask: "Have you had your first meal today?",
    quick: [
      { label: "☀️ Yes — log it", action: { type: "meal", mealType: "Breakfast", name: "" } },
      { label: "⏳ Not yet", action: null },
      { label: "Skip", action: null },
    ],
    missing: (dayEvents) => !dayEvents.some((e) => e.type === "meal"),
  },
  {
    id: "water",
    ask: "Roughly how much water so far today?",
    quick: [
      { label: "🥛 ~250 ml", action: { type: "water", ml: 250 } },
      { label: "🥛 ~500 ml", action: { type: "water", ml: 500 } },
      { label: "🥛 ~1 L", action: { type: "water", ml: 1000 } },
      { label: "Skip", action: null },
    ],
    missing: () => true,
  },
  {
    id: "exercise",
    ask: "Did you move today? (walk, exercise, sport)",
    quick: [
      { label: "🚶 Walk ~30 min", action: { type: "exercise", name: "Walking", durationMin: 30 } },
      { label: "🏋️ Exercised", action: { type: "exercise", name: "Exercise", durationMin: 45 } },
      { label: "🪑 Mostly sitting", action: null },
      { label: "Skip", action: null },
    ],
    missing: (dayEvents) => !dayEvents.some((e) => e.type === "exercise" || e.type === "steps"),
  },
  {
    id: "light",
    ask: "Any daylight or evening screens to note?",
    quick: [
      { label: "☀️ Got morning sun", action: { type: "light", kind: "natural", hours: 0.5 } },
      { label: "📱 Lots of screens", action: { type: "screen", kind: "screen", minutes: 120 } },
      { label: "Skip", action: null },
    ],
    missing: () => true,
  },
  {
    id: "meds",
    ask: "Any medication or supplements today?",
    quick: [
      { label: "💊 Taken", action: { type: "medication", name: "Medication", taken: true } },
      { label: "💊 Skipped", action: { type: "medication", name: "Medication", taken: false } },
      { label: "None today", action: null },
      { label: "Skip", action: null },
    ],
    missing: (dayEvents) => !dayEvents.some((e) => e.type === "medication" || e.type === "supplement"),
  },
];

export default function CheckInScreen({ uid, refreshToken = 0 }) {
  const dateKey = todayKey();
  const { events, reload } = useDayEvents(uid, dateKey, refreshToken);
  const [answered, setAnswered] = useState(() => new Set());
  const [log, setLog] = useState([
    { role: "bot", text: "Hey! Quick check-in — I'll only ask what's still missing today. You can skip anything." },
  ]);
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const endRef = useRef(null);

  const pending = useMemo(
    () => FLOW.filter((f) => !answered.has(f.id) && f.missing(events)),
    [events, answered],
  );
  const current = pending[0] || null;
  const done = !current;

  function scrollDown() {
    setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 60);
  }

  async function logParsed(text, source = "voice") {
    const p = parseTranscript(text);
    if (p.kind === "event") {
      await eventStore.add(uid, { ...p.event, source, confirmed: true });
      reload();
      return `Logged: ${p.summary}.`;
    }
    return p.kind === "clarify" ? p.question : p.message;
  }

  async function applyAction(action, label) {
    setLog((l) => [...l, { role: "user", text: label }]);
    if (action) {
      let event;
      if (action.type === "sleep") {
        const now = new Date();
        const bed = new Date(now);
        bed.setDate(bed.getDate() - 1);
        bed.setHours(action.bedH ?? 23, 0, 0, 0);
        const wake = new Date(now);
        wake.setHours(action.wakeH ?? 7, 0, 0, 0);
        if (wake <= bed) wake.setDate(wake.getDate() + 1);
        event = { type: "sleep", timestamp: bed.getTime(), endTime: wake.getTime(), details: { nap: false } };
      } else {
        const details = { ...action };
        delete details.type;
        event = { type: action.type, timestamp: Date.now(), details };
      }
      await eventStore.add(uid, { ...event, source: "manual", confirmed: true });
      reload();
      setLog((l) => [...l, { role: "bot", text: "Got it — logged ✅" }]);
    } else {
      setLog((l) => [...l, { role: "bot", text: "No problem — skipped." }]);
    }
    if (current) setAnswered((s) => new Set(s).add(current.id));
    scrollDown();
  }

  async function sendText() {
    const text = input.trim();
    if (!text) return;
    setInput("");
    setLog((l) => [...l, { role: "user", text }]);
    const reply = await logParsed(text);
    setLog((l) => [...l, { role: "bot", text: reply }]);
    scrollDown();
  }

  async function startVoice() {
    if (!isVoiceSupported() || listening) return;
    setListening(true);
    try {
      const text = await listenOnce();
      setListening(false);
      setLog((l) => [...l, { role: "user", text: `🎤 ${text}` }]);
      const reply = await logParsed(text);
      setLog((l) => [...l, { role: "bot", text: reply }]);
      scrollDown();
    } catch (e) {
      setListening(false);
      setLog((l) => [...l, { role: "bot", text: e.message }]);
    }
  }

  return (
    <div className="screen" style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ padding: "24px 24px 8px" }}>
        <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 24, color: "var(--primary-dark)" }}>Check-in</div>
        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Conversational logging — quick replies or just speak/type.</div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "12px 20px", display: "flex", flexDirection: "column", gap: 10 }}>
        {log.map((m, i) => (
          <div key={i} style={{
            alignSelf: m.role === "user" ? "flex-end" : "flex-start",
            maxWidth: "84%",
            background: m.role === "user" ? "var(--primary)" : "var(--surface2)",
            color: m.role === "user" ? "#fff" : "var(--text)",
            borderRadius: m.role === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
            padding: "10px 14px",
            fontSize: 13,
            whiteSpace: "pre-line",
            lineHeight: 1.5,
          }}>
            {m.text}
          </div>
        ))}

        {current && (
          <div style={{ alignSelf: "flex-start", maxWidth: "84%" }} className="animate-up">
            <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "16px 16px 16px 4px", padding: "10px 14px", fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
              {current.ask}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {current.quick.map((q, i) => (
                <button key={i} className="pill" onClick={() => applyAction(q.action, q.label)}>{q.label}</button>
              ))}
            </div>
          </div>
        )}

        {done && (
          <div className="card" style={{ textAlign: "center", marginTop: 10 }}>
            <div style={{ fontSize: 30, marginBottom: 8 }}>✅</div>
            <div style={{ fontFamily: "var(--font-head)", fontWeight: 700, fontSize: 15 }}>Check-in complete</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>You can still log anything below, or visit Daily Tracking.</div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div style={{ padding: "10px 16px 20px", display: "flex", gap: 8, borderTop: "1px solid var(--border)", background: "var(--bg)" }}>
        {isVoiceSupported() && (
          <button className="btn-ghost" style={{ padding: "10px 14px", flexShrink: 0 }} onClick={startVoice} disabled={listening}>
            <Mic size={17} color={listening ? "var(--red)" : "var(--primary)"} />
          </button>
        )}
        <input
          className="input-field"
          placeholder={listening ? "Listening…" : "Type or tap mic — e.g. “drank 300 ml water”"}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && sendText()}
        />
        <button className="btn-primary" style={{ width: "auto", padding: "0 16px", flexShrink: 0 }} onClick={sendText}>
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}
