// ─── RhythmHubScreen.jsx ─────────────────────────────────────
// Single "Rhythm" tab: daily logging + 24h timeline + analytics.
import { useState } from "react";
import TrackScreen from "./TrackScreen";
import RhythmScreen from "./RhythmScreen";

export default function RhythmHubScreen({ uid, refreshToken = 0, onOpenVoice, onOpenPhoto }) {
  const [view, setView] = useState("log"); // log | timeline

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minHeight: 0 }}>
      <div style={{ padding: "18px 24px 0", flexShrink: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 24, color: "var(--primary-dark)" }}>Rhythm</div>
          <div className="chip-row">
            <button className={`pill ${view === "log" ? "selected" : ""}`} onClick={() => setView("log")}>Log today</button>
            <button className={`pill ${view === "timeline" ? "selected" : ""}`} onClick={() => setView("timeline")}>Timeline & patterns</button>
          </div>
        </div>
      </div>
      <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column", minHeight: 0 }}>
        {view === "log" ? (
          <TrackScreen uid={uid} refreshToken={refreshToken} onOpenVoice={onOpenVoice} onOpenPhoto={onOpenPhoto} />
        ) : (
          <RhythmScreen uid={uid} refreshToken={refreshToken} />
        )}
      </div>
    </div>
  );
}
