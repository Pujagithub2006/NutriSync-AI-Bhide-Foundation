// ─── AIScreen.jsx ─────────────────────────────────────────────
import { useState } from "react";
import { API_BASE_URL } from "../config";
import { storage } from "../utils/storage";
import {
  calculateHealthScore,
  getHealthTier,
  calculateGlycemicImpact,
} from "../utils/healthScore";

const MEAL_TIMES = ["Breakfast", "Lunch", "Dinner", "Snack"];
const EMOJIS = [
  "🥗",
  "🍱",
  "🥙",
  "🫙",
  "🍳",
  "🥘",
  "🫕",
  "🥣",
  "🍛",
  "🥩",
  "🐟",
  "🥦",
];

function getMealTime() {
  const h = new Date().getHours();
  if (h < 10) return "Breakfast";
  if (h < 14) return "Lunch";
  if (h < 18) return "Snack";
  return "Dinner";
}

function parseVitals(raw) {
  if (!raw)
    return {
      hr: 72,
      spo2: 98,
      hrv: 55,
      steps: 0,
      stress: "Low",
      activity: "Moderate",
    };
  return {
    ...raw,
    hr: parseFloat(raw?.hr) || 75,
    spo2: parseFloat(raw?.spo2) || 98,
    hrv: parseFloat(raw?.hrv) || 60,
    steps: parseInt(raw?.steps) || 0,
    stress: raw?.stress || "Low",
    activity: raw?.activity || "Moderate",
  };
}

function TypingDots() {
  return (
    <div
      style={{
        display: "flex",
        gap: 6,
        padding: "12px 0",
        alignItems: "center",
      }}
    >
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            background: "var(--accent)",
            animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
          }}
        />
      ))}
      <span style={{ fontSize: 12, color: "var(--text-muted)", marginLeft: 6 }}>
        NutriSync AI is thinking…
      </span>
    </div>
  );
}

