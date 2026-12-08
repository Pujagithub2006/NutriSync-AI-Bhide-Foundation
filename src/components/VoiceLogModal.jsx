// ─── VoiceLogModal.jsx ───────────────────────────────────────
// Voice logging: record → transcript → parsed preview → confirm.
import { useState } from "react";
import { Mic, MicOff, Check, X } from "lucide-react";
import { isVoiceSupported, listenOnce, parseTranscript } from "../services/voiceLog";
import EventForm from "./EventForm";

export default function VoiceLogModal({ uid, onClose, onSaved }) {
  const [phase, setPhase] = useState("idle"); // idle|listening|parsed|saving
  const [transcript, setTranscript] = useState("");
  const [parsed, setParsed] = useState(null);
  const [error, setError] = useState("");
  const [pendingEvent, setPendingEvent] = useState(null);
  const supported = isVoiceSupported();

  async function start() {
    setError("");
    setPhase("listening");
    try {
      const text = await listenOnce();
      setTranscript(text);
      const p = parseTranscript(text);
      setParsed(p);
      if (p.kind === "event") {
        setPendingEvent({
          type: p.event.type,
          timestamp: p.event.timestamp,
          endTime: p.event.endTime,
          details: p.event.details,
          source: "voice",
        });
      }
      setPhase("parsed");
    } catch (e) {
      setError(e.message);
      setPhase("idle");
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 17, color: "var(--primary-dark)" }}>Voice logging</div>
          <button className="btn-ghost" style={{ padding: "6px 10px" }} onClick={onClose}><X size={16} /></button>
        </div>

        {!supported && (
          <div className="card" style={{ background: "rgba(217,119,6,0.08)", borderColor: "rgba(217,119,6,0.3)", fontSize: 13, color: "var(--amber)" }}>
            Voice recognition isn't supported in this browser. Use Chrome or Edge, or type your log instead.
          </div>
        )}

        {phase === "idle" && supported && (
          <div style={{ textAlign: "center", padding: "20px 0" }}>
            <button
              onClick={start}
              style={{ width: 84, height: 84, borderRadius: "50%", border: "none", background: "var(--primary)", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 18px", boxShadow: "0 8px 24px rgba(29,78,216,0.3)" }}
            >
              <Mic size={34} />
            </button>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>Tap and speak</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.7, maxWidth: 340, margin: "0 auto" }}>
              “I had two chapatis, dal and rice at 1:30 pm” · “Drank 500 ml water” · “Walked 30 minutes” · “Took my medicine”
            </div>
            {error && <div style={{ marginTop: 14, fontSize: 12, color: "var(--red)" }}>{error}</div>}
          </div>
        )}

        {phase === "listening" && (
          <div style={{ textAlign: "center", padding: "30px 0" }}>
            <div style={{ width: 84, height: 84, borderRadius: "50%", background: "rgba(220,38,38,0.1)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 18px", animation: "pulseDot 1.2s infinite" }}>
              <MicOff size={34} color="var(--red)" />
            </div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>Listening…</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 6 }}>Speak naturally — you can correct anything after.</div>
          </div>
        )}

        {phase === "parsed" && parsed && (
          <div>
            <div className="card" style={{ background: "var(--surface2)", marginBottom: 12 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Heard</div>
              <div style={{ fontSize: 14, fontStyle: "italic", color: "var(--text)" }}>“{transcript}”</div>
            </div>

            {parsed.kind === "event" && (
              <div className="card" style={{ borderLeft: "3px solid var(--accent)", marginBottom: 12 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Parsed as</div>
                <div style={{ fontSize: 15, fontWeight: 700 }}>{parsed.summary}</div>
                {parsed.clarify && <div style={{ fontSize: 12, color: "var(--amber)", marginTop: 6 }}>{parsed.clarify}</div>}
              </div>
            )}
            {parsed.kind === "clarify" && (
              <div className="card" style={{ borderLeft: "3px solid var(--amber)", marginBottom: 12 }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{parsed.question}</div>
              </div>
            )}
            {parsed.kind === "unknown" && (
              <div className="card" style={{ borderLeft: "3px solid var(--red)", marginBottom: 12 }}>
                <div style={{ fontSize: 13, whiteSpace: "pre-line", color: "var(--text-muted)" }}>{parsed.message}</div>
              </div>
            )}

            <div style={{ display: "flex", gap: 10 }}>
              <button className="btn-outline" style={{ flex: 1 }} onClick={() => { setPhase("idle"); setParsed(null); setTranscript(""); }}>
                <Mic size={14} style={{ display: "inline", verticalAlign: -2 }} /> Try again
              </button>
              {parsed.kind === "event" && (
                <button className="btn-primary" style={{ flex: 1.4 }} onClick={() => setPhase("confirm")}>
                  <Check size={14} style={{ display: "inline", verticalAlign: -2 }} /> Review & save
                </button>
              )}
              {parsed.kind === "clarify" && (
                <button className="btn-primary" style={{ flex: 1.4 }} onClick={() => {
                  // Open manual form with what we know.
                  setPendingEvent({ type: "meal", timestamp: Date.now(), details: { name: parsed.partial || "" } });
                  setPhase("confirm");
                }}>
                  Enter manually
                </button>
              )}
            </div>
          </div>
        )}

        {phase === "confirm" && pendingEvent && (
          <div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 10 }}>
              Review and correct before saving — voice parsing is approximate.
            </div>
            <EventForm
              uid={uid}
              initial={pendingEvent}
              source="voice"
              onSave={async (input) => {
                await onSaved?.(input);
                onClose();
              }}
              onClose={() => setPhase("parsed")}
            />
          </div>
        )}
      </div>
    </div>
  );
}
