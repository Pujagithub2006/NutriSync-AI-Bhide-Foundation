// ─── healthScore.js ───────────────────────────────────────────
// Dynamic Weighted Health Score Engine
// 10 parameters, weights always redistribute to sum = 100
// + Glycemic Impact Score for each meal

// ================================================================
// PARAMETER SCORERS — each returns 0.0 to 1.0
// ================================================================

function scoreHR(hr) {
  if (hr >= 60 && hr <= 80) return 1.0;
  if (hr >= 55 && hr < 60) return 0.85;
  if (hr > 80 && hr <= 90) return 0.7;
  if (hr > 90 && hr <= 100) return 0.45;
  if (hr > 100) return 0.15;
  if (hr < 55) return 0.75;
  return 0.5;
}
function scoreSpO2(spo2) {
  if (spo2 >= 98) return 1.0;
  if (spo2 === 97) return 0.9;
  if (spo2 === 96) return 0.7;
  if (spo2 === 95) return 0.5;
  if (spo2 === 94) return 0.3;
  return 0.1;
}
function scoreHRV(hrv) {
  if (hrv >= 70) return 1.0;
  if (hrv >= 55 && hrv < 70) return 0.85;
  if (hrv >= 40 && hrv < 55) return 0.65;
  if (hrv >= 30 && hrv < 40) return 0.4;
  if (hrv < 30) return 0.2;
  return 0.5;
}
function scoreStress(stress) {
  if (stress === "Low") return 1.0;
  if (stress === "Moderate") return 0.6;
  if (stress === "High") return 0.2;
  return 0.5;
}
function scoreSteps(steps) {
  if (steps >= 10000) return 1.0;
  if (steps >= 7500) return 0.85;
  if (steps >= 5000) return 0.65;
  if (steps >= 2500) return 0.4;
  if (steps >= 1000) return 0.2;
  return 0.1;
}
function scoreBMI(bmi) {
  const b = parseFloat(bmi);
  if (b >= 18.5 && b <= 24.9) return 1.0;
  if (b >= 25.0 && b <= 27.0) return 0.75;
  if (b >= 27.1 && b <= 29.9) return 0.55;
  if (b >= 30.0 && b <= 34.9) return 0.3;
  if (b >= 35.0) return 0.1;
  if (b < 18.5) return 0.5;
  return 0.5;
}
function scoreCalories(diary, goal) {
  const todayKcal = diary.reduce((a, m) => a + (m.kcal || 0), 0);
  if (todayKcal === 0) return 0.7;
  const target = goal === "weightloss" ? 1600 : goal === "muscle" ? 2800 : 2200;
  const ratio = todayKcal / target;
  if (ratio >= 0.85 && ratio <= 1.1) return 1.0;
  if (ratio >= 0.7 && ratio < 0.85) return 0.75;
  if (ratio > 1.1 && ratio <= 1.25) return 0.6;
  if (ratio < 0.7) return 0.4;
  return 0.25;
}
function scoreMedicalRisk(diseases) {
  const count = (diseases || []).filter((d) => d !== "None").length;
  if (count === 0) return 1.0;
  if (count === 1) return 0.75;
  if (count === 2) return 0.55;
  return 0.3;
}
function scoreGoalAlignment(profile, vitals, diary) {
  const goal = profile?.goal;
  const protein = diary.reduce((a, m) => a + (m.protein || 0), 0);
  const kcal = diary.reduce((a, m) => a + (m.kcal || 0), 0);
  let score = 0.6;
  if (goal === "weightloss") {
    if (kcal > 0 && kcal < 1700) score += 0.2;
    if (vitals.steps > 7000) score += 0.2;
  } else if (goal === "muscle") {
    if (protein > parseFloat(profile?.weight || 70) * 1.5) score += 0.3;
    if (vitals.activity === "High") score += 0.1;
  } else if (goal === "energy") {
    if (vitals.stress !== "High" && vitals.hr < 85) score += 0.3;
  } else if (goal === "recovery") {
    if (vitals.hrv > 40) score += 0.3;
  } else {
    score = 0.8;
  }
  return Math.min(1.0, score);
}
function scoreGI(diary) {
  if (!diary || diary.length === 0) return 0.75;
  const giMap = { Low: 1.0, Medium: 0.6, High: 0.2 };
  const scores = diary.map((m) => giMap[m.gi] ?? 0.6);
  return scores.reduce((a, b) => a + b, 0) / scores.length;
}

