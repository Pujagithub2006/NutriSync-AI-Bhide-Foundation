// ─── RhythmScreen.jsx ────────────────────────────────────────
// My Rhythm: 24-hour feedogram with date navigation +
// circadian analytics over the selected period.
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  useRangeEvents, useDayEvents, useAnalytics, useProfile, useAssessments,
  todayKey, shiftDateKey,
} from "../hooks/useCircadianData";
import {
  dailySummary, timeOfDay,
} from "../utils/circadianAnalytics";
import Feedogram from "../components/Feedogram";

function fmtMin(min) {
  if (min == null) return "–";
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h}h ${m ? m + "m" : ""}` : `${m}m`;
}
function fmtClock(min) {
  if (min == null) return "–";
  const w = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(w / 60);
  const m = Math.round(w % 60);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}
function fmtHours(h) {
  return h == null ? "–" : `${h.toFixed(1)} h`;
}

function MetricCard({ title, children, note }) {
  return (
    <div className="card">
      <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>{title}</div>
      {children}
      {note && <div style={{ fontSize: 10.5, color: "var(--text-faint)", marginTop: 8, lineHeight: 1.5 }}>{note}</div>}
    </div>
  );
}

export default function RhythmScreen({ uid, refreshToken = 0 }) {
  const [dateKey, setDateKey] = useState(todayKey());
  const isToday = dateKey === todayKey();
  const { events: dayEvents } = useDayEvents(uid, dateKey, refreshToken);
  const { events: rangeEvents, loading } = useRangeEvents(uid, { days: 30, refreshToken });
  const [profile] = useProfile(uid);
  const assessments = useAssessments(uid, refreshToken);
  const analytics = useAnalytics(rangeEvents, profile);
  const summary = useMemo(
    () => dailySummary(dayEvents, dateKey, { waterTargetMl: profile?.waterTargetMl ?? 2000 }),
    [dayEvents, dateKey, profile],
  );

  const a = analytics;
  const metric = (r, fmt) => (r?.status === "ok" ? fmt(r.value ?? r) : "–");

  return (
    <div className="screen">
      <div style={{ padding: "24px 24px 0", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 24, color: "var(--primary-dark)" }}>My Rhythm</div>
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Your 24-hour pattern, day by day.</div>
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <button className="btn-ghost" style={{ padding: "6px 10px" }} onClick={() => setDateKey(shiftDateKey(dateKey, -1))}><ChevronLeft size={16} /></button>
          <button className="btn-ghost" style={{ padding: "6px 12px", fontSize: 12, minWidth: 110 }} onClick={() => setDateKey(todayKey())} disabled={isToday}>
            {new Date(`${dateKey}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </button>
          <button className="btn-ghost" style={{ padding: "6px 10px" }} onClick={() => setDateKey(shiftDateKey(dateKey, 1))} disabled={isToday}><ChevronRight size={16} /></button>
        </div>
      </div>

      {assessments.circadian?.chronotypeHint && (
        <div style={{ padding: "0 20px 10px" }}>
          <div className="badge badge-blue" style={{ fontSize: 11 }}>
            Assessed tendency: {assessments.circadian.chronotypeHint}
            {assessments.circadian.peakWindow ? ` · peak focus ~${assessments.circadian.peakWindow}` : ""}
          </div>
        </div>
      )}

      {/* Feedogram */}
      <div className="section-title">24-hour timeline</div>
      <div className="card" style={{ margin: "0 20px" }}>
        <Feedogram events={dayEvents} dateKey={dateKey} />
        {summary.hasData && (
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)", fontSize: 12, color: "var(--text-muted)" }}>
            Sleep {fmtMin(summary.sleepMin)} · Meals {summary.mealCount} ({fmtMin(summary.eatingWindowMin)} window) · Water {summary.waterMl}ml · Exercise {fmtMin(summary.exerciseMin)}
          </div>
        )}
      </div>

      {/* Analytics */}
      <div className="section-title">Patterns · last 30 days</div>
      {loading ? (
        <div style={{ textAlign: "center", padding: 30 }}><div className="spinner" /></div>
      ) : (
        <div style={{ padding: "0 20px", display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(240px,1fr))", gap: 12 }}>
          <MetricCard title="Sleep" note={a.sleep.formula}>
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">Avg duration</span><span className="v">{a.sleep.status === "ok" ? fmtMin(a.sleep.value?.avgDurationMin ?? a.sleep.avgDurationMin) : "–"}</span></div>
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">Bedtime</span><span className="v">{a.sleep.status === "ok" ? fmtClock(a.sleep.avgBedtimeMin) : "–"}</span></div>
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">Wake time</span><span className="v">{a.sleep.status === "ok" ? fmtClock(a.sleep.avgWakeMin) : "–"}</span></div>
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">Regularity (0–100)</span><span className="v">{a.sleep.status === "ok" && a.sleep.sleepRegularityIndex != null ? Math.round(a.sleep.sleepRegularityIndex) : "–"}</span></div>
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">Social jet lag</span><span className="v">{a.sleep.status === "ok" && a.sleep.socialJetLagMin != null ? `${Math.round(a.sleep.socialJetLagMin / 60 * 10) / 10} h` : "–"}</span></div>
            {a.sleep.status !== "ok" && <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 6 }}>{a.sleep.reason}</div>}
          </MetricCard>

          <MetricCard title="Eating window" note={a.eating.formula}>
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">First meal</span><span className="v">{a.eating.status === "ok" ? fmtClock(a.eating.avgFirstMealMin) : "–"}</span></div>
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">Last meal</span><span className="v">{a.eating.status === "ok" ? fmtClock(a.eating.avgLastMealMin) : "–"}</span></div>
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">Window</span><span className="v">{a.eating.status === "ok" ? fmtMin(a.eating.avgEatingWindowMin) : "–"}</span></div>
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">Meals / day</span><span className="v">{a.eating.status === "ok" ? a.eating.avgOccasions?.toFixed(1) : "–"}</span></div>
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">Last meal → sleep</span><span className="v">{a.eating.status === "ok" && a.eating.avgLastMealToSleepMin != null ? fmtMin(a.eating.avgLastMealToSleepMin) : "–"}</span></div>
            {a.eating.status !== "ok" && <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 6 }}>{a.eating.reason}</div>}
          </MetricCard>

          <MetricCard title="Activity" note={a.activity.formula}>
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">Avg steps / day</span><span className="v">{a.activity.status === "ok" && a.activity.avgDailySteps != null ? Math.round(a.activity.avgDailySteps).toLocaleString() : "–"}</span></div>
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">Exercise days</span><span className="v">{a.activity.status === "ok" ? a.activity.exerciseDays : "–"}</span></div>
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">Avg session</span><span className="v">{a.activity.status === "ok" ? fmtMin(a.activity.avgExerciseDurationMin) : "–"}</span></div>
            {a.activity.status !== "ok" && <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 6 }}>{a.activity.reason}</div>}
          </MetricCard>

          <MetricCard title="Light" note={a.light.formula}>
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">Natural light / day</span><span className="v">{a.light.status === "ok" ? fmtHours(a.light.avgNaturalLightHoursPerDay) : "–"}</span></div>
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">Morning light entries</span><span className="v">{a.light.status === "ok" ? a.light.morningLightEntries : "–"}</span></div>
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">Evening screen</span><span className="v">{a.light.status === "ok" ? `${a.light.eveningScreenMinutes} min` : "–"}</span></div>
            {a.light.status !== "ok" && <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 6 }}>{a.light.reason}</div>}
          </MetricCard>

          <MetricCard title="Hydration" note={a.hydration.formula}>
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">Avg / day</span><span className="v">{a.hydration.status === "ok" ? `${Math.round(a.hydration.avgDailyMl)} ml` : "–"}</span></div>
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">Target completion</span><span className="v">{a.hydration.status === "ok" && a.hydration.targetCompletionPct != null ? `${a.hydration.targetCompletionPct}%` : "–"}</span></div>
            {a.hydration.status !== "ok" && <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 6 }}>{a.hydration.reason}</div>}
          </MetricCard>

          <MetricCard title="Mood & energy" note="Self-rated 1–5 scales, averaged over logged entries.">
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">Mood</span><span className="v">{a.wellbeing.mood.status === "ok" ? `${a.wellbeing.mood.avgScore?.toFixed(1)} / 5` : "–"}</span></div>
            <div className="kv-row" style={{ padding: "5px 0" }}><span className="k">Energy</span><span className="v">{a.wellbeing.energy.status === "ok" ? `${a.wellbeing.energy.avgScore?.toFixed(1)} / 5` : "–"}</span></div>
          </MetricCard>
        </div>
      )}

      <div style={{ padding: "0 20px 30px", fontSize: 11, color: "var(--text-faint)", lineHeight: 1.6 }}>
        All metrics are deterministic calculations over your logged events. “–” means there isn't
        enough data yet — missing entries are never counted as zero. These are lifestyle observations,
        not medical measurements or diagnoses.
      </div>
    </div>
  );
}
