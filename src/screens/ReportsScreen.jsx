// ─── ReportsScreen.jsx ───────────────────────────────────────
// Daily / weekly / monthly reports with CSV + print export.
import { useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import { useRangeEvents, useAnalytics, useProfile, todayKey, shiftDateKey } from "../hooks/useCircadianData";
import {
  dailySummary, sleepSessions, sleepAnalytics, eatingAnalytics,
  activityAnalytics, hydrationAnalytics, lightAnalytics,
  minutesOfDay, mean,
} from "../utils/circadianAnalytics";
import { assessmentStore } from "../services/events";
import { useEffect } from "react";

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
function fmtDate(dateKey) {
  return new Date(`${dateKey}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

function csvEscape(v) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadCsv(filename, rows) {
  const csv = rows.map((r) => r.map(csvEscape).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsScreen({ uid, refreshToken = 0 }) {
  const [period, setPeriod] = useState("weekly"); // daily | weekly | monthly
  const [offset, setOffset] = useState(0); // 0 = current, -1 = previous
  const [profile] = useProfile(uid);
  const [circadianResult, setCircadianResult] = useState(null);

  const days = period === "daily" ? 1 : period === "weekly" ? 7 : 30;
  const endKey = shiftDateKey(todayKey(), offset * days);
  const { events, loading } = useRangeEvents(uid, { days, endDateKey: endKey, refreshToken });
  const analytics = useAnalytics(events, profile);

  useEffect(() => {
    assessmentStore.load(uid, "circadian").then((a) => setCircadianResult(a?.result || null));
  }, [uid]);

  const report = useMemo(() => buildReport(period, offset, events, analytics, profile, circadianResult), [period, offset, events, analytics, profile, circadianResult]);

  function exportCsv() {
    const rows = [["date", "sleep_min", "first_meal_min", "last_meal_min", "eating_window_min", "meal_count", "calories", "water_ml", "exercise_min", "steps", "meds_taken", "meds_total"]];
    for (const d of report.dailyRows) {
      rows.push([d.dateKey, d.sleepMin ?? "", d.firstMealMin ?? "", d.lastMealMin ?? "", d.eatingWindowMin ?? "", d.mealCount, d.totalCalories, d.waterMl, d.exerciseMin, d.steps ?? "", d.medicationsTaken, d.medicationsTotal]);
    }
    downloadCsv(`circadian-report-${period}-${endKey}.csv`, rows);
  }

  function printReport() {
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<html><head><title>Report</title><style>
      body{font-family:Inter,Arial,sans-serif;max-width:720px;margin:32px auto;color:#17233b;padding:0 20px}
      h1{color:#1d4ed8} h2{font-size:15px;margin-top:24px;color:#1d4ed8}
      table{width:100%;border-collapse:collapse;font-size:12px;margin-top:8px}
      td,th{border:1px solid #e2e8f0;padding:6px 8px;text-align:left}
      .muted{color:#64748b;font-size:12px}
      @media print{body{margin:0}}
    </style></head><body>
      <h1>Circadian Health Report — ${report.title}</h1>
      <div class="muted">Generated ${new Date().toLocaleString()} · Self-reported & logged data, not medical advice.</div>
      ${report.sections.map((s) => `<h2>${s.heading}</h2><div>${s.body}</div>`).join("")}
      <h2>Daily detail</h2>
      <table><tr><th>Date</th><th>Sleep</th><th>Meals</th><th>Window</th><th>kcal</th><th>Water</th><th>Exercise</th></tr>
      ${report.dailyRows.map((d) => `<tr><td>${fmtDate(d.dateKey)}</td><td>${fmtMin(d.sleepMin)}</td><td>${d.mealCount}</td><td>${fmtMin(d.eatingWindowMin)}</td><td>${Math.round(d.totalCalories)}</td><td>${d.waterMl}ml</td><td>${fmtMin(d.exerciseMin)}</td></tr>`).join("")}
      </table>
    </body></html>`);
    w.document.close();
    w.print();
  }

  return (
    <div className="screen">
      <div style={{ padding: "24px 24px 0", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 24, color: "var(--primary-dark)" }}>Reports</div>
          <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>Summaries built from your logged data.</div>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <button className="btn-ghost" style={{ padding: "8px 10px" }} onClick={exportCsv} title="Export CSV"><Download size={15} /></button>
          <button className="btn-ghost" style={{ padding: "8px 10px" }} onClick={printReport} title="Print / PDF"><Printer size={15} /></button>
        </div>
      </div>

      {/* Period selector */}
      <div style={{ padding: "14px 20px 0" }} className="chip-row">
        {[
          { k: "daily", label: "Daily" },
          { k: "weekly", label: "Weekly" },
          { k: "monthly", label: "Monthly" },
        ].map((p) => (
          <button key={p.k} className={`pill ${period === p.k ? "selected" : ""}`} onClick={() => { setPeriod(p.k); setOffset(0); }}>{p.label}</button>
        ))}
        <button className="pill" onClick={() => setOffset((o) => o - 1)}>← Prev</button>
        <button className="pill" onClick={() => setOffset(0)} disabled={offset === 0}>Current</button>
        <button className="pill" onClick={() => setOffset((o) => Math.min(0, o + 1))} disabled={offset >= 0}>Next →</button>
      </div>

      {loading ? (
        <div style={{ textAlign: "center", padding: 40 }}><div className="spinner" /></div>
      ) : report.dailyRows.length === 0 ? (
        <div className="empty-state">
          <div className="es-icon">📊</div>
          <div className="es-title">No data in this period</div>
          <div className="es-sub">Log some days first — reports are generated only from real entries.</div>
        </div>
      ) : (
        <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="card" style={{ background: "linear-gradient(135deg, var(--primary), var(--primary-dark))", color: "#fff", border: "none" }}>
            <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.8, textTransform: "uppercase", letterSpacing: "0.08em" }}>{report.title}</div>
            <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 22, marginTop: 4 }}>{report.periodLabel}</div>
            <div style={{ fontSize: 12, opacity: 0.85, marginTop: 4 }}>{report.daysWithData} of {report.daysInPeriod} days logged</div>
          </div>

          {report.sections.map((s, i) => (
            <div key={i} className="card">
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--primary)", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 8 }}>{s.heading}</div>
              <div style={{ fontSize: 13, color: "var(--text)", lineHeight: 1.7 }}>{s.body}</div>
            </div>
          ))}

          {/* Personal circadian profile */}
          {circadianResult && (
            <div className="card">
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--primary)", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 10 }}>Personal circadian profile (assessment)</div>
              <div className="kv-row"><span className="k">Observed pattern</span><span className="v">{circadianResult.chronotypeHint || "–"}</span></div>
              <div className="kv-row"><span className="k">Workday wake</span><span className="v">{fmtClock(circadianResult.workWakeMin)}</span></div>
              <div className="kv-row"><span className="k">Workday bedtime</span><span className="v">{fmtClock(circadianResult.workSleepMin)}</span></div>
              <div className="kv-row"><span className="k">Work/free wake gap</span><span className="v">{circadianResult.socialJetLagMin != null ? `${Math.round(circadianResult.socialJetLagMin / 60 * 10) / 10} h` : "–"}</span></div>
              {circadianResult.flags?.length > 0 && (
                <div style={{ marginTop: 10, fontSize: 12, color: "var(--text-muted)" }}>
                  Flags: {circadianResult.flags.join("; ")}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function buildReport(period, offset, events, analytics, profile, circadianResult) {
  const days = period === "daily" ? 1 : period === "weekly" ? 7 : 30;
  const endKey = shiftDateKey(todayKey(), offset * days);
  const startKey = shiftDateKey(endKey, -(days - 1));
  const keys = [];
  for (let i = 0; i < days; i++) keys.push(shiftDateKey(startKey, i));

  const dailyRows = keys.map((dk) => {
    const dayEvents = events.filter((e) => e.dateKey === dk || (e.type === "sleep" && e.endTime && dk >= e.dateKey && dk <= dateKeyOfEnd(e)));
    const s = dailySummary(dayEvents, dk, { waterTargetMl: profile?.waterTargetMl ?? 2000 });
    return s;
  });

  const daysWithData = dailyRows.filter((d) => d.hasData).length;
  const title = period === "daily" ? "Daily Report" : period === "weekly" ? "Weekly Report" : "Monthly Report";
  const periodLabel = `${fmtDate(startKey)} – ${fmtDate(endKey)}`;

  // Aggregate section
  const sleepDays = dailyRows.filter((d) => d.sleepMin != null);
  const avgSleep = sleepDays.length ? Math.round(mean(sleepDays.map((d) => d.sleepMin))) : null;
  const mealDays = dailyRows.filter((d) => d.mealCount > 0);
  const avgWindow = mealDays.length ? Math.round(mean(mealDays.map((d) => d.eatingWindowMin).filter((x) => x != null))) : null;
  const avgWater = mean(dailyRows.map((d) => d.waterMl).filter((x) => x > 0)) ?? 0;
  const avgExercise = mean(dailyRows.map((d) => d.exerciseMin).filter((x) => x > 0)) ?? 0;

  const sections = [];
  sections.push({
    heading: "Overview",
    body: `${daysWithData} of ${days} days had logged data. ` +
      (avgSleep != null ? `Average sleep ~${fmtMin(avgSleep)}. ` : "No sleep logged. ") +
      (avgWindow != null ? `Average eating window ~${fmtMin(avgWindow)}. ` : "") +
      `Average water ${Math.round(avgWater)} ml, exercise ${fmtMin(avgExercise)} per active day.`,
  });
  if (analytics.sleep.status === "ok") {
    sections.push({
      heading: "Sleep",
      body: `Over ${analytics.sleep.sampleSize} nights: avg ${fmtMin(analytics.sleep.avgDurationMin)}, bedtime ~${fmtClock(analytics.sleep.avgBedtimeMin)}, wake ~${fmtClock(analytics.sleep.avgWakeMin)}. Regularity index ${analytics.sleep.sleepRegularityIndex != null ? Math.round(analytics.sleep.sleepRegularityIndex) + "/100" : "n/a"}${analytics.sleep.socialJetLagMin != null ? `, social jet lag ~${Math.round(analytics.sleep.socialJetLagMin / 60 * 10) / 10} h` : ""}.`,
    });
  } else {
    sections.push({ heading: "Sleep", body: analytics.sleep.reason });
  }
  if (analytics.eating.status === "ok") {
    sections.push({
      heading: "Eating",
      body: `First meal ~${fmtClock(analytics.eating.avgFirstMealMin)}, last ~${fmtClock(analytics.eating.avgLastMealMin)}, window ~${fmtMin(analytics.eating.avgEatingWindowMin)} across ${analytics.eating.daysObserved} days, ~${analytics.eating.avgOccasions?.toFixed(1)} meals/day.`,
    });
  } else {
    sections.push({ heading: "Eating", body: analytics.eating.reason });
  }
  if (analytics.activity.status === "ok") {
    sections.push({
      heading: "Activity",
      body: `${Math.round(analytics.activity.avgDailySteps ?? 0).toLocaleString()} avg steps/day, ${analytics.activity.exerciseDays} exercise days, avg session ${fmtMin(analytics.activity.avgExerciseDurationMin)}.`,
    });
  }
  if (analytics.hydration.status === "ok") {
    sections.push({
      heading: "Hydration & light",
      body: `${Math.round(analytics.hydration.avgDailyMl)} ml/day avg (${analytics.hydration.targetCompletionPct}% of target). ` +
        (analytics.light.status === "ok" ? `Natural light ~${analytics.light.avgNaturalLightHoursPerDay?.toFixed(1)} h/day; evening screen ${analytics.light.eveningScreenMinutes} min.` : "Light data insufficient."),
    });
  }
  if (analytics.insights.length) {
    sections.push({
      heading: "Observations",
      body: analytics.insights.map((i) => `• ${i.text}`).join("<br>"),
    });
  }

  return { title, periodLabel, daysWithData, daysInPeriod: days, sections, dailyRows };
}

function dateKeyOfEnd(e) {
  return e.dateKey;
}
