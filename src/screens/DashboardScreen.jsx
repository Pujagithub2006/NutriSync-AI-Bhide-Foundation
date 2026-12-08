// ─── DashboardScreen.jsx ─────────────────────────────────────
// Home: today's overview, quick actions, rhythm preview, insights.
import { useMemo, useState } from "react";
import {
  Plus, Camera, Mic, Droplets, BedDouble, Dumbbell,
  Pill, Sun, Smile, ChevronRight, Sparkles,
} from "lucide-react";
import { useDayEvents, useRangeEvents, useAnalytics, useProfile, todayKey } from "../hooks/useCircadianData";
import { dailySummary, timeOfDay, minutesOfDay } from "../utils/circadianAnalytics";
import Feedogram from "../components/Feedogram";
import EventForm from "../components/EventForm";
import { eventStore } from "../services/events";

function fmtMin(min) {
  if (min == null) return "–";
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (h === 0) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

function fmtClockMin(min) {
  if (min == null) return "–";
  const wrapped = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = Math.round(wrapped % 60);
  const ampm = h >= 12 ? "PM" : "AM";
  const hh = h % 12 || 12;
  return `${hh}:${String(m).padStart(2, "0")} ${ampm}`;
}

const QUICK = [
  { type: "meal", label: "Meal", icon: Plus },
  { type: "water", label: "Water", icon: Droplets },
  { type: "sleep", label: "Sleep", icon: BedDouble },
  { type: "exercise", label: "Exercise", icon: Dumbbell },
  { type: "medication", label: "Meds", icon: Pill },
  { type: "light", label: "Light", icon: Sun },
  { type: "mood", label: "Mood", icon: Smile },
];

export default function DashboardScreen({ uid, refreshToken = 0, user, onNavigate, onOpenVoice, onOpenPhoto }) {
  const dateKey = todayKey();
  const { events: dayEvents, reload: reloadDay } = useDayEvents(uid, dateKey, refreshToken);
  const { events: rangeEvents } = useRangeEvents(uid, { days: 30, refreshToken });
  const [profile] = useProfile(uid);
  const [formType, setFormType] = useState(null);
  const [formInitial, setFormInitial] = useState(null);

  const summary = useMemo(
    () => dailySummary(rangeEvents.length ? rangeEvents : dayEvents, dateKey, {
      waterTargetMl: profile?.waterTargetMl ?? 2000,
    }),
    [rangeEvents, dayEvents, dateKey, profile],
  );

  const analytics = useAnalytics(rangeEvents, profile);
  const topInsights = analytics.insights.slice(0, 3);

  async function handleSave(input) {
    await eventStore.add(uid, input);
    reloadDay();
  }

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  })();

  const tiles = [
    { label: "Sleep", value: fmtMin(summary.sleepMin), sub: summary.sleepSessions ? `${summary.sleepSessions} session${summary.sleepSessions > 1 ? "s" : ""}` : "not logged" },
    { label: "First meal", value: fmtClockMin(summary.firstMealMin), sub: summary.mealCount ? `${summary.mealCount} meals` : "none yet" },
    { label: "Eating window", value: fmtMin(summary.eatingWindowMin), sub: summary.lastMealMin != null ? `last ${fmtClockMin(summary.lastMealMin)}` : "" },
    { label: "Water", value: `${summary.waterMl} ml`, sub: `${summary.waterPct ?? 0}% of ${summary.waterTargetMl} ml` },
    { label: "Exercise", value: fmtMin(summary.exerciseMin), sub: summary.steps ? `${summary.steps.toLocaleString()} steps` : "" },
    { label: "Meds", value: summary.medicationsTotal ? `${summary.medicationsTaken}/${summary.medicationsTotal}` : "–", sub: summary.medicationsTotal ? "taken" : "none logged" },
  ];

  return (
    <div className="screen">
      <div style={{ padding: "24px 24px 0" }}>
        <div style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 600 }}>
          {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        </div>
        <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 26, color: "var(--primary-dark)", marginTop: 2 }}>
          {greeting}{user?.name ? `, ${user.name.split(" ")[0]}` : ""}
        </div>
      </div>

      {/* Quick actions */}
      <div style={{ padding: "16px 20px 0" }}>
        <div className="chip-row">
          <button className="pill" onClick={onOpenPhoto} style={{ borderColor: "var(--accent)", color: "var(--primary)" }}>
            <Camera size={14} /> Photo meal
          </button>
          <button className="pill" onClick={onOpenVoice} style={{ borderColor: "var(--accent)", color: "var(--primary)" }}>
            <Mic size={14} /> Voice log
          </button>
          {QUICK.map((q) => (
            <button key={q.type} className="pill" onClick={() => { setFormInitial({ type: q.type, timestamp: Date.now() }); setFormType(q.type); }}>
              <q.icon size={14} /> {q.label}
            </button>
          ))}
        </div>
      </div>

      {/* Today's tiles */}
      <div className="section-title">Today</div>
      <div style={{ padding: "0 20px" }} className="stat-grid">
        {tiles.map((t) => (
          <div key={t.label} className="stat-tile">
            <div className="stat-label">{t.label}</div>
            <div className="stat-value" style={{ fontSize: 18 }}>{t.value}</div>
            {t.sub && <div className="stat-sub">{t.sub}</div>}
          </div>
        ))}
      </div>

      {/* Feedogram preview */}
      <div className="section-title" style={{ cursor: "pointer" }} onClick={() => onNavigate("rhythm")}>
        Your 24-hour rhythm <span className="section-title-action">Open My Rhythm →</span>
      </div>
      <div className="card" style={{ margin: "0 20px" }}>
        <Feedogram events={dayEvents} dateKey={dateKey} onEventClick={() => onNavigate("rhythm")} />
      </div>

      {/* Insights */}
      <div className="section-title">
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}><Sparkles size={13} /> Observations</span>
        <span className="section-title-action" onClick={() => onNavigate("insights")}>All insights →</span>
      </div>
      <div style={{ padding: "0 20px", display: "flex", flexDirection: "column", gap: 10 }}>
        {topInsights.length === 0 && (
          <div className="card" style={{ color: "var(--text-muted)", fontSize: 13 }}>
            Log a few days of sleep, meals and activity — personalised observations will appear here.
          </div>
        )}
        {topInsights.map((ins, i) => (
          <div key={i} className="card" style={{ borderLeft: `3px solid ${ins.kind === "positive" ? "var(--green)" : "var(--accent)"}` }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", marginBottom: 4 }}>{ins.text}</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{ins.suggestion}</div>
          </div>
        ))}
      </div>

      {/* Assessment nudge */}
      {(!profile?.circadianAssessmentDone || !profile?.sleepAssessmentDone) && (
        <div style={{ padding: "16px 20px 0" }}>
          <div className="card" style={{ background: "linear-gradient(135deg, rgba(29,78,216,0.06), rgba(13,148,136,0.06))", borderColor: "rgba(37,99,235,0.25)" }}>
            <div style={{ fontFamily: "var(--font-head)", fontWeight: 700, fontSize: 14, color: "var(--primary-dark)", marginBottom: 4 }}>
              Complete your baseline assessments
            </div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 10 }}>
              A one-time circadian + sleep questionnaire personalises your rhythm insights.
            </div>
            <button className="btn-primary" style={{ padding: "10px 16px", fontSize: 13 }} onClick={() => onNavigate("assessments")}>
              Start assessments <ChevronRight size={14} style={{ display: "inline", verticalAlign: -2 }} />
            </button>
          </div>
        </div>
      )}

      {formType && (
        <EventForm
          uid={uid}
          initial={formInitial}
          source="manual"
          onSave={handleSave}
          onClose={() => setFormType(null)}
        />
      )}
    </div>
  );
}