// ================================================================
// DYNAMIC WEIGHT REDISTRIBUTION — total always = 100
// ================================================================
function getDynamicWeights(profile, vitals) {
  const diseases = profile?.diseases || [];
  const goal = profile?.goal || "balance";
  const age = parseInt(profile?.age) || 25;
  const activity = profile?.activity || "Moderately Active";
  const allergies = profile?.allergies || [];

  const hasDiabetes = diseases.some((d) =>
    d.toLowerCase().includes("diabetes"),
  );
  const hasHypertension = diseases.some((d) =>
    d.toLowerCase().includes("hypertension"),
  );
  const hasHeartDisease = diseases.some((d) =>
    d.toLowerCase().includes("heart"),
  );
  const hasPCOS = diseases.some((d) => d.toLowerCase().includes("pcos"));
  const hasThyroid = diseases.some((d) => d.toLowerCase().includes("thyroid"));
  const isAthlete = activity === "Athlete" || activity === "Very Active";
  const isOlder = age > 45;

  const hasNutAllergy = allergies.some(
    (a) =>
      a.toLowerCase().includes("nut") || a.toLowerCase().includes("peanut"),
  );
  const hasLactoseIntolerance = allergies.some(
    (a) =>
      a.toLowerCase().includes("lactose") || a.toLowerCase().includes("dairy"),
  );
  const hasGlutenAllergy = allergies.some(
    (a) =>
      a.toLowerCase().includes("gluten") || a.toLowerCase().includes("wheat"),
  );

  let w = {
    hr: 10,
    spo2: 10,
    hrv: 10,
    stress: 10,
    steps: 10,
    bmi: 10,
    calories: 10,
    medicalRisk: 10,
    goalAlign: 10,
    gi: 10,
  };

  if (hasHeartDisease) {
    w.hr += 5;
    w.spo2 += 3;
    w.gi += 2;
    w.steps -= 3;
    w.bmi -= 2;
    w.calories -= 2;
    w.goalAlign -= 3;
  }
  if (hasDiabetes) {
    w.gi += 5;
    w.calories += 3;
    w.hrv += 2;
    w.steps -= 3;
    w.bmi -= 2;
    w.stress -= 2;
    w.medicalRisk -= 2;
  }
  if (hasHypertension) {
    w.hr += 5;
    w.stress += 3;
    w.spo2 += 2;
    w.gi -= 3;
    w.steps -= 2;
    w.calories -= 2;
    w.bmi -= 2;
  }
  if (hasPCOS) {
    w.bmi += 5;
    w.gi += 3;
    w.hrv += 2;
    w.steps -= 3;
    w.calories -= 2;
    w.stress -= 2;
    w.goalAlign -= 2;
  }
  if (hasThyroid) {
    w.calories += 5;
    w.bmi += 3;
    w.steps += 2;
    w.gi -= 3;
    w.hr -= 2;
    w.stress -= 2;
    w.medicalRisk -= 2;
  }
  if (hasNutAllergy) {
    w.medicalRisk += 4;
    w.gi += 3;
    w.goalAlign += 3;
    w.steps -= 2;
    w.bmi -= 2;
    w.calories -= 2;
    w.hr -= 2;
    w.spo2 -= 2;
  }
  if (hasLactoseIntolerance) {
    w.medicalRisk += 3;
    w.calories += 4;
    w.goalAlign += 3;
    w.gi -= 2;
    w.steps -= 2;
    w.bmi -= 2;
    w.stress -= 2;
    w.hrv -= 2;
  }
  if (hasGlutenAllergy) {
    w.medicalRisk += 3;
    w.gi += 4;
    w.goalAlign += 3;
    w.calories -= 2;
    w.steps -= 2;
    w.bmi -= 2;
    w.stress -= 2;
    w.hrv -= 2;
  }
  if (goal === "weightloss") {
    w.calories += 5;
    w.bmi += 3;
    w.steps += 2;
    w.gi -= 3;
    w.hr -= 2;
    w.stress -= 2;
    w.medicalRisk -= 2;
  }
  if (goal === "muscle") {
    w.calories += 5;
    w.steps += 3;
    w.gi -= 3;
    w.bmi -= 2;
    w.stress -= 2;
    w.hrv -= 2;
  }
  if (goal === "energy") {
    w.calories += 4;
    w.hr += 3;
    w.steps += 3;
    w.gi -= 2;
    w.bmi -= 2;
    w.stress -= 2;
    w.medicalRisk -= 2;
    w.hrv -= 2;
  }
  if (goal === "recovery") {
    w.hrv += 5;
    w.stress += 3;
    w.spo2 += 2;
    w.gi -= 3;
    w.steps -= 2;
    w.calories -= 2;
    w.bmi -= 2;
    w.hr -= 2;
  }
  if (isOlder) {
    w.medicalRisk += 4;
    w.hr += 3;
    w.spo2 += 3;
    w.steps -= 3;
    w.gi -= 2;
    w.calories -= 2;
    w.stress -= 2;
    w.bmi -= 2;
  }
  if (isAthlete) {
    w.hr += 4;
    w.steps += 4;
    w.calories += 2;
    w.medicalRisk -= 3;
    w.bmi -= 2;
    w.gi -= 2;
    w.stress -= 2;
    w.hrv -= 1;
  }
  if (vitals.hr > 90) {
    w.hr += 3;
    w.stress += 2;
    w.gi -= 2;
    w.steps -= 1;
    w.calories -= 1;
    w.bmi -= 1;
  }
  if (vitals.spo2 < 96) {
    w.spo2 += 4;
    w.medicalRisk += 3;
    w.gi -= 2;
    w.steps -= 2;
    w.calories -= 1;
    w.bmi -= 1;
    w.stress -= 1;
  }
  if (vitals.hrv < 35) {
    w.hrv += 5;
    w.stress += 3;
    w.gi -= 3;
    w.steps -= 2;
    w.calories -= 2;
    w.bmi -= 1;
  }
  if (vitals.stress === "High") {
    w.stress += 4;
    w.hrv += 3;
    w.gi -= 2;
    w.steps -= 2;
    w.calories -= 1;
    w.bmi -= 1;
    w.hr -= 1;
  }

  const total = Object.values(w).reduce((a, b) => a + b, 0);
  if (total !== 100) {
    const factor = 100 / total;
    Object.keys(w).forEach((key) => {
      w[key] = Math.round(w[key] * factor);
    });
    const finalTotal = Object.values(w).reduce((a, b) => a + b, 0);
    if (finalTotal !== 100) {
      w.goalAlign += 100 - finalTotal;
    }
  }
  return w;
}

