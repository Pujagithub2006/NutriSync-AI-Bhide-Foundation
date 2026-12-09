// ─── PlanScreen.jsx ──────────────────────────────────────────
// Single "Plan" tab: insights, recommendations, goals and
// assessments — everything about improving your rhythm.
import { useState } from "react";
import InsightsScreen from "./InsightsScreen";
import GoalsScreen from "./GoalsScreen";
import AssessmentsScreen from "./AssessmentsScreen";

export default function PlanScreen({ uid, refreshToken = 0, onNavigate }) {
  const [view, setView] = useState("insights"); // insights | goals | assess

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minHeight: 0 }}>
      <div style={{ padding: "18px 24px 0", flexShrink: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div>
            <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 24, color: "var(--primary-dark)" }}>Plan</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Insights, recommendations, goals & assessments.</div>
          </div>
          <div className="chip-row">
            <button className={`pill ${view === "insights" ? "selected" : ""}`} onClick={() => setView("insights")}>Insights</button>
            <button className={`pill ${view === "goals" ? "selected" : ""}`} onClick={() => setView("goals")}>Goals</button>
            <button className={`pill ${view === "assess" ? "selected" : ""}`} onClick={() => setView("assess")}>Assess</button>
          </div>
        </div>
      </div>
      <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column", minHeight: 0 }}>
        {view === "insights" && <InsightsScreen uid={uid} refreshToken={refreshToken} onNavigate={onNavigate} />}
        {view === "goals" && <GoalsScreen uid={uid} refreshToken={refreshToken} />}
        {view === "assess" && <AssessmentsScreen uid={uid} />}
      </div>
    </div>
  );
}
