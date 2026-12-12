// ─── MealPhotoModal.jsx ──────────────────────────────────────
// Food photo logging: capture/upload → AI recognition →
// nutrition lookup → user review → save as timestamped meal event.
import { useRef, useState } from "react";
import { Camera, Upload, X } from "lucide-react";
import { API_BASE_URL } from "../config";
import EventForm from "./EventForm";

async function compressImage(file) {
  if (file.size < 350 * 1024 || typeof createImageBitmap !== "function") return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.8));
    return blob ? new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

export default function MealPhotoModal({ uid, onClose, onSaved }) {
  const [phase, setPhase] = useState("pick"); // pick|scanning|review|error
  const [preview, setPreview] = useState(null);
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const cameraRef = useRef(null);
  const uploadRef = useRef(null);

  function pickFile(f) {
    if (!f) return;
    setFile(f);
    const reader = new FileReader();
    reader.onloadend = () => setPreview(reader.result);
    reader.readAsDataURL(f);
    scan(f);
  }

  async function scan(f) {
    setPhase("scanning");
    setError("");
    try {
      const fd = new FormData();
      fd.append("image", await compressImage(f));
      const res = await fetch(`${API_BASE_URL}/api/scan-food`, { method: "POST", body: fd });
      const data = await res.json();
      if (data.success && data.foodName && data.foodName !== "unknown") {
        setResult(data);
        setPhase("review");
      } else {
        setError(data.error || "Couldn't identify food in this photo. Try a clearer shot or search manually.");
        setPhase("error");
      }
    } catch (e) {
      setError("Scan failed — check your connection. You can still log the meal manually.");
      setPhase("error");
    }
  }

  const n = result?.nutrition || {};

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 17, color: "var(--primary-dark)" }}>Log meal from photo</div>
          <button className="btn-ghost" style={{ padding: "6px 10px" }} onClick={onClose}><X size={16} /></button>
        </div>

        <input ref={cameraRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />
        <input ref={uploadRef} type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />

        {phase === "pick" && (
          <div style={{ textAlign: "center", padding: "16px 0" }}>
            <div style={{ fontSize: 40, marginBottom: 10 }}>📸</div>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>Photograph your meal</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 18, lineHeight: 1.6 }}>
              AI estimates the food and nutrition — you'll review and correct before saving.
              Portion estimates are approximate.
            </div>
            <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
              <button className="btn-primary" style={{ width: "auto", padding: "12px 22px" }} onClick={() => cameraRef.current?.click()}>
                <Camera size={15} style={{ display: "inline", verticalAlign: -2 }} /> Take photo
              </button>
              <button className="btn-outline" style={{ width: "auto", padding: "12px 22px" }} onClick={() => uploadRef.current?.click()}>
                <Upload size={15} style={{ display: "inline", verticalAlign: -2 }} /> Upload
              </button>
            </div>
          </div>
        )}

        {phase === "scanning" && (
          <div style={{ textAlign: "center", padding: "30px 0" }}>
            {preview && <img src={preview} alt="" style={{ width: "100%", maxHeight: 220, objectFit: "cover", borderRadius: 14, marginBottom: 16 }} />}
            <div className="spinner" style={{ margin: "0 auto 12px" }} />
            <div style={{ fontSize: 14, fontWeight: 600 }}>Identifying food…</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>This can take a few seconds.</div>
          </div>
        )}

        {phase === "review" && result && (
          <div>
            {preview && <img src={preview} alt="" style={{ width: "100%", maxHeight: 200, objectFit: "cover", borderRadius: 14, marginBottom: 14 }} />}
            <div className="card" style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 17 }}>{result.foodName}</div>
                {result.isGeneratedByAI && <span className="badge badge-blue">AI estimate</span>}
              </div>
              <div className="stat-grid">
                {[["kcal", n.calories, "Calories"], ["protein", n.protein, "Protein g"], ["carbs", n.carbs, "Carbs g"], ["fat", n.fat, "Fat g"], ["fibre", n.fiber ?? n.fibre, "Fibre g"]].map(([k, v, lbl]) => (
                  <div key={k} className="stat-tile" style={{ padding: "10px" }}>
                    <div className="stat-label" style={{ fontSize: 9 }}>{lbl}</div>
                    <div className="stat-value" style={{ fontSize: 16 }}>{v ?? "–"}</div>
                  </div>
                ))}
              </div>
              {n.servingSize && <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 8 }}>Serving: {n.servingSize}</div>}
              <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 6 }}>
                Estimates are approximate — correct anything that looks off.
              </div>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button className="btn-outline" style={{ flex: 1 }} onClick={() => { setPhase("pick"); setResult(null); setPreview(null); setFile(null); }}>Retake</button>
              <button className="btn-primary" style={{ flex: 1.4 }} onClick={() => setPhase("edit")}>
                Review & save
              </button>
            </div>
          </div>
        )}

        {phase === "edit" && result && (
          <EventForm
            uid={uid}
            source="photo"
            initial={{
              type: "meal",
              timestamp: Date.now(),
              details: {
                name: result.foodName,
                calories: n.calories ?? 0,
                protein: n.protein ?? 0,
                carbs: n.carbs ?? 0,
                fat: n.fat ?? 0,
                fibre: n.fiber ?? n.fibre ?? 0,
                nutritionSource: "ai-photo",
                imageRef: "local",
                mealType: guessMeal(),
              },
            }}
            onSave={async (input) => { await onSaved?.(input); onClose(); }}
            onClose={() => setPhase("review")}
          />
        )}

        {phase === "error" && (
          <div>
            <div className="card" style={{ borderLeft: "3px solid var(--red)", marginBottom: 14, fontSize: 13 }}>{error}</div>
            {preview && <img src={preview} alt="" style={{ width: "100%", maxHeight: 180, objectFit: "cover", borderRadius: 14, marginBottom: 14 }} />}
            <div style={{ display: "flex", gap: 10 }}>
              <button className="btn-outline" style={{ flex: 1 }} onClick={() => { setPhase("pick"); setPreview(null); setFile(null); }}>Try again</button>
              <button className="btn-primary" style={{ flex: 1 }} onClick={() => {
                setResult({ foodName: "", nutrition: {} });
                setPhase("edit");
              }}>Log manually</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function guessMeal() {
  const h = new Date().getHours();
  if (h >= 4 && h < 11) return "Breakfast";
  if (h >= 11 && h < 16) return "Lunch";
  if (h >= 16 && h < 21) return "Snack";
  return "Dinner";
}