// ================================================================
// MAIN HEALTH SCORE CALCULATOR
// ================================================================
export function calculateHealthScore(profile, vitals, diary = []) {
  const w = getDynamicWeights(profile, vitals);
  const scores = {
    hr: scoreHR(vitals.hr),
    spo2: scoreSpO2(vitals.spo2),
    hrv: scoreHRV(vitals.hrv),
    stress: scoreStress(vitals.stress),
    steps: scoreSteps(vitals.steps),
    bmi: scoreBMI(profile?.bmi),
    calories: scoreCalories(diary, profile?.goal),
    medicalRisk: scoreMedicalRisk(profile?.diseases),
    goalAlign: scoreGoalAlignment(profile, vitals, diary),
    gi: scoreGI(diary),
  };

  let weightedSum = 0;
  for (const key of Object.keys(scores))
    weightedSum += scores[key] * (w[key] || 10);
  const percentage = Math.round(weightedSum);

  const META = {
    hr: { label: "Heart Rate", icon: "❤️" },
    spo2: { label: "Blood Oxygen", icon: "🫁" },
    hrv: { label: "HRV", icon: "🧬" },
    stress: { label: "Stress", icon: "🧠" },
    steps: { label: "Steps", icon: "👟" },
    bmi: { label: "BMI", icon: "⚖️" },
    calories: { label: "Calories", icon: "🔥" },
    medicalRisk: { label: "Medical Risk", icon: "🏥" },
    goalAlign: { label: "Goal Alignment", icon: "🎯" },
    gi: { label: "Glycemic Index", icon: "📊" },
  };

  const breakdown = Object.keys(scores)
    .map((key) => {
      const scoreVal = Math.round(scores[key] * 100);
      let color = "var(--accent2)";
      if (scoreVal < 60) color = "var(--orange)";
      if (scoreVal < 40) color = "var(--red)";

      return {
        key,
        label: META[key].label,
        icon: META[key].icon,
        score: scoreVal,
        weight: w[key] || 10,
        color,
      };
    })
    .sort((a, b) => b.weight - a.weight);

  return { percentage, breakdown, scores, weights: w };
}

