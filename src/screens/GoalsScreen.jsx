// ─── GoalsScreen.jsx ─────────────────────────────────────────
// Goals, reminders, and the optional 14-week tracking programme.
import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Bell, Pause, Play, Flag } from "lucide-react";
import { goalStore, settingsStore } from "../services/events";
import { todayKey, shiftDateKey, useDayEvents, useRangeEvents } from "../hooks/useCircadianData";
import { dailySummary } from "../utils/circadianAnalytics";

const GOAL_TEMPLATES = [
  { key: "wake", title: "Consistent wake time", metric: "Wake within ±30 min of target", icon: "🌅" },
  { key: "bed", title: "Consistent bedtime", metric: "Bed within ±30 min of target", icon: "🌙" },
  { key: "meals", title: "Regular meal timing", metric: "Meals within ±45 min windows", icon: "🍽️" },
  { key: "light", title: "Morning daylight", metric: "10+ min outdoor light before 10 AM", icon: "☀️" },
  { key: "walk", title: "Daily walking", metric: "7,000+ steps", icon: "🚶" },
  { key: "exercise", title: "Regular exercise", metric: "3+ sessions / week", icon: "🏃" },
  { key: "water", title: "Hydration", metric: "2,000 ml / day", icon: "💧" },
  { key: "meds", title: "Medication reminders", metric: "All doses logged on time", icon: "💊" },
];

