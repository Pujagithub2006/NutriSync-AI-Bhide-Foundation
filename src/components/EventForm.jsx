// ─── EventForm.jsx ───────────────────────────────────────────
// Universal modal for logging any tracked event type.
// Used by quick actions, voice parsing confirmation, and manual entry.
import { useState, useEffect } from "react";
import { X } from "lucide-react";

export const EVENT_META = {
  meal: { label: "Meal / snack", icon: "🍽️", hasNutrition: true },
  water: { label: "Water", icon: "💧" },
  sleep: { label: "Sleep", icon: "😴" },
  exercise: { label: "Exercise", icon: "🏃" },
  steps: { label: "Steps", icon: "👟" },
  medication: { label: "Medication", icon: "💊" },
  supplement: { label: "Supplement", icon: "🌿" },
  light: { label: "Natural light", icon: "☀️" },
  screen: { label: "Screen time", icon: "📱" },
  mood: { label: "Mood", icon: "🙂" },
  energy: { label: "Energy", icon: "⚡" },
  vitals: { label: "Measurement", icon: "❤️" },
  note: { label: "Note", icon: "📝" },
};

function toLocalInput(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInput(v) {
  return v ? new Date(v).getTime() : Date.now();
}

export default function EventForm({
  uid,
  initial,          // partial event to prefill (voice/photo/quick action)
  onSave,           // async (eventInput) => void
  onClose,
  source = "manual",
}) {
  const type = initial?.type || "meal";
  const meta = EVENT_META[type] || EVENT_META.note;

  const [form, setForm] = useState(() => {
    const ts = initial?.timestamp ?? Date.now();
    return {
      name: initial?.details?.name || initial?.details?.food || "",
      timestamp: toLocalInput(ts),
      endTime: initial?.endTime ? toLocalInput(initial.endTime) : "",
      calories: initial?.details?.calories ?? "",
      protein: initial?.details?.protein ?? "",
      carbs: initial?.details?.carbs ?? "",
      fat: initial?.details?.fat ?? "",
      fibre: initial?.details?.fibre ?? "",
      mealType: initial?.details?.mealType || "Snack",
      ml: initial?.details?.ml ?? (type === "water" ? 250 : ""),
      durationMin: initial?.details?.durationMin ?? "",
      intensity: initial?.details?.intensity || "moderate",
      steps: initial?.details?.steps ?? "",
      dose: initial?.details?.dose || "",
      taken: initial?.details?.taken !== false,
      kind: initial?.details?.kind || (type === "light" ? "natural" : "screen"),
      hours: initial?.details?.hours ?? "",
      minutes: initial?.details?.minutes ?? initial?.details?.durationMin ?? "",
      score: initial?.details?.score ?? "",
      quality: initial?.details?.quality ?? "",
      awakenings: initial?.details?.awakenings ?? "",
      nap: !!initial?.details?.nap,
      measurementType: initial?.details?.measurementType || "",
      value: initial?.details?.value ?? "",
      unit: initial?.details?.unit || "",
      notes: initial?.details?.notes || "",
    };
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  async function handleSave() {
    setError("");
    const ts = fromLocalInput(form.timestamp);
    const endTs = form.endTime ? fromLocalInput(form.endTime) : null;
    const details = {};

    if (type === "meal") {
      if (!form.name.trim()) { setError("Please enter what you ate."); return; }
      details.name = form.name.trim();
      details.mealType = form.mealType;
      details.calories = Number(form.calories) || 0;
      details.protein = Number(form.protein) || 0;
      details.carbs = Number(form.carbs) || 0;
      details.fat = Number(form.fat) || 0;
      details.fibre = Number(form.fibre) || 0;
      details.source = initial?.details?.nutritionSource || "manual";
      if (initial?.details?.imageRef) details.imageRef = initial.details.imageRef;
    } else if (type === "water") {
      details.ml = Number(form.ml) || 250;
    } else if (type === "exercise") {
      details.name = form.name || "Exercise";
      details.durationMin = Number(form.durationMin) || (endTs ? (endTs - ts) / 60000 : 30);
      details.intensity = form.intensity;
      details.endTime = endTs;
    } else if (type === "steps") {
      details.steps = Number(form.steps) || 0;
    } else if (type === "medication" || type === "supplement") {
      details.name = form.name || (type === "medication" ? "Medication" : "Supplement");
      details.dose = form.dose;
      details.taken = form.taken;
      details.schedule = initial?.details?.schedule || "";
    } else if (type === "light" || type === "screen") {
      details.kind = form.kind;
      if (type === "light") {
        details.hours = Number(form.hours) || 0;
        details.morning = minutesOf(ts) < 10 * 60;
      } else {
        details.minutes = Number(form.minutes) || 0;
        details.evening = minutesOf(ts) >= 19 * 60;
      }
    } else if (type === "mood" || type === "energy") {
      const score = Number(form.score);
      if (!score) { setError("Please pick a score."); return; }
      details.score = score;
      details.scale = "1-5";
    } else if (type === "sleep") {
      // Sleep uses timestamp=bedtime/onset, endTime=wake.
      details.quality = form.quality ? Number(form.quality) : null;
      details.awakenings = form.awakenings ? Number(form.awakenings) : null;
      details.nap = form.nap;
      details.durationMin = endTs ? (endTs - ts) / 60000 : null;
    } else if (type === "vitals") {
      details.measurementType = form.measurementType;
      details.value = Number(form.value);
      details.unit = form.unit;
      if (form.value === "" || isNaN(details.value)) { setError("Enter a numeric value."); return; }
    } else {
      details.text = form.notes || form.name;
    }
    if (form.notes && type !== "note") details.notes = form.notes;

    setSaving(true);
    try {
      await onSave({
        type,
        timestamp: ts,
        endTime: endTs,
        details,
        source,
        confirmed: true,
      });
      onClose?.();
    } catch (e) {
      setError("Could not save: " + e.message);
      setSaving(false);
    }
  }

  function minutesOf(ms) {
    const d = new Date(ms);
    return d.getHours() * 60 + d.getMinutes();
  }

  const inputStyle = { marginBottom: 12 };
  const MEALS = ["Breakfast", "Lunch", "Dinner", "Snack"];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 17, color: "var(--primary-dark)" }}>
            {meta.icon} {meta.label}
            {source !== "manual" && (
              <span className="badge badge-blue" style={{ marginLeft: 8 }}>via {source}</span>
            )}
          </div>
          <button className="btn-ghost" style={{ padding: "6px 10px" }} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* Name fields for named events */}
        {["meal", "exercise", "medication", "supplement", "note"].includes(type) && (
          <div className="input-group" style={inputStyle}>
            <label className="input-label">
              {type === "meal" ? "Food / meal" : type === "note" ? "Note" : "Name"}
            </label>
            <input
              className="input-field"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder={
                type === "meal" ? "e.g. 2 chapatis, dal, rice" :
                type === "exercise" ? "e.g. Walking, Yoga" :
                type === "medication" ? "e.g. Metformin" :
                "Describe…"
              }
            />
          </div>
        )}

        {/* Date & time */}
        <div style={{ display: "grid", gridTemplateColumns: type === "sleep" ? "1fr" : "1fr 1fr", gap: 10 }}>
          <div className="input-group" style={inputStyle}>
            <label className="input-label">{type === "sleep" ? "Bedtime / start" : "Date & time"}</label>
            <input className="input-field" type="datetime-local" value={form.timestamp} onChange={(e) => set("timestamp", e.target.value)} />
          </div>
          {["exercise", "sleep"].includes(type) && (
            <div className="input-group" style={inputStyle}>
              <label className="input-label">{type === "sleep" ? "Wake time" : "End time (optional)"}</label>
              <input className="input-field" type="datetime-local" value={form.endTime} onChange={(e) => set("endTime", e.target.value)} />
            </div>
          )}
        </div>

        {/* Type-specific fields */}
        {type === "meal" && (
          <>
            <div className="input-group" style={inputStyle}>
              <label className="input-label">Meal</label>
              <div className="chip-row">
                {MEALS.map((m) => (
                  <button key={m} type="button" className={`pill ${form.mealType === m ? "selected" : ""}`} onClick={() => set("mealType", m)}>{m}</button>
                ))}
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
              {[["calories", "kcal"], ["protein", "protein g"], ["carbs", "carbs g"], ["fat", "fat g"], ["fibre", "fibre g"]].map(([k, lbl]) => (
                <div className="input-group" key={k} style={{ marginBottom: 8 }}>
                  <label className="input-label" style={{ fontSize: 9 }}>{lbl}</label>
                  <input className="input-field" type="number" min="0" value={form[k]} onChange={(e) => set(k, e.target.value)} placeholder="0" />
                </div>
              ))}
            </div>
            <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: -4, marginBottom: 8 }}>
              Nutrition estimates are approximate — correct them if needed.
            </div>
          </>
        )}

        {type === "water" && (
          <div className="input-group" style={inputStyle}>
            <label className="input-label">Amount (ml)</label>
            <input className="input-field" type="number" min="0" value={form.ml} onChange={(e) => set("ml", e.target.value)} />
            <div className="chip-row" style={{ marginTop: 8 }}>
              {[150, 250, 300, 500, 750].map((v) => (
                <button key={v} type="button" className={`pill ${Number(form.ml) === v ? "selected" : ""}`} onClick={() => set("ml", v)}>{v} ml</button>
              ))}
            </div>
          </div>
        )}

        {type === "exercise" && (
          <>
            {!form.endTime && (
              <div className="input-group" style={inputStyle}>
                <label className="input-label">Duration (minutes)</label>
                <input className="input-field" type="number" min="1" value={form.durationMin} onChange={(e) => set("durationMin", e.target.value)} placeholder="30" />
              </div>
            )}
            <div className="input-group" style={inputStyle}>
              <label className="input-label">Intensity</label>
              <div className="chip-row">
                {["light", "moderate", "vigorous"].map((i) => (
                  <button key={i} type="button" className={`pill ${form.intensity === i ? "selected" : ""}`} onClick={() => set("intensity", i)}>{i}</button>
                ))}
              </div>
            </div>
          </>
        )}

        {type === "steps" && (
          <div className="input-group" style={inputStyle}>
            <label className="input-label">Steps</label>
            <input className="input-field" type="number" min="0" value={form.steps} onChange={(e) => set("steps", e.target.value)} placeholder="e.g. 5000" />
          </div>
        )}

        {(type === "medication" || type === "supplement") && (
          <>
            <div className="input-group" style={inputStyle}>
              <label className="input-label">Dose (as prescribed / as taken)</label>
              <input className="input-field" value={form.dose} onChange={(e) => set("dose", e.target.value)} placeholder="e.g. 500 mg, 1 tablet" />
            </div>
            <div className="chip-row">
              <button type="button" className={`pill ${form.taken ? "selected" : ""}`} onClick={() => set("taken", true)}>Taken</button>
              <button type="button" className={`pill ${!form.taken ? "selected" : ""}`} onClick={() => set("taken", false)}>Skipped</button>
            </div>
          </>
        )}

        {type === "light" && (
          <div className="input-group" style={inputStyle}>
            <label className="input-label">Hours of natural light</label>
            <input className="input-field" type="number" min="0" max="24" step="0.5" value={form.hours} onChange={(e) => set("hours", e.target.value)} placeholder="e.g. 1.5" />
          </div>
        )}

        {type === "screen" && (
          <div className="input-group" style={inputStyle}>
            <label className="input-label">Screen time around this time (minutes)</label>
            <input className="input-field" type="number" min="0" value={form.minutes} onChange={(e) => set("minutes", e.target.value)} placeholder="e.g. 45" />
          </div>
        )}

        {(type === "mood" || type === "energy") && (
          <div className="input-group" style={inputStyle}>
            <label className="input-label">Score (1 = lowest, 5 = highest)</label>
            <div className="chip-row">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" className={`pill ${Number(form.score) === n ? "selected" : ""}`} onClick={() => set("score", n)} style={{ minWidth: 44, justifyContent: "center" }}>{n}</button>
              ))}
            </div>
          </div>
        )}

        {type === "sleep" && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div className="input-group" style={inputStyle}>
                <label className="input-label">Sleep quality</label>
                <select className="input-field" value={form.quality} onChange={(e) => set("quality", e.target.value)}>
                  <option value="">—</option>
                  {["1", "2", "3", "4", "5"].map((n) => <option key={n} value={n}>{n} / 5</option>)}
                </select>
              </div>
              <div className="input-group" style={inputStyle}>
                <label className="input-label">Night awakenings</label>
                <select className="input-field" value={form.awakenings} onChange={(e) => set("awakenings", e.target.value)}>
                  <option value="">—</option>
                  {["0", "1", "2", "3+"].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
            </div>
            <div className="chip-row">
              <button type="button" className={`pill ${form.nap ? "selected" : ""}`} onClick={() => set("nap", !form.nap)}>This was a nap</button>
            </div>
          </>
        )}

        {type === "vitals" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
            <div className="input-group" style={{ gridColumn: "1/-1", marginBottom: 4 }}>
              <label className="input-label">Measurement</label>
              <select className="input-field" value={form.measurementType} onChange={(e) => set("measurementType", e.target.value)}>
                <option value="">Select…</option>
                <option value="heart_rate">Heart rate (bpm)</option>
                <option value="blood_pressure">Blood pressure</option>
                <option value="blood_glucose">Blood glucose</option>
                <option value="spo2">SpO₂ (%)</option>
                <option value="hrv">HRV (ms)</option>
                <option value="weight">Weight (kg)</option>
                <option value="temperature">Body temperature</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="input-group" style={inputStyle}>
              <label className="input-label">Value</label>
              <input className="input-field" type="number" step="any" value={form.value} onChange={(e) => set("value", e.target.value)} placeholder="0" />
            </div>
            <div className="input-group" style={inputStyle}>
              <label className="input-label">Unit</label>
              <input className="input-field" value={form.unit} onChange={(e) => set("unit", e.target.value)} placeholder="auto" />
            </div>
          </div>
        )}

        {type === "note" && (
          <div className="input-group" style={inputStyle}>
            <label className="input-label">Text</label>
            <textarea className="input-field" rows={3} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Anything worth remembering…" />
          </div>
        )}

        {/* Notes for other types */}
        {!["note", "meal"].includes(type) && (
          <div className="input-group" style={inputStyle}>
            <label className="input-label">Notes (optional)</label>
            <input className="input-field" value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Add context…" />
          </div>
        )}

        {error && (
          <div style={{ background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.25)", borderRadius: 10, padding: "10px 12px", fontSize: 12, color: "var(--red)", marginBottom: 12 }}>
            {error}
          </div>
        )}

        <button className="btn-primary" onClick={handleSave} disabled={saving}>
          {saving ? "Saving…" : "Save entry"}
        </button>
      </div>
    </div>
  );
}