export function getHealthTier(percentage) {
  if (percentage >= 85)
    return {
      tier: "PEAK",
      label: "Peak Performance",
      color: "#2563eb",
      icon: "🏆",
      description: "Your body is in optimal state today.",
    };
  if (percentage >= 70)
    return {
      tier: "GOOD",
      label: "Good Health",
      color: "#0d9488",
      icon: "✅",
      description: "Minor optimizations can enhance your day.",
    };
  if (percentage >= 55)
    return {
      tier: "MODERATE",
      label: "Moderate",
      color: "#ffb347",
      icon: "⚡",
      description: "Specific deficiencies need attention.",
    };
  if (percentage >= 40)
    return {
      tier: "LOW",
      label: "Recovery Needed",
      color: "#ff9a3c",
      icon: "🛡️",
      description: "Your body needs recovery nutrition.",
    };
  return {
    tier: "CRITICAL",
    label: "Critical Care",
    color: "#ff5e5e",
    icon: "🚨",
    description: "Medical nutrition focus required.",
  };
}

// ================================================================
// GLYCEMIC IMPACT SCORE
// ================================================================

const FIBER_FOODS = [
  "oats",
  "dal",
  "lentil",
  "rajma",
  "chana",
  "beans",
  "spinach",
  "broccoli",
  "carrot",
  "apple",
  "pear",
  "banana",
  "sweet potato",
  "brown rice",
  "quinoa",
  "barley",
  "methi",
  "palak",
  "whole wheat",
  "roti",
  "poha",
  "sabzi",
  "vegetable",
];
const ANTI_SPIKE = [
  "cinnamon",
  "vinegar",
  "lemon",
  "lime",
  "fenugreek",
  "methi",
  "oats",
  "barley",
  "lentil",
  "dal",
  "nuts",
  "seeds",
  "curd",
  "yogurt",
  "buttermilk",
];
const ANTI_INFLAM = [
  "turmeric",
  "ginger",
  "garlic",
  "omega",
  "salmon",
  "flaxseed",
  "walnut",
  "berries",
  "spinach",
  "kale",
  "green tea",
  "amla",
  "tulsi",
  "ashwagandha",
];

function containsAny(ingredients, list) {
  if (!ingredients || ingredients.length === 0) return false;
  const joined = ingredients.join(" ").toLowerCase();
  return list.some((item) => joined.includes(item));
}