function HealthScoreCard({ healthData }) {
  const { percentage, tier, breakdown = [], weights = {} } = healthData;
  const [showBreakdown, setShowBreakdown] = useState(true);

  return (
    <div style={{ margin: "14px 24px 0" }} className="animate-up">
      <div
        style={{
          background: `linear-gradient(135deg,${tier.color}18,${tier.color}08)`,
          borderRadius: 20,
          border: `1px solid ${tier.color}40`,
          padding: 18,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginBottom: 16,
          }}
        >
          <div>
            <div
              style={{
                fontSize: 10,
                fontFamily: "var(--font-head)",
                fontWeight: 700,
                color: "var(--text-muted)",
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                marginBottom: 4,
              }}
            >
              Health Score · 10 Parameters
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
              <div
                style={{
                  fontSize: 48,
                  fontFamily: "var(--font-head)",
                  fontWeight: 800,
                  color: tier.color,
                  lineHeight: 1,
                }}
              >
                {percentage}
              </div>
              <div
                style={{
                  fontSize: 18,
                  color: "var(--text-muted)",
                  fontFamily: "var(--font-head)",
                  fontWeight: 700,
                }}
              >
                /100
              </div>
            </div>
            <div
              style={{
                fontSize: 14,
                fontFamily: "var(--font-head)",
                fontWeight: 700,
                color: tier.color,
                marginTop: 4,
              }}
            >
              {tier.icon} {tier.label}
            </div>
            <div
              style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}
            >
              {tier.description}
            </div>
          </div>

          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: "50%",
              background: `conic-gradient(${tier.color} ${percentage}%, var(--surface2) 0)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: "50%",
                background: "var(--bg)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 20,
              }}
            >
              {tier.icon}
            </div>
          </div>
        </div>

        {/* Top 5 Mini Bars */}
        <div style={{ display: "flex", gap: 6, marginBottom: 16 }}>
          {breakdown.slice(0, 5).map((item, idx) => (
            <div
              key={idx}
              style={{
                flex: 1,
                background: "var(--surface2)",
                borderRadius: 6,
                height: 24,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderBottom: `2px solid ${item.color}`,
              }}
            >
              <span style={{ fontSize: 12 }}>{item.icon}</span>
            </div>
          ))}
        </div>

        <div
          onClick={() => setShowBreakdown(!showBreakdown)}
          style={{
            textAlign: "center",
            fontSize: 12,
            color: "var(--text-muted)",
            cursor: "pointer",
            fontWeight: 600,
            marginBottom: 12,
          }}
        >
          {showBreakdown ? "Hide breakdown ▲" : "Show breakdown ▼"}
        </div>

        {showBreakdown && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {breakdown.map((item, idx) => (
              <div
                key={idx}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontSize: 12,
                }}
              >
                <div
                  style={{
                    width: 140,
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <span>{item.icon}</span>{" "}
                  <span style={{ color: "var(--text)" }}>{item.label}</span>
                </div>
                <div
                  style={{
                    flex: 1,
                    height: 6,
                    background: "var(--surface2)",
                    borderRadius: 3,
                    margin: "0 12px",
                  }}
                >
                  <div
                    style={{
                      width: `${item.score}%`,
                      height: "100%",
                      background: item.color,
                      borderRadius: 3,
                    }}
                  />
                </div>
                <div
                  style={{
                    width: 30,
                    fontWeight: 700,
                    color: item.color,
                    textAlign: "right",
                  }}
                >
                  {item.score}
                </div>
                <div
                  style={{
                    width: 30,
                    color: "var(--text-muted)",
                    fontSize: 10,
                    textAlign: "right",
                  }}
                >
                  w:{item.weight}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AIScreen({ vitals: rawVitals }) {
  const [mealType, setMealType] = useState(getMealTime());
  const [loading, setLoading] = useState(false);
  const [loadingFullDay, setLoadingFullDay] = useState(false);
  const [meals, setMeals] = useState([]);
  const [error, setError] = useState("");
  const [logged, setLogged] = useState([]);
  const [healthData, setHealthData] = useState(null);
  const [fullDayPlan, setFullDayPlan] = useState(null);

  const vitals = parseVitals(rawVitals);
  const profile = storage.getProfile() || {
    diseases: [],
    allergies: [],
    goal: "balance",
  };
  const diary = storage.getDiary() || [];

  async function generate() {
    setLoading(true);
    setMeals([]);
    setFullDayPlan(null);
    setError("");

    const { percentage, breakdown, weights } = calculateHealthScore(
      profile,
      vitals,
      diary,
    );
    const tier = getHealthTier(percentage);
    setHealthData({ percentage, tier, breakdown, weights });

    try {
      const res = await fetch(`${API_BASE_URL}/api/generate-meals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userProfile: profile, vitals, mealType }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      const mealsWithImages = await Promise.all(
        data.map(async (meal) => {
          try {
            const imgRes = await fetch(
              `${API_BASE_URL}/api/food-image?query=${encodeURIComponent(meal.name)}`,
            );
            const imgData = await imgRes.json();
            return { ...meal, foodImage: imgData.image };
          } catch {
            return { ...meal, foodImage: null };
          }
        }),
      );
      setMeals(mealsWithImages);
    } catch (e) {
      console.error("Generation error:", e);
      setError(`AI Service Error: ${e.message}. Please try again.`);
    }
    setLoading(false);
  }

  async function generateFullDayPlan() {
    setLoadingFullDay(true);
    setFullDayPlan(null);
    setMeals([]);
    setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/full-day-plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userProfile: profile, vitals: vitals }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || `Request failed (${response.status})`);
      }
      if (
        !data ||
        !["breakfast", "lunch", "snack", "dinner"].every(
          (key) => data[key]?.name,
        )
      ) {
        throw new Error("The server returned an incomplete meal plan.");
      }
      setFullDayPlan(data);
    } catch (error) {
      console.error("Full day plan error:", error);
      setError(
        `Failed to generate full day plan: ${error.message || "Please try again."}`,
      );
    } finally {
      setLoadingFullDay(false);
    }
  }

  function logMeal(meal) {
    const user = storage.getUser();
    storage.addMeal(user?.uid, { ...meal, mealType });
    setLogged((l) => [...l, meal.name]);
  }

  const giColor = (v) =>
    v === "Low"
      ? "var(--accent2)"
      : v === "Medium"
        ? "var(--orange)"
        : "var(--red)";

  return (
    <div className="screen">
      <div style={{ padding: "48px 24px 0" }}>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            background: "rgba(37,99,235,0.1)",
            border: "1px solid rgba(37,99,235,0.2)",
            borderRadius: 100,
            padding: "5px 12px",
            marginBottom: 12,
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: "var(--accent)",
              display: "inline-block",
              animation: "pulseDot 1.4s infinite",
            }}
          />
          <span
            style={{
              fontSize: 10,
              fontFamily: "var(--font-head)",
              fontWeight: 700,
              color: "var(--accent)",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            AI Nutritionist
          </span>
        </div>
        <div
          style={{
            fontSize: 24,
            fontFamily: "var(--font-head)",
            fontWeight: 800,
            lineHeight: 1.15,
          }}
        >
          Top 5 Meals for
          <br />
          <span style={{ color: "var(--accent)" }}>your body, right now</span>
        </div>
        <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 6 }}>
          Personalized by your health profile
        </div>
      </div>

      <div
        style={{
          margin: "14px 24px 0",
          padding: "12px 14px",
          background: "var(--surface)",
          borderRadius: 16,
          border: "1px solid var(--card-border)",
          display: "flex",
          gap: 6,
          flexWrap: "wrap",
        }}
      >
        <div className="pill selected">❤️ {Math.round(vitals.hr)} BPM</div>
        <div className="pill selected">🫁 SpO₂ {vitals.spo2.toFixed(1)}%</div>
        <div className="pill">🧠 {vitals.stress} stress</div>
        {vitals.simulated && <div className="pill">🧪 simulated vitals</div>}
      </div>

      <div style={{ margin: "14px 24px 0", display: "flex", gap: 8 }}>
        {MEAL_TIMES.map((t) => (
          <div
            key={t}
            onClick={() => {
              setMealType(t);
              setMeals([]);
              setFullDayPlan(null);
            }}
            style={{
              flex: 1,
              padding: "10px 4px",
              borderRadius: 14,
              textAlign: "center",
              border: `1px solid ${mealType === t ? "rgba(37,99,235,0.5)" : "var(--card-border)"}`,
              background:
                mealType === t ? "rgba(37,99,235,0.1)" : "var(--surface)",
              color: mealType === t ? "var(--accent)" : "var(--text-muted)",
              fontFamily: "var(--font-head)",
              fontWeight: 700,
              fontSize: 10,
              cursor: "pointer",
              transition: "all 0.2s",
              textTransform: "uppercase",
            }}
          >
            {t}
          </div>
        ))}
      </div>

      <div style={{ margin: "14px 24px 0" }}>
        <button
          className="btn-primary"
          onClick={generate}
          disabled={loading || loadingFullDay}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
          }}
        >
          {loading ? (
            <>
              <div className="spinner" /> Finding meals…
            </>
          ) : (
            "✦ Generate My Plan"
          )}
        </button>
      </div>

      <div style={{ margin: "10px 24px 0" }}>
        <button
          className="btn-outline"
          onClick={generateFullDayPlan}
          disabled={loadingFullDay || loading}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            width: "100%",
          }}
        >
          {loadingFullDay ? (
            <>
              <div className="spinner" /> Creating full day plan…
            </>
          ) : (
            "🗓️ Get Full Day Meal Plan"
          )}
        </button>
      </div>

      {(loading || loadingFullDay) && (
        <div style={{ padding: "0 24px" }}>
          <TypingDots />
        </div>
      )}

      {error && (
        <div
          style={{
            margin: "14px 24px 0",
            background: "rgba(255,94,94,0.08)",
            border: "1px solid rgba(255,94,94,0.25)",
            borderRadius: 14,
            padding: "12px 16px",
            fontSize: 12,
            color: "var(--red)",
          }}
        >
          ⚠️ {error}
        </div>
      )}

      {healthData && <HealthScoreCard healthData={healthData} />}

      {fullDayPlan && (
        <div style={{ margin: "14px 24px 0" }}>
          <div
            style={{
              background: "var(--surface)",
              border: "1px solid var(--card-border)",
              borderRadius: 20,
              padding: 16,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 14,
              }}
            >
              <div>
                <div
                  style={{
                    color: "var(--accent)",
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: "0.1em",
                    textTransform: "uppercase",
                  }}
                >
                  Your personalized plan
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-head)",
                    fontSize: 18,
                    fontWeight: 800,
                    marginTop: 3,
                  }}
                >
                  Full Day Meal Plan
                </div>
              </div>
              <span style={{ fontSize: 22 }}>🗓️</span>
            </div>

            {[
              { key: "breakfast", label: "Breakfast" },
              { key: "lunch", label: "Lunch" },
              { key: "snack", label: "Snack" },
              { key: "dinner", label: "Dinner" },
            ].map(({ key, label }) => {
              const meal = fullDayPlan[key];
              return (
                <div
                  key={key}
                  style={{
                    background: "var(--surface2)",
                    borderRadius: 14,
                    padding: 12,
                    marginTop: 10,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <span style={{ fontSize: 24 }}>
                      {meal.emoji || "🍽️"}
                    </span>
                    <div>
                      <div
                        style={{
                          color: "var(--text-muted)",
                          fontSize: 10,
                          fontWeight: 700,
                          textTransform: "uppercase",
                        }}
                      >
                        {label}
                      </div>
                      <div
                        style={{
                          fontFamily: "var(--font-head)",
                          fontSize: 14,
                          fontWeight: 800,
                        }}
                      >
                        {meal.name}
                      </div>
                    </div>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 6,
                      marginTop: 10,
                    }}
                  >
                    {[
                      { label: "Calories", value: `${meal.kcal ?? "—"} kcal` },
                      { label: "Protein", value: `${meal.protein ?? "—"} g` },
                      { label: "Carbs", value: `${meal.carbs ?? "—"} g` },
                      { label: "Fat", value: `${meal.fat ?? "—"} g` },
                      { label: "GI", value: meal.gi || "—" },
                    ].map((item) => (
                      <span
                        key={item.label}
                        style={{
                          background: "var(--surface)",
                          borderRadius: 8,
                          color: "var(--text-muted)",
                          fontSize: 10,
                          padding: "5px 7px",
                        }}
                      >
                        <strong style={{ color: "var(--text)" }}>
                          {item.value}
                        </strong>{" "}
                        {item.label}
                      </span>
                    ))}
                  </div>
                  {meal.reason && (
                    <div
                      style={{
                        color: "var(--text-muted)",
                        fontSize: 11,
                        lineHeight: 1.5,
                        marginTop: 9,
                      }}
                    >
                      {meal.reason}
                    </div>
                  )}
                </div>
              );
            })}

            {fullDayPlan.hydration && (
              <div
                style={{
                  background: "rgba(91,192,255,0.08)",
                  borderLeft: "3px solid #5bc0ff",
                  borderRadius: 10,
                  marginTop: 12,
                  padding: 12,
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 800 }}>
                  💧 Hydration · {fullDayPlan.hydration.target}
                </div>
                <div
                  style={{
                    color: "var(--text-muted)",
                    fontSize: 11,
                    marginTop: 4,
                  }}
                >
                  {fullDayPlan.hydration.tip}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {meals.length > 0 && !fullDayPlan && (
        <div
          style={{
            padding: "16px 24px 8px",
            fontSize: 11,
            fontFamily: "var(--font-head)",
            fontWeight: 700,
            color: "var(--text-muted)",
            textTransform: "uppercase",
            letterSpacing: "0.1em",
          }}
        >
          🍽️ Top {mealType} Options
        </div>
      )}

      {meals.map((meal, i) => {
        if (fullDayPlan) return null;
        const isLogged = logged.includes(meal.name);
        const scoreColor =
          meal.score >= 80
            ? "var(--accent2)"
            : meal.score >= 60
              ? "var(--accent)"
              : "var(--orange)";

        // Calculate Glycemic Impact for this specific meal based on user profile
        const giData = calculateGlycemicImpact(meal, vitals, profile);

        return (
          <div
            key={i}
            className="animate-up"
            style={{
              margin: "0 24px 14px",
              background: "var(--surface)",
              borderRadius: 20,
              border: `1px solid ${i === 0 ? "var(--accent)" : "var(--card-border)"}`,
              overflow: "hidden",
              animationDelay: `${i * 0.08}s`,
            }}
          >
            <div
              style={{
                padding: "16px 18px 0",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 10,
                    fontFamily: "var(--font-head)",
                    fontWeight: 700,
                    color: "var(--accent)",
                    textTransform: "uppercase",
                    letterSpacing: "0.1em",
                    marginBottom: 3,
                  }}
                >
                  Option {i + 1}
                </div>
                <div
                  style={{
                    fontSize: 18,
                    fontFamily: "var(--font-head)",
                    fontWeight: 800,
                    lineHeight: 1.2,
                  }}
                >
                  {meal.name}
                </div>
              </div>
              <div
                style={{
                  textAlign: "right",
                  background: "var(--surface2)",
                  padding: "6px 10px",
                  borderRadius: 12,
                  border: `1px solid ${scoreColor}40`,
                }}
              >
                <div
                  style={{
                    fontSize: 22,
                    fontFamily: "var(--font-head)",
                    fontWeight: 800,
                    color: scoreColor,
                    lineHeight: 1,
                  }}
                >
                  {meal.score}
                </div>
                <div
                  style={{
                    fontSize: 8,
                    color: scoreColor,
                    textTransform: "uppercase",
                    fontWeight: 700,
                  }}
                >
                  {meal.scoreLabel}
                </div>
              </div>
            </div>

            <div style={{ padding: "12px 18px 18px" }}>
              {meal.foodImage ? (
                <div
                  style={{
                    width: "100%",
                    height: 140,
                    borderRadius: 14,
                    overflow: "hidden",
                    marginBottom: 12,
                  }}
                >
                  <img
                    src={meal.foodImage}
                    alt={meal.name}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                  />
                </div>
              ) : (
                <div
                  style={{
                    width: "100%",
                    height: 100,
                    borderRadius: 14,
                    background: "var(--surface2)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 40,
                    marginBottom: 12,
                  }}
                >
                  {meal.emoji || EMOJIS[i % EMOJIS.length]}
                </div>
              )}

              {/* GLYCEMIC IMPACT PANEL (MATCHES SCREENSHOT) */}
              <div
                style={{
                  background: "var(--surface2)",
                  borderRadius: 16,
                  padding: 14,
                  marginBottom: 14,
                  border: `1px solid ${giData.color}40`,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 8,
                  }}
                >
                  <div
                    style={{
                      fontSize: 10,
                      fontFamily: "var(--font-head)",
                      fontWeight: 700,
                      color: "var(--text-muted)",
                      textTransform: "uppercase",
                      letterSpacing: "0.08em",
                    }}
                  >
                    Glycemic Impact
                  </div>
                  <div
                    style={{ display: "flex", alignItems: "baseline", gap: 4 }}
                  >
                    <div
                      style={{
                        fontSize: 24,
                        fontFamily: "var(--font-head)",
                        fontWeight: 800,
                        color: giData.color,
                        lineHeight: 1,
                      }}
                    >
                      {giData.score}
                    </div>
                    <div style={{ fontSize: 10, color: "var(--text-muted)" }}>
                      /100
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: giData.color,
                    marginBottom: 8,
                  }}
                >
                  {giData.icon} {giData.label}
                </div>

                <div
                  style={{
                    height: 6,
                    background: "var(--surface)",
                    borderRadius: 3,
                    overflow: "hidden",
                    marginBottom: 12,
                  }}
                >
                  <div
                    style={{
                      width: `${giData.score}%`,
                      height: "100%",
                      background: giData.color,
                      borderRadius: 3,
                    }}
                  />
                </div>

                <div
                  style={{ display: "flex", flexDirection: "column", gap: 6 }}
                >
                  {giData.breakdown.slice(0, 4).map((factor, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 8,
                      }}
                    >
                      <div
                        style={{
                          fontSize: 10,
                          fontWeight: 800,
                          color: factor.positive
                            ? "var(--accent2)"
                            : "var(--red)",
                          background: factor.positive
                            ? "rgba(13,148,136,0.1)"
                            : "rgba(255,94,94,0.1)",
                          padding: "2px 6px",
                          borderRadius: 4,
                          minWidth: 28,
                          textAlign: "center",
                        }}
                      >
                        {factor.value}
                      </div>
                      <div>
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            color: "var(--text)",
                          }}
                        >
                          {factor.label}
                        </div>
                        <div
                          style={{ fontSize: 10, color: "var(--text-muted)" }}
                        >
                          {factor.reason}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  marginBottom: 14,
                }}
              >
                <div
                  style={{
                    background: "rgba(13,148,136,0.05)",
                    padding: 10,
                    borderRadius: 10,
                    borderLeft: "2px solid var(--accent2)",
                  }}
                >
                  <div
                    style={{
                      fontSize: 10,
                      fontFamily: "var(--font-head)",
                      fontWeight: 700,
                      color: "var(--accent2)",
                      marginBottom: 4,
                    }}
                  >
                    ✅ WHY CHOOSE
                  </div>
                  <ul
                    style={{
                      margin: 0,
                      paddingLeft: 16,
                      fontSize: 11,
                      color: "var(--text)",
                      lineHeight: 1.5,
                    }}
                  >
                    {meal.whyChoose?.map((reason, rIdx) => (
                      <li key={rIdx}>{reason}</li>
                    ))}
                  </ul>
                </div>

                <div
                  style={{
                    background: "rgba(255,179,71,0.05)",
                    padding: 10,
                    borderRadius: 10,
                    borderLeft: "2px solid var(--orange)",
                  }}
                >
                  <div
                    style={{
                      fontSize: 10,
                      fontFamily: "var(--font-head)",
                      fontWeight: 700,
                      color: "var(--orange)",
                      marginBottom: 4,
                    }}
                  >
                    ⚠️ WATCH OUT FOR
                  </div>
                  <ul
                    style={{
                      margin: 0,
                      paddingLeft: 16,
                      fontSize: 11,
                      color: "var(--text-muted)",
                      lineHeight: 1.5,
                    }}
                  >
                    {meal.watchOut?.map((reason, rIdx) => (
                      <li key={rIdx}>{reason}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div style={{ display: "flex", gap: 5, marginBottom: 16 }}>
                {[
                  { label: "Cal", val: meal.kcal, color: "var(--accent)" },
                  {
                    label: "Protein",
                    val: `${meal.protein}g`,
                    color: "var(--accent2)",
                  },
                  {
                    label: "Carbs",
                    val: `${meal.carbs}g`,
                    color: "var(--accent)",
                  },
                  { label: "Fat", val: `${meal.fat}g`, color: "var(--orange)" },
                  { label: "GI", val: meal.gi, color: giColor(meal.gi) },
                ].map((m) => (
                  <div
                    key={m.label}
                    style={{
                      flex: 1,
                      background: "var(--surface2)",
                      borderRadius: 10,
                      padding: "8px 4px",
                      textAlign: "center",
                    }}
                  >
                    <div
                      style={{
                        fontSize: 7,
                        color: "var(--text-muted)",
                        fontFamily: "var(--font-head)",
                        fontWeight: 700,
                        textTransform: "uppercase",
                      }}
                    >
                      {m.label}
                    </div>
                    <div
                      style={{
                        fontSize: 13,
                        fontFamily: "var(--font-head)",
                        fontWeight: 800,
                        color: m.color,
                        marginTop: 2,
                      }}
                    >
                      {m.val}
                    </div>
                  </div>
                ))}
              </div>

              {meal.ingredients && (
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 5,
                    marginBottom: 16,
                  }}
                >
                  {meal.ingredients.map((ing) => (
                    <div
                      key={ing}
                      style={{
                        fontSize: 10,
                        background: "var(--surface2)",
                        border: "1px solid var(--card-border)",
                        borderRadius: 100,
                        padding: "3px 9px",
                        color: "var(--text-muted)",
                      }}
                    >
                      {ing}
                    </div>
                  ))}
                </div>
              )}

              <button
                onClick={() => !isLogged && logMeal(meal)}
                disabled={isLogged}
                style={{
                  width: "100%",
                  padding: "12px",
                  borderRadius: 14,
                  border: "none",
                  background: isLogged
                    ? "rgba(37,99,235,0.1)"
                    : "linear-gradient(135deg,var(--accent),var(--accent2))",
                  color: isLogged ? "var(--accent)" : "var(--bg)",
                  fontFamily: "var(--font-head)",
                  fontWeight: 800,
                  fontSize: 13,
                  cursor: isLogged ? "default" : "pointer",
                  transition: "all 0.2s",
                }}
              >
                {isLogged ? "✓ Added to Diary" : `+ Log as ${mealType}`}
              </button>
            </div>
          </div>
        );
      })}
      <div style={{ height: 20 }} />
    </div>
  );
}
