// ─── SettingsScreen.jsx ──────────────────────────────────────
// Settings: targets, privacy/data, device integrations,
// consent management, account actions.
import { useEffect, useState } from "react";
import { Download, Trash2, Watch, ShieldCheck, FileJson } from "lucide-react";
import { settingsStore, eventStore, assessmentStore } from "../services/events";
import { storage } from "../utils/storage";
import { db } from "../firebase";
import { doc, getDoc } from "firebase/firestore";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import { APP_VERSION, APP_RELEASE } from "../version";

export default function SettingsScreen({ uid, onLogout, onNavigate }) {
  const [targets, setTargets] = useState({ waterTargetMl: 2000, sleepTargetHours: 7.5 });
  const [consent, setConsent] = useState({ research: false, updatedAt: null });
  const [role, setRole] = useState("user");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let live = true;
    (async () => {
      const [wt, st, cs, prof] = await Promise.all([
        settingsStore.get(uid, "waterTargetMl", 2000),
        settingsStore.get(uid, "sleepTargetHours", 7.5),
        settingsStore.get(uid, "consent", { research: false }),
        uid && db ? getDoc(doc(db, "users", uid, "data", "profile")).then((s) => (s.exists() ? s.data() : {})).catch(() => ({})) : Promise.resolve({}),
      ]);
      if (!live) return;
      setTargets({
        waterTargetMl: prof?.waterTargetMl ?? wt,
        sleepTargetHours: prof?.sleepTargetHours ?? st,
      });
      setConsent(cs);
      setRole(prof?.role || "user");
    })();
    return () => { live = false; };
  }, [uid]);

  async function saveTargets(patch) {
    const next = { ...targets, ...patch };
    setTargets(next);
    await settingsStore.set(uid, "waterTargetMl", next.waterTargetMl);
    await settingsStore.set(uid, "sleepTargetHours", next.sleepTargetHours);
    await storage.patchProfile(uid, {
      waterTargetMl: next.waterTargetMl,
      sleepTargetHours: next.sleepTargetHours,
    });
    flash("Targets saved");
  }

  async function setResearchConsent(v) {
    const next = { research: v, updatedAt: Date.now() };
    setConsent(next);
    await settingsStore.set(uid, "consent", next);
    flash(v ? "Research consent recorded" : "Research consent withdrawn");
  }

  function flash(m) {
    setMsg(m);
    setTimeout(() => setMsg(""), 2500);
  }

  async function exportMyData() {
    setBusy(true);
    const events = await eventStore.load(uid, { limitN: 10000 });
    const [circadian, sleep, prakriti, profile] = await Promise.all([
      assessmentStore.load(uid, "circadian"),
      assessmentStore.load(uid, "sleep"),
      assessmentStore.load(uid, "prakriti"),
      Promise.resolve(storage.getProfile()),
    ]);
    const payload = {
      exportedAt: new Date().toISOString(),
      uid,
      profile,
      assessments: { circadian, sleep, prakriti },
      events,
      note: "Self-reported and logged data. Contains personal information — store securely.",
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `circadian-health-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBusy(false);
    flash("Export downloaded");
  }

  async function deleteAccount() {
    if (!window.confirm("This will sign you out. Firestore data deletion must be completed via the Firebase console or a Cloud Function (see docs). Continue?")) return;
    await onLogout();
  }

  return (
    <div className="screen">
      <div style={{ padding: "24px 24px 0" }}>
        <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 24, color: "var(--primary-dark)" }}>Settings</div>
      </div>

      {msg && (
        <div style={{ margin: "12px 20px 0", background: "rgba(22,163,74,0.08)", border: "1px solid rgba(22,163,74,0.3)", borderRadius: 10, padding: "10px 14px", fontSize: 12, color: "var(--green)", fontWeight: 600 }}>
          {msg}
        </div>
      )}

      {/* Targets */}
      <div className="section-title">Personal targets</div>
      <div style={{ padding: "0 20px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div className="card">
          <label className="input-label">Water target (ml/day)</label>
          <input className="input-field" type="number" min="250" step="250" value={targets.waterTargetMl} onChange={(e) => setTargets({ ...targets, waterTargetMl: Number(e.target.value) })} onBlur={() => saveTargets({})} />
        </div>
        <div className="card">
          <label className="input-label">Sleep target (hours)</label>
          <input className="input-field" type="number" min="4" max="12" step="0.5" value={targets.sleepTargetHours} onChange={(e) => setTargets({ ...targets, sleepTargetHours: Number(e.target.value) })} onBlur={() => saveTargets({})} />
        </div>
      </div>

      {/* Devices */}
      <div className="section-title">Connected devices</div>
      <div style={{ padding: "0 20px" }}>
        <div className="card" style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Watch size={20} color="var(--text-faint)" />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>Wearables</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.5 }}>
              Apple HealthKit and Android Health Connect require a native companion app — a regular
              browser cannot read them directly. Until that's built, log steps/sleep manually or via voice.
              The app works fully without a wearable.
            </div>
          </div>
          <span className="badge badge-grey">Not connected</span>
        </div>
      </div>

      {/* Privacy & data */}
      <div className="section-title">Privacy & your data</div>
      <div style={{ padding: "0 20px", display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="card" style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <ShieldCheck size={20} color="var(--accent2)" />
          <div style={{ flex: 1, fontSize: 13 }}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Research participation</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.5 }}>
              Optional. If enabled, your anonymised records may be included in aggregate research
              exports. You can withdraw at any time.
            </div>
          </div>
          <button className={`pill ${consent.research ? "selected" : ""}`} onClick={() => setResearchConsent(!consent.research)}>
            {consent.research ? "Consented" : "Off"}
          </button>
        </div>

        <button className="card card-hover" style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left", cursor: "pointer", border: "1px solid var(--card-border)" }} onClick={exportMyData} disabled={busy}>
          <FileJson size={20} color="var(--primary)" />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>Export my data</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Download all your logs, assessments and profile as JSON.</div>
          </div>
          <Download size={16} color="var(--text-faint)" />
        </button>

        <button className="card card-hover" style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left", cursor: "pointer", border: "1px solid rgba(220,38,38,0.2)" }} onClick={deleteAccount}>
          <Trash2 size={20} color="var(--red)" />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: "var(--red)" }}>Delete account & data</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Sign out and remove local data. Cloud deletion is documented in README.</div>
          </div>
        </button>
      </div>

      {/* Admin */}
      {role === "admin" || role === "researcher" ? (
        <>
          <div className="section-title">Research</div>
          <div style={{ padding: "0 20px" }}>
            <button className="card card-hover" style={{ width: "100%", textAlign: "left", cursor: "pointer" }} onClick={() => onNavigate?.("admin")}>
              <div style={{ fontSize: 14, fontWeight: 700 }}>Researcher dashboard</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Aggregate stats, data completeness, exports.</div>
            </button>
          </div>
        </>
      ) : null}

      <div style={{ padding: "20px", fontSize: 11, color: "var(--text-faint)", lineHeight: 1.6 }}>
        Circadian Health & Lifestyle Intelligence Platform · data stored in Firebase Firestore under
        your account · all calculations are transparent and reproducible · not a medical device.
        <div style={{ marginTop: 6 }}>v{APP_VERSION} · {APP_RELEASE}</div>
      </div>
    </div>
  );
}