export function calculateGlycemicImpact(meal, vitals, profile) {
  const diseases = profile?.diseases || [];
  const goal = profile?.goal || "balance";
  const gi = meal.gi || "Medium";
  const gl = meal.gl || 15;
  const protein = meal.protein || 0;
  const fat = meal.fat || 0;
  const carbs = meal.carbs || 0;
  const ingredients = (meal.ingredients || []).map((i) => i.toLowerCase());

  const isDiabetic = diseases.some((d) => d.toLowerCase().includes("diabetes"));
  const hasPCOS = diseases.some((d) => d.toLowerCase().includes("pcos"));
  const hasHeartDisease = diseases.some((d) =>
    d.toLowerCase().includes("heart"),
  );
  const isPostExercise = vitals.steps > 8000 && vitals.activity === "High";

  const breakdown = [];
  let score = 0;

  let giBase = 0;
  if (gi === "Low") {
    giBase = 40;
    breakdown.push({
      label: "Low GI",
      value: "+40",
      positive: true,
      reason: "Slow glucose release — no blood sugar spike",
    });
  } else if (gi === "Medium") {
    giBase = 22;
    breakdown.push({
      label: "Medium GI",
      value: "+22",
      positive: true,
      reason: "Moderate glucose release — manageable impact",
    });
  } else {
    giBase = 8;
    breakdown.push({
      label: "High GI",
      value: "+8",
      positive: false,
      reason: "Rapid glucose spike — energy crash likely",
    });
  }
  score += giBase;

  if (gl < 10) {
    score += 15;
    breakdown.push({
      label: "Low GL",
      value: "+15",
      positive: true,
      reason: "Small actual carb load — minimal insulin demand",
    });
  } else if (gl <= 20) {
    score += 5;
    breakdown.push({
      label: "Moderate GL",
      value: "+5",
      positive: true,
      reason: "Moderate carb load — manageable for most people",
    });
  } else {
    score -= 10;
    breakdown.push({
      label: "High GL",
      value: "-10",
      positive: false,
      reason: "Large carb load — significant insulin response",
    });
  }

  if (protein >= 25) {
    score += 12;
    breakdown.push({
      label: "High Protein",
      value: "+12",
      positive: true,
      reason: `${protein}g protein slows glucose into bloodstream`,
    });
  } else if (protein >= 15) {
    score += 6;
    breakdown.push({
      label: "Moderate Protein",
      value: "+6",
      positive: true,
      reason: `${protein}g protein partially buffers glucose spike`,
    });
  } else {
    score -= 3;
    breakdown.push({
      label: "Low Protein",
      value: "-3",
      positive: false,
      reason: "Low protein means faster glucose absorption",
    });
  }

  if (fat >= 10 && fat <= 25) {
    score += 5;
    breakdown.push({
      label: "Healthy Fat",
      value: "+5",
      positive: true,
      reason: `${fat}g healthy fat slows gastric emptying`,
    });
  } else if (fat > 25) {
    score -= 5;
    breakdown.push({
      label: "Excess Fat",
      value: "-5",
      positive: false,
      reason: "Too much fat causes sluggishness and poor absorption",
    });
  }

  if (containsAny(ingredients, FIBER_FOODS)) {
    const bonus = hasHeartDisease ? 14 : 8;
    score += bonus;
    breakdown.push({
      label: "Fiber-Rich",
      value: `+${bonus}`,
      positive: true,
      reason: "Soluble fiber traps glucose — prevents sharp spikes",
    });
  }

  if (containsAny(ingredients, ANTI_SPIKE)) {
    score += 8;
    breakdown.push({
      label: "Anti-Spike Foods",
      value: "+8",
      positive: true,
      reason: "Fenugreek/curd/lemon proven to lower post-meal glucose",
    });
  }

  if (containsAny(ingredients, ANTI_INFLAM)) {
    const bonus = vitals.hrv < 35 ? 12 : 6;
    score += bonus;
    breakdown.push({
      label: "Anti-Inflammatory",
      value: `+${bonus}`,
      positive: true,
      reason: "Reduces oxidative stress that impairs insulin sensitivity",
    });
  }

  if (isDiabetic) {
    if (gi === "Low") {
      score += 15;
      breakdown.push({
        label: "Diabetic Bonus",
        value: "+15",
        positive: true,
        reason: "Low GI critical for your diabetes — excellent choice",
      });
    } else if (gi === "High") {
      score -= 20;
      breakdown.push({
        label: "Diabetic Penalty",
        value: "-20",
        positive: false,
        reason: "High GI dangerous for diabetes — spikes blood glucose",
      });
    }
    if (gl > 20) {
      score -= 10;
      breakdown.push({
        label: "High GL Warning",
        value: "-10",
        positive: false,
        reason: "High glycemic load especially harmful for diabetics",
      });
    }
  }

  if (hasPCOS) {
    if (gi === "Low") {
      score += 10;
      breakdown.push({
        label: "PCOS Friendly",
        value: "+10",
        positive: true,
        reason: "Low GI reduces insulin resistance common in PCOS",
      });
    } else {
      score -= 8;
      breakdown.push({
        label: "PCOS Concern",
        value: "-8",
        positive: false,
        reason: "High GI worsens insulin resistance in PCOS",
      });
    }
  }

  if (hasHeartDisease && fat > 20) {
    score -= 8;
    breakdown.push({
      label: "Heart Risk",
      value: "-8",
      positive: false,
      reason: "High fat intake strains cardiovascular system",
    });
  }

  if (vitals.hr > 90) {
    if (gi === "High") {
      score -= 12;
      breakdown.push({
        label: "HR Alert",
        value: "-12",
        positive: false,
        reason: "High GI + elevated HR = extra cardiovascular stress",
      });
    } else {
      score += 5;
      breakdown.push({
        label: "HR Safe",
        value: "+5",
        positive: true,
        reason: "Low/Medium GI safer for your elevated heart rate",
      });
    }
  }

  if (vitals.stress === "High") {
    if (gi === "Low") {
      score += 10;
      breakdown.push({
        label: "Stress Sync",
        value: "+10",
        positive: true,
        reason: "Low GI counters cortisol-driven glucose elevation",
      });
    } else {
      score -= 10;
      breakdown.push({
        label: "Stress Risk",
        value: "-10",
        positive: false,
        reason: "High stress + high GI = dangerous glucose double-spike",
      });
    }
  }

  if (vitals.hrv < 35) {
    if (containsAny(ingredients, ANTI_INFLAM)) {
      score += 8;
      breakdown.push({
        label: "Recovery Boost",
        value: "+8",
        positive: true,
        reason: "Anti-inflammatory foods aid HRV recovery",
      });
    }
  }

  if (isPostExercise && gi === "High") {
    score += 10;
    breakdown.push({
      label: "Post-Exercise",
      value: "+10",
      positive: true,
      reason: "High steps + high GI = glycogen replenishment window",
    });
  }

  if (goal === "weightloss" && gi === "Low" && gl < 15) {
    score += 8;
    breakdown.push({
      label: "Fat Loss Aligned",
      value: "+8",
      positive: true,
      reason: "Low GI/GL keeps insulin low — promotes fat burning",
    });
  }
  if (goal === "muscle" && protein >= 25) {
    score += 6;
    breakdown.push({
      label: "Muscle Aligned",
      value: "+6",
      positive: true,
      reason: "High protein post-meal supports muscle protein synthesis",
    });
  }
  if (goal === "energy" && gi === "Low" && gl < 15) {
    score += 8;
    breakdown.push({
      label: "Energy Aligned",
      value: "+8",
      positive: true,
      reason: "Slow glucose = sustained energy without crash",
    });
  }

  score = Math.max(0, Math.min(100, score));

  const label =
    score >= 80
      ? "Excellent"
      : score >= 65
        ? "Good"
        : score >= 45
          ? "Fair"
          : score >= 25
            ? "Poor"
            : "Harmful";
  const color =
    score >= 80
      ? "#0d9488"
      : score >= 65
        ? "#2563eb"
        : score >= 45
          ? "#ffb347"
          : score >= 25
            ? "#ff9a3c"
            : "#ff5e5e";
  const icon =
    score >= 80
      ? "🟢"
      : score >= 65
        ? "🟡"
        : score >= 45
          ? "🟠"
          : score >= 25
            ? "🔴"
            : "⛔";

  return { score, label, color, icon, breakdown };
}

