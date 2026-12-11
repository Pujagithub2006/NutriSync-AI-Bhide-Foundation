// ─── assessmentResults.jsx ──────────────────────────────────
// Shared result views for assessment runners (full + adaptive).
import { CheckCircle2, RotateCcw } from "lucide-react";

export default function AssessmentResult({ kind, result, onDone, onRetake }) {
  return (
    <div className="screen">
      <div style={{ padding: "24px 24px 0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <CheckCircle2 size={26} color="var(--green)" />
          <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 22, color: "var(--primary-dark)" }}>Assessment complete</div>
        </div>
        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{result.disclaimer}</div>
      </div>

      <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
        {result.adaptive && <AdaptiveStats a={result.adaptive} kind={kind} />}
        {kind === "circadian" && <CircadianResult r={result} />}
        {kind === "sleep" && <SleepResult r={result} />}
        {kind === "prakriti" && <PrakritiResult r={result} />}

        <div className="card" style={{ background: "var(--surface2)" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>Scoring method</div>
          <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.6 }}>{result.method}</div>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button className="btn-outline" style={{ flex: 1 }} onClick={onRetake}>
            <RotateCcw size={14} style={{ display: "inline", verticalAlign: -2 }} /> Retake
          </button>
          <button className="btn-primary" style={{ flex: 2 }} onClick={onDone}>Done</button>
        </div>
      </div>
    </div>
  );
}

function AdaptiveStats({ a, kind }) {
  return (
    <div className="card" style={{ borderLeft: "3px solid var(--accent2)" }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>
        Adaptive mode
      </div>
      <div className="kv-row"><span className="k">Questions asked</span><span className="v">{a.asked} of {a.total}</span></div>
      <div className="kv-row"><span className="k">Skipped / not needed</span><span className="v">{a.skipped}</span></div>
      <div className="kv-row"><span className="k">Reduction</span><span className="v">{a.reductionPct}%</span></div>
      {a.generatedFollowUps > 0 && (
        <div className="kv-row"><span className="k">Generated follow-ups</span><span className="v">{a.generatedFollowUps}</span></div>
      )}
      {a.coverage?.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", marginBottom: 4 }}>Parameter coverage</div>
          {a.coverage.slice(0, 8).map((c) => (
            <div key={c.param} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-muted)", padding: "2px 0" }}>
              <span>{c.param}{c.detail ? ` (${c.detail})` : ""}</span>
              <span style={{ fontWeight: 600, color: c.status === "established" ? "var(--green)" : c.status === "inferred" ? "var(--accent)" : "var(--orange)" }}>{c.status}</span>
            </div>
          ))}
          {a.coverage.length > 8 && (
            <div style={{ fontSize: 11, color: "var(--text-faint)" }}>+{a.coverage.length - 8} more parameters</div>
          )}
        </div>
      )}
      {a.uncoveredParams?.length > 0 && (
        <div style={{ fontSize: 11, color: "var(--orange)", marginTop: 6, lineHeight: 1.5 }}>
          Not fully assessed: {a.uncoveredParams.join(", ")}
        </div>
      )}
      <div style={{ fontSize: 10, color: "var(--text-faint)", marginTop: 8, lineHeight: 1.5 }}>{a.disclaimer}</div>
    </div>
  );
}

function CircadianResult({ r }) {
  const fmt = (m) => m == null ? "–" : `${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, "0")}`;
  return (
    <>
      {r.chronotypeHint && (
        <div className="card" style={{ borderLeft: "3px solid var(--accent)" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Observed pattern</div>
          <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 20, color: "var(--primary-dark)", marginTop: 4 }}>{r.chronotypeHint}</div>
        </div>
      )}
      <div className="card">
        <div className="kv-row"><span className="k">Workday wake-up</span><span className="v">{fmt(r.workWakeMin)}</span></div>
        <div className="kv-row"><span className="k">Free-day wake-up</span><span className="v">{fmt(r.freeWakeMin)}</span></div>
        <div className="kv-row"><span className="k">Workday bedtime</span><span className="v">{fmt(r.workSleepMin)}</span></div>
        <div className="kv-row"><span className="k">Free-day bedtime</span><span className="v">{fmt(r.freeSleepMin)}</span></div>
        <div className="kv-row"><span className="k">Work/free wake difference</span><span className="v">{r.socialJetLagMin != null ? `${Math.round(r.socialJetLagMin / 60 * 10) / 10} h` : "–"}</span></div>
        <div className="kv-row"><span className="k">Preferred mental peak</span><span className="v">{r.peakWindow || "–"}</span></div>
      </div>
      {r.flags?.length > 0 && (
        <div className="card">
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>Worth watching</div>
          {r.flags.map((f, i) => (
            <div key={i} style={{ fontSize: 13, color: "var(--text)", padding: "6px 0", borderBottom: i < r.flags.length - 1 ? "1px solid var(--border)" : "none" }}>• {f}</div>
          ))}
        </div>
      )}
    </>
  );
}

function SleepResult({ r }) {
  const fmt = (m) => m == null ? "–" : `${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, "0")}`;
  return (
    <div className="card">
      <div className="kv-row"><span className="k">Estimated sleep duration</span><span className="v">{r.estimatedDurationMin != null ? `${(r.estimatedDurationMin / 60).toFixed(1)} h` : "–"}</span></div>
      <div className="kv-row"><span className="k">Free-day duration</span><span className="v">{r.freeDayDurationMin != null ? `${(r.freeDayDurationMin / 60).toFixed(1)} h` : "–"}</span></div>
      <div className="kv-row"><span className="k">Sleep midpoint</span><span className="v">{fmt(r.sleepMidpointMin)}</span></div>
      <div className="kv-row"><span className="k">Work/free midpoint gap</span><span className="v">{r.socialJetLagMin != null ? `${Math.round(r.socialJetLagMin / 60 * 10) / 10} h` : "–"}</span></div>
      {r.sleepDebtMin != null && (
        <div className="kv-row"><span className="k">Estimated nightly shortfall vs target</span><span className="v">{Math.round(r.sleepDebtMin)} min</span></div>
      )}
      <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 10, lineHeight: 1.5 }}>{r.assumptions}</div>
    </div>
  );
}

function PrakritiResult({ r }) {
  const names = { vata: "Vata", pitta: "Pitta", kapha: "Kapha" };
  const colors = { vata: "#6366f1", pitta: "#ef4444", kapha: "#0d9488" };
  return (
    <>
      <div className="card">
        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>Tendency profile</div>
        {Object.entries(r.normalized).map(([k, pct]) => (
          <div key={k} style={{ marginBottom: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
              <span>{names[k]} {k === r.dominant && <span className="badge badge-green" style={{ fontSize: 9, marginLeft: 4 }}>dominant</span>}</span>
              <span style={{ color: "var(--text-muted)" }}>{pct}%</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${pct}%`, background: colors[k] }} />
            </div>
            <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 2 }}>{r.doshas[k].yes}/{r.doshas[k].total} “Yes” answers{r.doshas[k].fullTotal ? ` (of ${r.doshas[k].fullTotal} items)` : ""}</div>
          </div>
        ))}
      </div>
      <div className="card" style={{ background: "rgba(13,148,136,0.06)", borderColor: "rgba(13,148,136,0.25)" }}>
        <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.6 }}>
          This is a <strong>traditional self-assessment</strong> inspired by Ayurveda. It is kept
          separate from your physiological circadian analytics and is not a medical diagnosis.
        </div>
      </div>
    </>
  );
}