export default function GoalsScreen({ uid, refreshToken = 0 }) {
  const [goals, setGoals] = useState([]);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ title: "", metric: "", reminderTime: "", reminderEnabled: false });
  const [programme, setProgramme] = useState(null);
  const [notifPerm, setNotifPerm] = useState(Notification.permission);
  const { events: rangeEvents } = useRangeEvents(uid, { days: 14, refreshToken });

  useEffect(() => {
    let live = true;
    (async () => {
      const [g, p] = await Promise.all([goalStore.list(uid), settingsStore.get(uid, "programme", null)]);
      if (!live) return;
      setGoals(g);
      setProgramme(p);
    })();
    return () => { live = false; };
  }, [uid]);

  async function refresh() {
    setGoals(await goalStore.list(uid));
  }

  async function addGoal(template) {
    const goal = await goalStore.save(uid, {
      title: template?.title || draft.title,
      metric: template?.metric || draft.metric,
      icon: template?.icon || "🎯",
      active: true,
      createdAt: Date.now(),
      reminderTime: draft.reminderTime || null,
      reminderEnabled: !!draft.reminderEnabled,
    });
    setGoals((g) => [...g, goal]);
    setAdding(false);
    setDraft({ title: "", metric: "", reminderTime: "", reminderEnabled: false });
  }

  async function removeGoal(id) {
    await goalStore.remove(uid, id);
    await refresh();
  }

  async function toggleActive(goal) {
    await goalStore.save(uid, { ...goal, active: !goal.active });
    await refresh();
  }

  async function enableNotifications() {
    if (!("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
  }

  async function startProgramme() {
    const p = {
      startedAt: Date.now(),
      startDateKey: todayKey(),
      phase: "baseline", // weeks 1-2 baseline, 3-14 improvement
      paused: false,
    };
    await settingsStore.set(uid, "programme", p);
    setProgramme(p);
  }

  async function togglePause() {
    const p = { ...programme, paused: !programme.paused };
    await settingsStore.set(uid, "programme", p);
    setProgramme(p);
  }

  // Programme progress: weeks elapsed since start.
  const prog = useMemo(() => {
    if (!programme?.startedAt) return null;
    const elapsedDays = Math.floor((Date.now() - programme.startedAt) / 86400000);
    const week = Math.min(14, Math.floor(elapsedDays / 7) + 1);
    const phase = week <= 2 ? "baseline" : "improvement";
    // Daily logging coverage in last 7 days.
    const daysLogged = new Set(rangeEvents.map((e) => e.dateKey)).size;
    return { week, phase, elapsedDays, daysLogged, totalDays: Math.min(14, Math.ceil(elapsedDays) + 1) };
  }, [programme, rangeEvents]);

  return (
    <div className="screen">
      <div style={{ padding: "24px 24px 0" }}>
        <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 24, color: "var(--primary-dark)" }}>Goals & Reminders</div>
        <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>Small, consistent targets beat ambitious ones.</div>
      </div>

      {/* Reminders */}
      <div className="section-title">Reminders</div>
      <div style={{ padding: "0 20px" }}>
        <div className="card" style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Bell size={18} color="var(--accent)" />
          <div style={{ flex: 1, fontSize: 13 }}>
            Browser notifications {notifPerm === "granted" ? <span className="badge badge-green">enabled</span> : notifPerm === "denied" ? <span className="badge badge-red">blocked</span> : <span className="badge badge-grey">off</span>}
            <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 2 }}>Used for goal reminders while the app is open.</div>
          </div>
          {notifPerm !== "granted" && notifPerm !== "denied" && (
            <button className="btn-ghost" onClick={enableNotifications}>Enable</button>
          )}
        </div>
      </div>

      {/* 14-week programme */}
      <div className="section-title">14-week tracking programme <span className="badge badge-grey">optional</span></div>
      <div style={{ padding: "0 20px" }}>
        {!programme ? (
          <div className="card">
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Structured rhythm programme</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.6, marginBottom: 12 }}>
              Weeks 1–2: baseline observation — just log normally, no changes required.
              Weeks 3–14: set personal goals and improve your routine with weekly comparisons.
              You can keep tracking beyond week 14 and pause/resume anytime.
            </div>
            <button className="btn-primary" onClick={startProgramme}>Start programme</button>
          </div>
        ) : (
          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <div>
                <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 18, color: "var(--primary-dark)" }}>
                  Week {prog.week} of 14 {prog.week > 14 ? "· ongoing" : ""}
                </div>
                <div className="badge badge-blue" style={{ marginTop: 4 }}>{prog.phase === "baseline" ? "Baseline — observe only" : "Improvement phase"}</div>
              </div>
              <button className="btn-ghost" onClick={togglePause} style={{ padding: "8px 12px" }}>
                {programme.paused ? <><Play size={14} style={{ display: "inline", verticalAlign: -2 }} /> Resume</> : <><Pause size={14} style={{ display: "inline", verticalAlign: -2 }} /> Pause</>}
              </button>
            </div>
            <div className="progress-track" style={{ marginBottom: 8 }}>
              <div className="progress-fill" style={{ width: `${Math.min(100, (prog.week / 14) * 100)}%` }} />
            </div>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Logged on {prog.daysLogged} of the last 14 days · Day {prog.elapsedDays + 1} of programme
              {prog.phase === "baseline" && " — no lifestyle changes needed yet, just observe."}
            </div>
            {prog.phase === "improvement" && (
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 8 }}>
                Compare this week against your baseline in the Reports section.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Goals */}
      <div className="section-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span>Your goals</span>
        <span className="section-title-action" onClick={() => setAdding((a) => !a)}>+ Add</span>
      </div>

      {adding && (
        <div className="card" style={{ margin: "0 20px 12px" }}>
          <div className="input-group">
            <label className="input-label">Goal</label>
            <input className="input-field" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="e.g. Wake up by 7 AM" />
          </div>
          <div className="input-group">
            <label className="input-label">How will you measure it? (optional)</label>
            <input className="input-field" value={draft.metric} onChange={(e) => setDraft({ ...draft, metric: e.target.value })} placeholder="e.g. Within ±30 min" />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label">Reminder time</label>
              <input className="input-field" type="time" value={draft.reminderTime} onChange={(e) => setDraft({ ...draft, reminderTime: e.target.value })} />
            </div>
            <div className="input-group" style={{ marginBottom: 0, display: "flex", alignItems: "flex-end", paddingBottom: 8 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer" }}>
                <input type="checkbox" checked={draft.reminderEnabled} onChange={(e) => setDraft({ ...draft, reminderEnabled: e.target.checked })} />
                Remind me
              </label>
            </div>
          </div>
          <button className="btn-primary" style={{ marginTop: 12 }} disabled={!draft.title.trim()} onClick={() => addGoal()}>Save goal</button>
        </div>
      )}

      {/* Templates */}
      <div style={{ padding: "0 20px", display: "flex", flexDirection: "column", gap: 10 }}>
        {goals.length === 0 && !adding && (
          <div className="card" style={{ color: "var(--text-muted)", fontSize: 13 }}>
            No goals yet. Pick a template or create your own:
          </div>
        )}
        {GOAL_TEMPLATES.map((t) => (
          <div key={t.key} className="card card-hover" style={{ display: "flex", alignItems: "center", gap: 12, opacity: goals.some((g) => g.title === t.title && g.active !== false) ? 0.55 : 1 }}>
            <span style={{ fontSize: 24 }}>{t.icon}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 700 }}>{t.title}</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{t.metric}</div>
            </div>
            <button className="btn-ghost" style={{ padding: "7px 12px", fontSize: 12 }} onClick={() => addGoal(t)}>+ Add</button>
          </div>
        ))}
        {goals.filter((g) => !GOAL_TEMPLATES.some((t) => t.title === g.title)).map((g) => (
          <div key={g.id} className="card" style={{ display: "flex", alignItems: "center", gap: 12, opacity: g.active === false ? 0.5 : 1 }}>
            <Flag size={18} color="var(--accent)" />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 700 }}>{g.title}</div>
              {g.metric && <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{g.metric}</div>}
              {g.reminderTime && <div style={{ fontSize: 11, color: "var(--accent)", fontWeight: 600 }}>🔔 {g.reminderTime}</div>}
            </div>
            <button className="btn-ghost" style={{ padding: "6px 10px", fontSize: 12 }} onClick={() => toggleActive(g)}>{g.active === false ? "Resume" : "Pause"}</button>
            <button className="btn-ghost" style={{ padding: "6px 10px", fontSize: 12, color: "var(--red)" }} onClick={() => removeGoal(g.id)}><Trash2 size={14} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