// ================================================================
// TIER-SPECIFIC PROMPT INJECTOR
// ================================================================
export function getTierPrompt(tier, percentage, profile, vitals, breakdown) {
  const topIssues =
    breakdown
      .filter((b) => b.score < 60)
      .slice(0, 3)
      .map((b) => `${b.label} (${b.score}/100, weight:${b.weight})`)
      .join(", ") || "all parameters normal";

  const prompts = {
    PEAK: `HEALTH SCORE: ${percentage}/100 — 🏆 PEAK PERFORMANCE MODE. All 10 physiological parameters are in optimal range. NUTRITION STRATEGY: High-energy, nutrient-dense performance meals.`,
    GOOD: `HEALTH SCORE: ${percentage}/100 — ✅ GOOD HEALTH MODE. Weak parameters: ${topIssues}. NUTRITION STRATEGY: Balanced meals targeting weak parameters.`,
    MODERATE: `HEALTH SCORE: ${percentage}/100 — ⚡ MODERATE MODE. Needs attention: ${topIssues}. NUTRITION STRATEGY — TARGETED THERAPEUTIC.`,
    LOW: `HEALTH SCORE: ${percentage}/100 — 🛡️ RECOVERY MODE. Critical: ${topIssues}. NUTRITION STRATEGY: Anti-inflammatory recovery foods only.`,
    CRITICAL: `HEALTH SCORE: ${percentage}/100 — 🚨 CRITICAL NUTRITION MODE. Critical: ${topIssues}. NUTRITION STRATEGY — MEDICAL NUTRITION THERAPY.`,
  };
  return prompts[tier] || prompts.MODERATE;
}

