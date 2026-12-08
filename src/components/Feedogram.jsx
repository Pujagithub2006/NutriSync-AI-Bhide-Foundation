// ─── Feedogram.jsx ───────────────────────────────────────────
// 24-hour activity timeline inspired by feedogram-style views.
// Rendered purely from real timestamped events — no fabricated data.
import { useMemo } from "react";
import { timeOfDay, minutesOfDay } from "../utils/circadianAnalytics";

const LANES = [
  { key: "sleep", label: "Sleep", color: "#6366f1", match: (e) => e.type === "sleep" },
  { key: "meal", label: "Meals", color: "#f59e0b", match: (e) => e.type === "meal" },
  { key: "water", label: "Water", color: "#38bdf8", match: (e) => e.type === "water" },
  { key: "exercise", label: "Exercise", color: "#22c55e", match: (e) => e.type === "exercise" || e.type === "steps" },
  { key: "medication", label: "Meds", color: "#ec4899", match: (e) => e.type === "medication" || e.type === "supplement" },
  { key: "light", label: "Light", color: "#facc15", match: (e) => e.type === "light" || e.type === "screen" },
  { key: "other", label: "Other", color: "#94a3b8", match: (e) => ["mood", "energy", "vitals", "note"].includes(e.type) },
];

function pctOfDay(ms) {
  return (minutesOfDay(ms) / 1440) * 100;
}

function fmtDur(min) {
  if (min == null) return "";
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}

export default function Feedogram({ events, dateKey, onEventClick }) {
  const dayEvents = useMemo(
    () => events.filter((e) => e.confirmed !== false && e.dateKey === dateKey),
    [events, dateKey],
  );

  const nowPct = useMemo(() => {
    const today = new Date().toDateString() === new Date(`${dateKey}T12:00:00`).toDateString();
    return today ? pctOfDay(Date.now()) : null;
  }, [dateKey]);

  const axisTicks = [0, 6, 12, 18, 24];

  return (
    <div>
      <div className="feedogram-wrap">
        {/* Legend */}
        <div className="chip-row" style={{ marginBottom: 10, minWidth: 760, paddingLeft: 100 }}>
          {LANES.map((l) => (
            <span key={l.key} className="badge badge-grey" style={{ gap: 6 }}>
              <span style={{ width: 9, height: 9, borderRadius: 3, background: l.color, display: "inline-block" }} />
              {l.label}
            </span>
          ))}
        </div>

        {LANES.map((lane) => {
          const items = dayEvents.filter(lane.match);
          return (
            <div className="feedogram-row" key={lane.key}>
              <div className="feedogram-label">{lane.label}</div>
              <div className="feedogram-track">
                {items.map((e) => {
                  const start = pctOfDay(e.timestamp);
                  const end = e.endTime ? pctOfDay(e.endTime) : start;
                  // Sleep may cross midnight: end < start → clamp to 24h edge.
                  const left = Math.min(start, 100);
                  const width = Math.max(
                    e.endTime ? Math.max(0.4, Math.min(end, 100) - start) : 0.6,
                    0.6,
                  );
                  const durMin = e.endTime
                    ? (e.endTime - e.timestamp) / 60000
                    : e.details?.durationMin ?? null;
                  const label =
                    e.type === "sleep"
                      ? `😴 ${timeOfDay(e.timestamp)}–${timeOfDay(e.endTime)} ${fmtDur(durMin)}`
                      : e.type === "meal"
                        ? `🍽️ ${e.details?.name || "Meal"} · ${timeOfDay(e.timestamp)}`
                        : e.type === "water"
                          ? `💧 ${e.details?.ml}ml · ${timeOfDay(e.timestamp)}`
                          : e.type === "exercise"
                            ? `🏃 ${e.details?.name || "Exercise"} · ${timeOfDay(e.timestamp)}`
                            : e.type === "medication" || e.type === "supplement"
                              ? `💊 ${e.details?.name || "Dose"} · ${timeOfDay(e.timestamp)}`
                              : e.type === "light"
                                ? `☀️ ${e.details?.hours ?? ""}h light · ${timeOfDay(e.timestamp)}`
                                : e.type === "screen"
                                  ? `📱 screen ${e.details?.minutes ?? ""}m · ${timeOfDay(e.timestamp)}`
                                  : `• ${timeOfDay(e.timestamp)}`;
                  return (
                    <div
                      key={e.id}
                      className="feedogram-bar"
                      title={label}
                      onClick={() => onEventClick?.(e)}
                      style={{
                        left: `${left}%`,
                        width: `${Math.min(width, 100 - left)}%`,
                        background: lane.color,
                        opacity: e.confirmed === false ? 0.45 : 0.9,
                        cursor: onEventClick ? "pointer" : "default",
                      }}
                    />
                  );
                })}
                {nowPct != null && lane.key === "other" && (
                  <div className="feedogram-now" style={{ left: `${nowPct}%` }} />
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="feedogram-axis">
        {axisTicks.map((h) => (
          <span key={h}>{String(h).padStart(2, "0")}:00</span>
        ))}
      </div>
      {dayEvents.length === 0 && (
        <div className="empty-state" style={{ padding: "24px 0" }}>
          <div className="es-icon">🕐</div>
          <div className="es-title">Nothing logged for this day</div>
          <div className="es-sub">Use quick actions to start building your 24-hour picture.</div>
        </div>
      )}
    </div>
  );
}
