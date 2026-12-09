// ─── TrackScreen.jsx ─────────────────────────────────────────
// Daily tracking hub: all of today's events by category,
// quick add for every event type, edit/delete, voice & photo.
import { useMemo, useState } from "react";
import {
  Plus, Camera, Mic, Droplets, BedDouble, Dumbbell,
  Pill, Sun, Smartphone, HeartPulse, StickyNote,
} from "lucide-react";
import { useDayEvents, useProfile, todayKey } from "../hooks/useCircadianData";
import { eventStore } from "../services/events";
import { timeOfDay, minutesOfDay } from "../utils/circadianAnalytics";
import EventForm, { EVENT_META } from "../components/EventForm";
import Feedogram from "../components/Feedogram";

const QUICK_ACTIONS = [
  { type: "meal", label: "Log meal", icon: Plus },
  { type: "water", label: "Add water", icon: Droplets },
  { type: "sleep", label: "Sleep", icon: BedDouble },
  { type: "exercise", label: "Exercise", icon: Dumbbell },
  { type: "steps", label: "Steps", icon: Dumbbell },
  { type: "medication", label: "Medication", icon: Pill },
  { type: "supplement", label: "Supplement", icon: Pill },
  { type: "light", label: "Daylight", icon: Sun },
  { type: "screen", label: "Screen time", icon: Smartphone },
  { type: "mood", label: "Mood", icon: HeartPulse },
  { type: "energy", label: "Energy", icon: HeartPulse },
  { type: "vitals", label: "Measurement", icon: HeartPulse },
  { type: "note", label: "Note", icon: StickyNote },
];

const GROUPS = [
  { key: "sleep", title: "Sleep", types: ["sleep"] },
  { key: "meal", title: "Food & drink", types: ["meal", "water"] },
  { key: "exercise", title: "Activity", types: ["exercise", "steps"] },
  { key: "medication", title: "Medication & supplements", types: ["medication", "supplement"] },
  { key: "light", title: "Light exposure", types: ["light", "screen"] },
  { key: "wellbeing", title: "Mood, energy & vitals", types: ["mood", "energy", "vitals", "note"] },
];

// One-tap presets for a typical student day.
const STUDENT_TEMPLATES = [
  { label: "🎓 Lecture/class", type: "note", details: { text: "Lecture / class" } },
  { label: "📚 Study block", type: "note", details: { text: "Study session" } },
  { label: "😴 Nap", type: "sleep", details: { nap: true } },
  { label: "☕ Caffeine", type: "note", details: { text: "Caffeine" } },
  { label: "📝 Exam", type: "note", details: { text: "Exam" } },
];

function describe(e) {
  const d = e.details || {};
  switch (e.type) {
    case "sleep": {
      const dur = e.endTime ? Math.round((e.endTime - e.timestamp) / 60000) : d.durationMin;
      return `${timeOfDay(e.timestamp)} → ${e.endTime ? timeOfDay(e.endTime) : "…"}${dur ? ` · ${Math.round(dur / 60 * 10) / 10}h` : ""}${d.nap ? " · nap" : ""}`;
    }
    case "meal":
      return `${d.name || "Meal"} · ${timeOfDay(e.timestamp)}${d.calories ? ` · ${d.calories} kcal` : ""}`;
    case "water":
      return `${d.ml ?? 250} ml · ${timeOfDay(e.timestamp)}`;
    case "exercise":
      return `${d.name || "Exercise"} · ${timeOfDay(e.timestamp)}${d.durationMin ? ` · ${Math.round(d.durationMin)}m` : ""}`;
    case "steps":
      return `${(d.steps || 0).toLocaleString()} steps · ${timeOfDay(e.timestamp)}`;
    case "medication":
    case "supplement":
      return `${d.name || "Dose"}${d.dose ? ` ${d.dose}` : ""} · ${timeOfDay(e.timestamp)}${d.taken === false ? " · skipped" : ""}`;
    case "light":
      return `Natural light ${d.hours ?? "?"}h · ${timeOfDay(e.timestamp)}`;
    case "screen":
      return `Screen ${d.minutes ?? "?"}m · ${timeOfDay(e.timestamp)}`;
    case "mood":
      return `Mood ${d.score}/5 · ${timeOfDay(e.timestamp)}`;
    case "energy":
      return `Energy ${d.score}/5 · ${timeOfDay(e.timestamp)}`;
    case "vitals":
      return `${d.measurementType || "Measurement"}: ${d.value ?? "?"} ${d.unit || ""} · ${timeOfDay(e.timestamp)}`;
    default:
      return `${d.text || d.name || "Note"} · ${timeOfDay(e.timestamp)}`;
  }
}

function eventToInitial(e) {
  return {
    type: e.type,
    timestamp: e.timestamp,
    endTime: e.endTime,
    details: e.details,
    source: e.source,
  };
}

