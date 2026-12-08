// ─── NutritionScreen.jsx ─────────────────────────────────────
// Nutrition hub: preserves all existing NutriSync functionality
// (diary, scanner, AI meals, pantry, day plan, exercise) behind
// simple sub-tabs.
import { useState } from "react";
import DiaryScreen from "./DiaryScreen";
import ScanScreen from "./ScanScreen";
import AIScreen from "./AIScreen";
import PantryScreen from "./PantryScreen";
import DayPlanScreen from "./DayPlanScreen";
import ExerciseScreen from "./ExerciseScreen";

const SUBTABS = [
  { key: "diary", label: "Food Diary" },
  { key: "scan", label: "Scan / Search" },
  { key: "aim", label: "AI Meals" },
  { key: "plan", label: "Day Plan" },
  { key: "pantry", label: "Pantry" },
  { key: "exercise", label: "Exercise" },
];

// Map legacy onNavigate keys used inside the existing screens.
const LEGACY_MAP = { ai: "aim", scan: "scan", diary: "diary", pantry: "pantry", plan: "plan", exercise: "exercise" };

export default function NutritionScreen({ vitals, refreshToken }) {
  const [sub, setSub] = useState("diary");

  function nav(key) {
    setSub(LEGACY_MAP[key] || key);
  }

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div style={{ padding: "20px 24px 0", flexShrink: 0 }}>
        <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 24, color: "var(--primary-dark)" }}>Nutrition</div>
        <div className="chip-row" style={{ marginTop: 10 }}>
          {SUBTABS.map((t) => (
            <button key={t.key} className={`pill ${sub === t.key ? "selected" : ""}`} onClick={() => setSub(t.key)}>{t.label}</button>
          ))}
        </div>
      </div>
      <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
        {sub === "diary" && <DiaryScreen onNavigate={nav} />}
        {sub === "scan" && <ScanScreen vitals={vitals} onNavigate={nav} />}
        {sub === "aim" && <AIScreen vitals={vitals} />}
        {sub === "plan" && <DayPlanScreen vitals={vitals} />}
        {sub === "pantry" && <PantryScreen onNavigate={nav} />}
        {sub === "exercise" && <ExerciseScreen vitals={vitals} />}
      </div>
    </div>
  );
}