export function generateTierPrompt(percentage, profile, vitals, breakdown) {
  const diseases = profile?.diseases || [];
  const goal = profile?.goal || "balance";
  const allergies = profile?.allergies || [];
  const topWeights = breakdown.sort((a, b) => b.weight - a.weight).slice(0, 3);
  const topParameters = topWeights.map((w) => w.label).join(", ");
  const criticalIssues = breakdown
    .filter((b) => b.score < 60)
    .map((b) => b.label)
    .join(", ");

  const hasDiabetes = diseases.some((d) =>
    d.toLowerCase().includes("diabetes"),
  );
  const hasHeartDisease = diseases.some((d) =>
    d.toLowerCase().includes("heart"),
  );
  const hasHypertension = diseases.some((d) =>
    d.toLowerCase().includes("hypertension"),
  );
  const hasPCOS = diseases.some((d) => d.toLowerCase().includes("pcos"));
  const hasThyroid = diseases.some((d) => d.toLowerCase().includes("thyroid"));
  const hasNutAllergy = allergies.some((a) => a.toLowerCase().includes("nut"));
  const hasLactoseIntolerance = allergies.some((a) =>
    a.toLowerCase().includes("lactose"),
  );
  const hasGlutenAllergy = allergies.some((a) =>
    a.toLowerCase().includes("gluten"),
  );
  const elevatedHR = vitals.hr > 90;
  const lowSpO2 = vitals.spo2 < 96;
  const lowHRV = vitals.hrv < 35;
  const highStress = vitals.stress === "High";

  if (percentage >= 90) {
    return `ELITE HEALTH MODE: ${percentage}/100 — 🏆 OPTIMAL PERFORMANCE. TOP PARAMETERS: ${topParameters}. MEDICAL PROFILE: ${diseases.length > 0 ? diseases.join(", ") : "None"}. ALLERGIES: ${allergies.length > 0 ? allergies.join(", ") : "None"}. NUTRITION STRATEGY — PERFORMANCE OPTIMIZATION.`;
  }
  if (percentage >= 80) {
    return `EXCELLENT HEALTH MODE: ${percentage}/100 — ✅ VITALITY OPTIMIZED. TOP PARAMETERS: ${topParameters}. CRITICAL ISSUES: ${criticalIssues || "None"}. NUTRITION STRATEGY — MAINTENANCE & OPTIMIZATION.`;
  }
  if (percentage >= 65) {
    return `GOOD HEALTH MODE: ${percentage}/100 — 🟢 STABLE & IMPROVING. TOP PARAMETERS: ${topParameters}. NEEDS ATTENTION: ${criticalIssues}. NUTRITION STRATEGY — TARGETED IMPROVEMENT.`;
  }
  if (percentage >= 45) {
    return `MODERATE HEALTH MODE: ${percentage}/100 — ⚡ NEEDS ATTENTION. PRIORITY PARAMETERS: ${topParameters}. CRITICAL ISSUES: ${criticalIssues}. NUTRITION STRATEGY — FOUNDATIONAL REBUILD.`;
  }
  if (percentage >= 25) {
    return `LOW HEALTH MODE: ${percentage}/100 — 🛡️ RECOVERY REQUIRED. CRITICAL PARAMETERS: ${topParameters}. URGENT ISSUES: ${criticalIssues}. NUTRITION STRATEGY — MEDICAL NUTRITION THERAPY.`;
  }
  return `CRITICAL HEALTH MODE: ${percentage}/100 — 🚨 MEDICAL INTERVENTION NEEDED. CRITICAL PARAMETERS: ${topParameters}. MEDICAL EMERGENCIES: ${criticalIssues}. SEEK IMMEDIATE MEDICAL ATTENTION.`;
}