export default function TrackScreen({ uid, refreshToken = 0, onOpenVoice, onOpenPhoto }) {
  const dateKey = todayKey();
  const { events, loading, reload } = useDayEvents(uid, dateKey, refreshToken);
  const [profile] = useProfile(uid);
  const [formState, setFormState] = useState(null); // {mode:'add'|'edit', type, initial, editingId}

  const sorted = useMemo(
    () => [...events].sort((a, b) => a.timestamp - b.timestamp),
    [events],
  );

  async function handleSave(input) {
    if (formState?.editingId) {
      const { type, timestamp, endTime, details, source } = input;
      await eventStore.update(uid, formState.editingId, { type, timestamp, endTime, details, source });
    } else {
      await eventStore.add(uid, input);
    }
    reload();
  }

  async function handleDelete(id) {
    if (!window.confirm("Delete this entry?")) return;
    await eventStore.remove(uid, id);
    reload();
  }

  const waterToday = events.filter((e) => e.type === "water").reduce((a, e) => a + (e.details?.ml ?? 0), 0);
  const target = profile?.waterTargetMl ?? 2000;

  return (
    <div className="screen">
      <div style={{ padding: "24px 24px 0" }}>
        <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 24, color: "var(--primary-dark)" }}>Daily Tracking</div>
        <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
          {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        </div>
      </div>

      {/* Water progress */}
      <div style={{ padding: "14px 20px 0" }}>
        <div className="card" style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Droplets size={22} color="var(--accent)" />
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 600, marginBottom: 6 }}>
              <span>Water today</span>
              <span style={{ color: "var(--text-muted)" }}>{waterToday} / {target} ml</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${Math.min(100, (waterToday / target) * 100)}%` }} />
            </div>
          </div>
          <button className="btn-ghost" onClick={() => setFormState({ mode: "add", type: "water", initial: { type: "water", timestamp: Date.now(), details: { ml: 250 } } })}>+250</button>
        </div>
      </div>

      {/* Smart input shortcuts */}
      <div style={{ padding: "14px 20px 0" }} className="chip-row">
        <button className="pill" onClick={onOpenPhoto} style={{ borderColor: "var(--accent)", color: "var(--primary)" }}><Camera size={14} /> Meal photo</button>
        <button className="pill" onClick={onOpenVoice} style={{ borderColor: "var(--accent)", color: "var(--primary)" }}><Mic size={14} /> Voice</button>
      </div>

      {/* Student-day presets */}
      <div className="section-title">Student day</div>
      <div style={{ padding: "0 20px" }} className="chip-row">
        {STUDENT_TEMPLATES.map((t) => (
          <button
            key={t.label}
            className="pill"
            onClick={() => setFormState({ mode: "add", type: t.type, initial: { type: t.type, timestamp: Date.now(), details: { ...t.details } } })}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Quick actions */}
      <div className="section-title">Quick add</div>
      <div style={{ padding: "0 20px" }} className="chip-row">
        {QUICK_ACTIONS.map((q) => (
          <button
            key={q.type + q.label}
            className="pill"
            onClick={() => setFormState({ mode: "add", type: q.type, initial: { type: q.type, timestamp: Date.now() } })}
          >
            <q.icon size={14} /> {q.label}
          </button>
        ))}
      </div>

      {/* Feedogram for today */}
      <div className="section-title">24-hour view</div>
      <div className="card" style={{ margin: "0 20px" }}>
        <Feedogram events={events} dateKey={dateKey} />
      </div>

      {/* Event groups */}
      {GROUPS.map((g) => {
        const items = sorted.filter((e) => g.types.includes(e.type));
        if (!items.length) return null;
        return (
          <div key={g.key}>
            <div className="section-title">{g.title} <span style={{ textTransform: "none", letterSpacing: 0 }}>{items.length}</span></div>
            <div style={{ padding: "0 20px", display: "flex", flexDirection: "column", gap: 8 }}>
              {items.map((e) => (
                <div key={e.id} className="card" style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {describe(e)}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 2 }}>
                      {EVENT_META[e.type]?.icon} {e.source}
                      {e.confirmed === false && " · pending"}
                      {e.details?.notes ? ` · ${e.details.notes}` : ""}
                    </div>
                  </div>
                  <button className="btn-ghost" style={{ padding: "6px 10px", fontSize: 12 }} onClick={() => setFormState({ mode: "edit", type: e.type, initial: eventToInitial(e), editingId: e.id })}>Edit</button>
                  <button className="btn-ghost" style={{ padding: "6px 10px", fontSize: 12, color: "var(--red)" }} onClick={() => handleDelete(e.id)}>✕</button>
                </div>
              ))}
            </div>
          </div>
        );
      })}

      {loading && <div style={{ textAlign: "center", padding: 30 }}><div className="spinner" /></div>}
      {!loading && sorted.length === 0 && (
        <div className="empty-state">
          <div className="es-icon">📓</div>
          <div className="es-title">No entries yet today</div>
          <div className="es-sub">Tap a quick action above, or use voice/photo logging.</div>
        </div>
      )}

      {formState && (
        <EventForm
          uid={uid}
          initial={formState.initial}
          source={formState.initial?.source || "manual"}
          onSave={handleSave}
          onClose={() => setFormState(null)}
        />
      )}
    </div>
  );
}
