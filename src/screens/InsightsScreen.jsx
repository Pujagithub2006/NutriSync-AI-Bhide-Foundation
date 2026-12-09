// ─── InsightsScreen.jsx ──────────────────────────────────────
// Personal insights: deterministic observations + recommendation
// engine output + link into the AI assistant.
import { useMemo } from "react";
import { Sparkles, Bot } from "lucide-react";
import { useRangeEvents, useAnalytics, useProfile } from "../hooks/useCircadianData";
import { buildRecommendations, RECOMMENDATION_CATEGORIES } from "../services/recommendations";
import { assessmentStore } from "../services/events";
import { useEffect, useState } from "react";
import { goalStore } from "../services/events";

export default function InsightsScreen({ uid, refreshToken = 0, onNavigate }) {
  const { events, loading } = useRangeEvents(uid, { days: 30, refreshToken });
  const [profile] = useProfile(uid);
  const analytics = useAnalytics(events, profile);
  const [assessments, setAssessments] = useState({});
  const [goals, setGoals] = useState([]);

  useEffect(() => {
    let live = true;
    (async () => {
      const [c, s, p, g] = await Promise.all([
        assessmentStore.load(uid, "circadian"),
        assessmentStore.load(uid, "sleep"),
        assessmentStore.load(uid, "prakriti"),
        goalStore.list(uid),
      ]);
      if (!live) return;
      setAssessments({
        circadian: c?.result,
        sleep: s?.result,
        prakriti: p?.result,
      });
      setGoals(g);
    })();
    return () => { live = false; };
  }, [uid]);

  const recommendations = useMemo(
    () =>
      buildRecommendations({
        analytics,
        circadianResult: assessments.circadian,
        sleepResult: assessments.sleep,
        prakritiResult: assessments.prakriti,
        goals,
      }),
    [analytics, assessments, goals],
  );

  const insights = analytics.insights;

  return (
    <div className="screen">
      <div style={{ padding: "24px 24px 0" }}>
        <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 24, color: "var(--primary-dark)" }}>Insights</div>
        <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
          Patterns from your last 30 days of logged data. Observational, not diagnostic.
        </div>
      </div>

      {/* Daily check-in + AI assistant entries */}
      <div style={{ padding: "14px 20px 0", display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="card" style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 42, height: 42, borderRadius: 12, background: "var(--accent2)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: 20 }}>💬</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: "var(--font-head)", fontWeight: 700, fontSize: 14, color: "var(--primary-dark)" }}>Daily check-in</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Conversational logging — sleep, meals, water, activity in seconds.</div>
          </div>
          <button className="btn-primary" style={{ padding: "9px 14px", fontSize: 12, width: "auto" }} onClick={() => onNavigate("checkin")}>Start</button>
        </div>
        <div className="card" style={{ display: "flex", alignItems: "center", gap: 14, background: "linear-gradient(135deg, rgba(29,78,216,0.05), rgba(13,148,136,0.05))" }}>
          <div style={{ width: 42, height: 42, borderRadius: 12, background: "var(--primary)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <Bot size={22} color="#fff" />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: "var(--font-head)", fontWeight: 700, fontSize: 14, color: "var(--primary-dark)" }}>Nutrition & lifestyle assistant</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Chat for meal ideas, weekly summaries and questions about your data.</div>
          </div>
          <button className="btn-primary" style={{ padding: "9px 14px", fontSize: 12, width: "auto" }} onClick={() => onNavigate("assistant")}>Open</button>
        </div>
      </div>

      {/* Observations */}
      <div className="section-title"><span style={{ display: "flex", alignItems: "center", gap: 6 }}><Sparkles size={13} /> What your data shows</span></div>
      <div style={{ padding: "0 20px", display: "flex", flexDirection: "column", gap: 10 }}>
        {loading ? (
          <div style={{ textAlign: "center", padding: 20 }}><div className="spinner" /></div>
        ) : insights.length === 0 ? (
          <div className="card" style={{ color: "var(--text-muted)", fontSize: 13 }}>
            Not enough data yet. Log at least 3–5 days of sleep, meals and activity to see observations.
          </div>
        ) : (
          insights.map((ins, i) => (
            <div key={i} className="card" style={{ borderLeft: `3px solid ${ins.kind === "positive" ? "var(--green)" : ins.kind === "trend" ? "var(--accent2)" : "var(--accent)"}` }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{ins.text}</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>{ins.suggestion}</div>
            </div>
          ))
        )}
      </div>

      {/* Recommendations */}
      <div className="section-title">Personalised recommendations</div>
      <div style={{ padding: "0 20px", display: "flex", flexDirection: "column", gap: 12 }}>
        {recommendations.length === 0 && (
          <div className="card" style={{ color: "var(--text-muted)", fontSize: 13 }}>
            Complete an assessment or log a few days of data to receive recommendations.
          </div>
        )}
        {recommendations.map((r, i) => {
          const cat = RECOMMENDATION_CATEGORIES[r.category] || RECOMMENDATION_CATEGORIES.observation;
          return (
            <div key={i} className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 8 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text)" }}>{r.observation}</div>
                <span className="badge" style={{ background: `color-mix(in srgb, ${cat.color} 14%, white)`, color: cat.color, flexShrink: 0 }}>{cat.label}</span>
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 8 }}><strong>Data:</strong> {r.supportingData}</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 8 }}><strong>Why it may matter:</strong> {r.whyItMatters}</div>
              <div style={{ fontSize: 12, color: "var(--primary)", fontWeight: 600 }}><strong>Suggested:</strong> {r.suggestedAction}</div>
            </div>
          );
        })}
      </div>

      {/* Student life — circadian fundamentals */}
      <div className="section-title">Built for student schedules</div>
      <div style={{ padding: "0 20px" }}>
        <div className="card" style={{ background: "linear-gradient(135deg, rgba(37,99,235,0.05), rgba(13,148,136,0.05))", borderColor: "rgba(37,99,235,0.2)" }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "var(--primary-dark)", marginBottom: 10 }}>
            What the circadian research says about student life
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {[
              ["🌅", "Same wake time on class days and free days", "Large weekend wake-time shifts (social jet lag) blunt the benefit of catch-up sleep and shift your whole clock."],
              ["☀️", "Daylight before your first lecture", "Morning light is the strongest cue for anchoring your body clock — even 10–20 min outside helps."],
              ["☕", "Time caffeine earlier", "Caffeine's half-life is ~5h; an afternoon coffee can still be active at bedtime. Try to finish it ≥8h before sleep."],
              ["📵", "Screens off ~60–90 min before bed", "Evening light and stimulating content delay sleep onset — this matters most during exam weeks."],
              ["📖", "Sleep is when memory consolidates", "All-nighters feel productive but impair next-day recall. Protect sleep; spaced review beats cramming."],
            ].map(([icon, title, body]) => (
              <div key={title} style={{ display: "flex", gap: 10 }}>
                <span style={{ fontSize: 18, flexShrink: 0 }}>{icon}</span>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)" }}>{title}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.5, marginTop: 2 }}>{body}</div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 12, lineHeight: 1.5 }}>
            General circadian-sleep education — not medical advice. Your own logged patterns in
            My Rhythm show how these apply to you specifically.
          </div>
        </div>
      </div>

      <div style={{ padding: "0 20px 30px", fontSize: 11, color: "var(--text-faint)", lineHeight: 1.6 }}>
        Recommendations are generated by transparent rules over your own data. They are lifestyle
        suggestions, not medical advice — always consult a clinician for health decisions.
      </div>
    </div>
  );
}
