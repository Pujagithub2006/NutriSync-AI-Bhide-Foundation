// ─── DashboardScreen.jsx ─────────────────────────────────────
// Home: today's overview, quick actions, rhythm preview, insights.
import { useMemo, useState } from "react";
import {
  Plus, Camera, Mic, Droplets, BedDouble, Dumbbell,
  Pill, Sun, Smile, ChevronRight,
} from "lucide-react";
import { useDayEvents, useRangeEvents, useAnalytics, useProfile, useAssessments, todayKey } from "../hooks/useCircadianData";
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
  const assessments = useAssessments(uid, refreshToken);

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
      <div style={{
        margin: "16px 20px 0",
        padding: "22px 22px 20px",
        borderRadius: 20,
        background: "linear-gradient(120deg, var(--primary-dark) 0%, var(--primary) 55%, var(--accent2) 130%)",
        color: "#fff",
        position: "relative",
        overflow: "hidden",
      }}>
        <div style={{ position: "absolute", right: -30, top: -30, width: 140, height: 140, borderRadius: "50%", background: "rgba(255,255,255,0.08)" }} />
        <div style={{ position: "absolute", right: 30, bottom: -40, width: 110, height: 110, borderRadius: "50%", background: "rgba(255,255,255,0.06)" }} />
        <div style={{ fontSize: 12, opacity: 0.75, fontWeight: 600, position: "relative" }}>
          {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        </div>
        <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 26, marginTop: 3, position: "relative" }}>
          {greeting}{user?.name ? `, ${user.name.split(" ")[0]}` : ""}
        </div>
        <div style={{ fontSize: 12, opacity: 0.8, marginTop: 5, position: "relative" }}>
          {summary.hasData
            ? `${summary.sleepMin ? `${fmtMin(summary.sleepMin)} sleep` : "No sleep logged"} · ${summary.mealCount} meal${summary.mealCount === 1 ? "" : "s"} · ${summary.waterMl}ml water`
            : "Log your first event to start your rhythm."}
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

      {/* Personal profile from assessments */}
      {assessments.done && (
        <>
          <div className="section-title">
            Your profile
            <span className="section-title-action" onClick={() => onNavigate("assessments")}>Assessments →</span>
          </div>
          <div style={{ padding: "0 20px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
            {assessments.circadian?.chronotypeHint && (
              <div className="card" style={{ padding: "12px 14px" }}>
                <div className="stat-label">Circadian tendency</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--primary-dark)", marginTop: 3 }}>{assessments.circadian.chronotypeHint}</div>
                {assessments.circadian.peakWindow && <div className="stat-sub">Peak focus ~{assessments.circadian.peakWindow}</div>}
              </div>
            )}
            {assessments.sleep?.estimatedDurationMin != null && (
              <div className="card" style={{ padding: "12px 14px" }}>
                <div className="stat-label">Assessed sleep</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--primary-dark)", marginTop: 3 }}>{fmtMin(assessments.sleep.estimatedDurationMin)}</div>
                <div className="stat-sub">self-reported schedule</div>
              </div>
            )}
            {assessments.prakriti?.dominant && (
              <div className="card" style={{ padding: "12px 14px" }}>
                <div className="stat-label">Prakriti tendency</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--primary-dark)", marginTop: 3, textTransform: "capitalize" }}>{assessments.prakriti.dominant}</div>
                <div className="stat-sub">V {assessments.prakriti.normalized.vata} · P {assessments.prakriti.normalized.pitta} · K {assessments.prakriti.normalized.kapha}</div>
              </div>
            )}
            {(assessments.circadian?.flags?.length ?? 0) > 0 && (
              <div className="card" style={{ padding: "12px 14px", borderLeft: "3px solid var(--amber)" }}>
                <div className="stat-label">Lifestyle flags</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4, lineHeight: 1.5 }}>
                  {assessments.circadian.flags.slice(0, 2).join(" · ")}
                  {assessments.circadian.flags.length > 2 ? ` +${assessments.circadian.flags.length - 2} more` : ""}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Recommended rhythm for today */}
      <div className="section-title">Today's rhythm</div>
      <div style={{ padding: "0 20px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10 }}>
        <div className="card" style={{ padding: "12px 14px" }}>
          <div className="stat-label">Sleep window</div>
          <div style={{ fontSize: 15, fontWeight: 700, color: "var(--primary-dark)", marginTop: 3 }}>
            {(() => {
              const c = assessments.circadian;
              const s = assessments.sleep;
              const bed = c?.freeSleepMin ?? c?.workSleepMin;
              const wake = c?.freeWakeMin ?? c?.workWakeMin;
              if (bed != null && wake != null) return `${fmtClockMin(bed)} → ${fmtClockMin(wake)}`;
              if (s?.sleepMidpointMin != null) return `midpoint ${fmtClockMin(s.sleepMidpointMin)}`;
              return analytics.sleep.status === "ok" && analytics.sleep.avgBedtimeMin != null
                ? `${fmtClockMin(analytics.sleep.avgBedtimeMin)} → ${fmtClockMin(analytics.sleep.avgWakeMin)}`
                : "Log sleep to see yours";
            })()}
          </div>
          <div className="stat-sub">aim to keep it consistent</div>
        </div>
        <div className="card" style={{ padding: "12px 14px" }}>
          <div className="stat-label">Eating window</div>
          <div style={{ fontSize: 15, fontWeight: 700, color: "var(--primary-dark)", marginTop: 3 }}>
            {analytics.eating.status === "ok" && analytics.eating.avgEatingWindowMin != null
              ? `${fmtMin(analytics.eating.avgEatingWindowMin)} avg`
              : "~12 h target"}
          </div>
          <div className="stat-sub">finish dinner ≥3 h before bed</div>
        </div>
        <div className="card" style={{ padding: "12px 14px" }}>
          <div className="stat-label">Light & movement</div>
          <div style={{ fontSize: 15, fontWeight: 700, color: "var(--primary-dark)", marginTop: 3 }}>
            {analytics.light.status === "ok" && analytics.light.avgNaturalLightHoursPerDay != null
              ? `${analytics.light.avgNaturalLightHoursPerDay.toFixed(1)} h daylight`
              : "Get morning light"}
          </div>
          <div className="stat-sub">{analytics.activity.status === "ok" && analytics.activity.avgDailySteps != null ? `${Math.round(analytics.activity.avgDailySteps).toLocaleString()} avg steps` : "Move regularly through the day"}</div>
        </div>
      </div>

      {/* Feedogram preview */}
      <div className="section-title" style={{ cursor: "pointer" }} onClick={() => onNavigate("rhythm")}>
        Your 24-hour rhythm <span className="section-title-action">Open My Rhythm →</span>
      </div>
      <div className="card" style={{ margin: "0 20px" }}>
        <Feedogram events={dayEvents} dateKey={dateKey} onEventClick={() => onNavigate("rhythm")} />
      </div>

      {/* One insight teaser */}
      {topInsights.length > 0 && (
        <div style={{ padding: "14px 20px 0" }}>
          <div className="card" style={{ borderLeft: "3px solid var(--accent)", cursor: "pointer" }} onClick={() => onNavigate("insights")}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", flex: 1 }}>{topInsights[0].text}</div>
              <ChevronRight size={16} color="var(--text-faint)" />
            </div>
          </div>
        </div>
      )}

      {/* Assessment entry — nudge until all three are done, then view/retake */}
      {(() => {
        const allDone =
          profile?.circadianAssessmentDone &&
          profile?.sleepAssessmentDone &&
          profile?.prakritiAssessmentDone;
        return (
          <div style={{ padding: "16px 20px 0" }}>
            <div className="card" style={{ background: "linear-gradient(135deg, rgba(29,78,216,0.06), rgba(13,148,136,0.06))", borderColor: "rgba(37,99,235,0.25)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontFamily: "var(--font-head)", fontWeight: 700, fontSize: 14, color: "var(--primary-dark)", marginBottom: 4 }}>
                    {allDone ? "Assessments complete" : "Complete your baseline assessments"}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {allDone
                      ? "View your results or retake any assessment anytime."
                      : "A one-time circadian + sleep + prakriti questionnaire personalises your rhythm insights."}
                  </div>
                </div>
                <button
                  className={allDone ? "btn-outline" : "btn-primary"}
                  style={{ padding: "10px 16px", fontSize: 13, width: "auto", flexShrink: 0 }}
                  onClick={() => onNavigate("assessments")}
                >
                  {allDone ? "View / retake" : "Start assessments"} <ChevronRight size={14} style={{ display: "inline", verticalAlign: -2 }} />
                </button>
              </div>
            </div>
          </div>
        );
      })()}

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
