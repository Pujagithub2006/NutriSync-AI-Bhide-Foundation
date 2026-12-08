// ─── AdminScreen.jsx ─────────────────────────────────────────
// Optional researcher dashboard. Role-gated via profile.role.
// Aggregate queries use Firestore collectionGroup — requires rules
// that permit it; falls back to per-user stats with clear messaging.
import { useEffect, useState } from "react";
import { db } from "../firebase";
import { collectionGroup, getDocs, getCountFromServer } from "firebase/firestore";
import { useRangeEvents, todayKey } from "../hooks/useCircadianData";
import { sleepSessions, eatingAnalytics, activityAnalytics } from "../utils/circadianAnalytics";

export default function AdminScreen({ uid, refreshToken = 0 }) {
  const [stats, setStats] = useState({ status: "loading" });
  const { events } = useRangeEvents(uid, { days: 90, refreshToken });

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        // Try aggregate count across all users' events subcollections.
        const snap = await getCountFromServer(collectionGroup(db, "events"));
        if (!live) return;
        setStats({ status: "ok", totalEvents: snap.data().count });
      } catch (e) {
        if (!live) return;
        setStats({ status: "restricted", reason: e.message });
      }
    })();
    return () => { live = false; };
  }, []);

  const ownSessions = sleepSessions(events);
  const ownEating = eatingAnalytics(events);
  const ownActivity = activityAnalytics(events);

  return (
    <div className="screen">
      <div style={{ padding: "24px 24px 0" }}>
        <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 24, color: "var(--primary-dark)" }}>Researcher dashboard</div>
        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Aggregate view for consented research participation.</div>
      </div>

      <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="card">
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>Dataset overview</div>
          {stats.status === "loading" && <div className="spinner" />}
          {stats.status === "ok" && (
            <div className="kv-row"><span className="k">Total tracked events (all users)</span><span className="v">{stats.totalEvents.toLocaleString()}</span></div>
          )}
          {stats.status === "restricted" && (
            <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.6 }}>
              Cross-user aggregate queries are restricted by Firestore security rules.
              To enable them, add a collection-group rule for researchers or export data
              via the dataset pipeline (<code>pipeline/export_events.py</code>) using
              Firebase Admin credentials.
            </div>
          )}
          <div className="kv-row"><span className="k">Your events (90 days)</span><span className="v">{events.length}</span></div>
          <div className="kv-row"><span className="k">Your sleep nights</span><span className="v">{ownSessions.length}</span></div>
        </div>

        <div className="card">
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>Your data quality (90 days)</div>
          <div className="kv-row"><span className="k">Days with any event</span><span className="v">{new Set(events.map((e) => e.dateKey)).size}</span></div>
          <div className="kv-row"><span className="k">Event types used</span><span className="v">{new Set(events.map((e) => e.type)).size}</span></div>
          <div className="kv-row"><span className="k">Sources</span><span className="v">{[...new Set(events.map((e) => e.source))].join(", ") || "–"}</span></div>
          <div className="kv-row"><span className="k">Unconfirmed (pending) events</span><span className="v">{events.filter((e) => e.confirmed === false).length}</span></div>
        </div>

        <div className="card" style={{ background: "var(--surface2)" }}>
          <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.7 }}>
            <strong>Exports:</strong> run <code>python pipeline/export_events.py --output dataset/exports/</code>
            with Firebase Admin credentials to produce anonymised CSVs for research. See
            <code> dataset/README.md</code> for the data dictionary and consent rules.
            Never export records for users who have not consented to research.
          </div>
        </div>
      </div>
    </div>
  );
}
