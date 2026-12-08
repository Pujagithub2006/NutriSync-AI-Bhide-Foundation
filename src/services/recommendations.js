// ─── recommendations.js ──────────────────────────────────────
// Deterministic recommendation engine.
// Each recommendation: observation, supporting data, why it may
// matter, practical action, evidence category, generated date.
// Categories: 'observation' | 'evidence-informed' | 'ayurveda-inspired'

function rec({ observation, data, why, action, category = "observation" }) {
  return {
    observation,
    supportingData: data,
    whyItMatters: why,
    suggestedAction: action,
    category,
    generatedAt: new Date().toISOString(),
  };
}

export function buildRecommendations({ analytics, circadianResult, sleepResult, prakritiResult, goals }) {
  const out = [];
  const { sleep, eating, activity, light, hydration } = analytics;

  // ── Sleep-driven ─────────────────────────────────────────
  if (sleep.status === "ok") {
    if (sleep.bedtimeSdMin != null && sleep.bedtimeSdMin > 45) {
      out.push(rec({
        observation: "Your bedtime varies significantly day to day.",
        data: `Bedtime variability ±${Math.round(sleep.bedtimeSdMin)} min across ${sleep.sampleSize} nights.`,
        whyItMatters: "Irregular sleep timing is associated in circadian research with poorer sleep quality and metabolic markers; consistency is usually the easiest lever.",
        action: "Pick a fixed wake-up time and keep bedtime within a ~30-minute window.",
        category: "evidence-informed",
      }));
    }
    if (sleep.socialJetLagMin != null && sleep.socialJetLagMin > 60) {
      out.push(rec({
        observation: "Your sleep midpoint shifts between workdays and free days.",
        data: `Estimated gap ~${Math.round(sleep.socialJetLagMin / 60 * 10) / 10} h.`,
        whyItMatters: "Large work/free-day shifts (social jet lag) can blunt the benefit of weekend catch-up sleep.",
        action: "On free days, shift bedtime earlier rather than sleeping in much later.",
        category: "evidence-informed",
      }));
    }
    if (sleep.avgDurationMin != null && sleep.avgDurationMin < 420) {
      out.push(rec({
        observation: "Average logged sleep is under 7 hours.",
        data: `~${(sleep.avgDurationMin / 60).toFixed(1)} h average over ${sleep.sampleSize} nights.`,
        whyItMatters: "Most adults report best function with 7–9 h; short sleep affects energy and eating patterns.",
        action: "Move bedtime 20–30 min earlier for a week and see if energy improves.",
        category: "evidence-informed",
      }));
    }
  }

  // ── Eating ───────────────────────────────────────────────
  if (eating.status === "ok") {
    if (eating.avgLastMealMin != null && eating.avgLastMealMin > 21 * 60) {
      out.push(rec({
        observation: "Your last meal often lands late in the evening.",
        data: `Average last meal ~${Math.round(eating.avgLastMealMin / 60 * 10) / 10} h after midnight-equivalent; eating window ~${Math.round(eating.avgEatingWindowMin)} min.`,
        whyItMatters: "Late eating compresses the overnight fasting window that circadian metabolism expects.",
        action: "Try finishing dinner 2–3 h before bed, even if breakfast stays the same.",
        category: "evidence-informed",
      }));
    }
    if (eating.eatingWindowSdMin != null && eating.avgEatingWindowMin &&
        (eating.eatingWindowSdMin / eating.avgEatingWindowMin) > 0.5) {
      out.push(rec({
        observation: "Your eating window varies a lot between days.",
        data: `±${Math.round(eating.eatingWindowSdMin)} min variability across ${eating.daysObserved} days.`,
        whyItMatters: "Day-to-day consistency in first/last meal timing appears in studies to matter as much as total intake for circadian alignment.",
        action: "Anchor breakfast and dinner to fixed times; let lunch float.",
        category: "evidence-informed",
      }));
    }
  }

  // ── Light ────────────────────────────────────────────────
  if (light.status === "ok" && light.avgNaturalLightHoursPerDay != null && light.avgNaturalLightHoursPerDay < 1) {
    out.push(rec({
      observation: "Logged natural light exposure is low.",
      data: `~${light.avgNaturalLightHoursPerDay.toFixed(1)} h/day average.`,
      whyItMatters: "Daytime daylight is the strongest external cue for your body clock; morning light especially helps anchor wake time.",
      action: "Get 10–20 min of outdoor light within an hour of waking, weather permitting.",
      category: "evidence-informed",
    }));
  }
  if (light.status === "ok" && light.eveningScreenMinutes > 120) {
    out.push(rec({
      observation: "Substantial screen time is logged in the evening.",
      data: `${light.eveningScreenMinutes} min across ${light.eveningScreenDays} days after 7 PM.`,
      whyItMatters: "Evening light exposure can delay melatonin onset; individual sensitivity varies.",
      action: "Try dimming screens or a screen break 60–90 min before bed for a week.",
      category: "evidence-informed",
    }));
  }

  // ── Hydration ────────────────────────────────────────────
  if (hydration.status === "ok" && hydration.targetCompletionPct != null && hydration.targetCompletionPct < 60) {
    out.push(rec({
      observation: "Water intake is below your target most days.",
      data: `${Math.round(hydration.avgDailyMl)} ml/day vs ${hydration.targetMl} ml target.`,
      whyItMatters: "Thirst sensation declines with age and distraction; consistent intake supports energy and sleep.",
      action: "Link water to existing habits — one glass on waking, one before each meal.",
      category: "observation",
    }));
  }

  // ── Activity ─────────────────────────────────────────────
  if (activity.status === "ok" && activity.avgDailySteps != null && activity.avgDailySteps < 5000) {
    out.push(rec({
      observation: "Daily steps average below 5,000.",
      data: `${Math.round(activity.avgDailySteps).toLocaleString()} avg steps over ${activity.daysWithSteps} days.`,
      whyItMatters: "Regular light activity supports sleep pressure and metabolic health; timing matters for circadian alignment.",
      action: "Add a 10–15 min walk, ideally in daylight, at a consistent time.",
      category: "observation",
    }));
  }

  // ── Assessment-informed ──────────────────────────────────
  if (circadianResult?.flags?.length) {
    out.push(rec({
      observation: "Your circadian assessment flagged a few patterns.",
      data: circadianResult.flags.join("; "),
      whyItMatters: "These are self-reported tendencies, worth validating against your logged data over time.",
      action: "Address the most actionable flag first — usually sleep-timing consistency.",
      category: "observation",
    }));
  }
  if (sleepResult?.socialJetLagMin != null && sleepResult.socialJetLagMin > 90) {
    out.push(rec({
      observation: "Your questionnaire suggests a large workday/free-day sleep gap.",
      data: `Estimated ~${Math.round(sleepResult.socialJetLagMin / 60 * 10) / 10} h difference in sleep midpoint.`,
      whyItMatters: "Compare with logged data — if confirmed, gradual schedule shifts work better than abrupt weekend changes.",
      action: "Move free-day bedtime 30–60 min earlier each week toward your workday schedule.",
      category: "observation",
    }));
  }

  // ── Ayurveda-inspired (kept separate, clearly labelled) ──
  if (prakritiResult?.dominant) {
    const tips = {
      vata: "Ayurveda-inspired: Vata-leaning profiles are often advised to favour regular, warm, grounding routines — fixed meal times and early, consistent sleep.",
      pitta: "Ayurveda-inspired: Pitta-leaning profiles are often advised to avoid very late, heavy meals and intense late-evening activity; cooling, regular routines are typical guidance.",
      kapha: "Ayurveda-inspired: Kapha-leaning profiles are often advised to keep mornings active and avoid oversleeping; earlier rising and lighter dinners are common suggestions.",
    };
    out.push(rec({
      observation: `Your self-assessed Prakriti leans toward ${prakritiResult.dominant}.`,
      data: `Normalised tendency: V ${prakritiResult.normalized.vata}% / P ${prakritiResult.normalized.pitta}% / K ${prakritiResult.normalized.kapha}%.`,
      whyItMatters: "Traditional framework — not a physiological measurement. Use it as one lens alongside your logged data.",
      action: tips[prakritiResult.dominant],
      category: "ayurveda-inspired",
    }));
  }

  // ── Goal-aligned ─────────────────────────────────────────
  if (Array.isArray(goals)) {
    for (const g of goals.filter((g) => g.active !== false).slice(0, 2)) {
      out.push(rec({
        observation: `You're working toward: ${g.title || g.text || "your goal"}.`,
        data: g.metric ? `Target: ${g.metric}` : "Personal goal",
        whyItMatters: "Circadian alignment supports most health goals — consistency amplifies the effect of any single change.",
        action: `Track this daily — small consistent wins compound. Check progress in Goals & Reminders.`,
        category: "observation",
      }));
    }
  }

  // Cap total.
  return out.slice(0, 8);
}

export const RECOMMENDATION_CATEGORIES = {
  "observation": { label: "Your data", color: "var(--accent)" },
  "evidence-informed": { label: "Evidence-informed", color: "var(--accent2)" },
  "ayurveda-inspired": { label: "Ayurveda-inspired", color: "var(--green)" },
};
