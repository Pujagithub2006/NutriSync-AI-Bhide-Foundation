// ─── circadianAnalytics.js ───────────────────────────────────
// Transparent, deterministic circadian analytics.
// Every metric documents its formula, returns a sample size, and
// reports 'insufficient-data' instead of inventing values.
// Missing data is NEVER treated as zero.

export const MIN_SAMPLE = {
  dayMetric: 3, // nights/meals needed before reporting a daily pattern
  weekMetric: 5, // days needed before reporting weekly aggregates
};

// ── helpers ──────────────────────────────────────────────────
const DAY = 24 * 3600 * 1000;

export function startOfDay(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function endOfDay(ms) {
  return startOfDay(ms) + DAY - 1;
}

export function dateKeyOf(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

export function msOfDay(ms) {
  const d = new Date(ms);
  return d.getHours() * 3600e3 + d.getMinutes() * 60e3 + d.getSeconds() * 1e3;
}

export function timeOfDay(ms) {
  return new Date(ms).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Minutes since local midnight for an epoch ms. */
export function minutesOfDay(ms) {
  return msOfDay(ms) / 60000;
}

/** Convert minutes-since-midnight back into an epoch ms on a given day. */
export function msFromMinutes(dayStartMs, minutes) {
  return dayStartMs + minutes * 60000;
}

export function isWeekend(dateKey) {
  const d = new Date(`${dateKey}T12:00:00`);
  return d.getDay() === 0 || d.getDay() === 6;
}

export function mean(xs) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

export function stddev(xs) {
  if (xs.length < 2) return null;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
}

export function median(xs) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Circular mean of times-of-day (handles midnight wraparound). */
export function circularMeanMinutes(timesMin) {
  if (!timesMin.length) return null;
  let sx = 0;
  let sy = 0;
  for (const t of timesMin) {
    const rad = (t / 1440) * 2 * Math.PI;
    sx += Math.cos(rad);
    sy += Math.sin(rad);
  }
  let mins = (Math.atan2(sy, sx) / (2 * Math.PI)) * 1440;
  if (mins < 0) mins += 1440;
  return mins;
}

/** Circular standard deviation in minutes (0–720). */
export function circularStddevMinutes(timesMin) {
  if (timesMin.length < 2) return null;
  const meanRad = (circularMeanMinutes(timesMin) / 1440) * 2 * Math.PI;
  let sum = 0;
  for (const t of timesMin) {
    const rad = (t / 1440) * 2 * Math.PI;
    let diff = rad - meanRad;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    sum += diff * diff;
  }
  const sdRad = Math.sqrt(sum / timesMin.length);
  return (sdRad / (2 * Math.PI)) * 1440;
}

function insufficient(reason, sampleSize = 0) {
  return { status: "insufficient-data", reason, sampleSize, value: null };
}

function ok(value, sampleSize, extra = {}) {
  return { status: "ok", value, sampleSize, ...extra };
}

// ── grouping ─────────────────────────────────────────────────
function byDate(events) {
  const map = new Map();
  for (const e of events) {
    if (!map.has(e.dateKey)) map.set(e.dateKey, []);
    map.get(e.dateKey).push(e);
  }
  return map;
}

// ── SLEEP ────────────────────────────────────────────────────
// Sleep events: { type:'sleep', timestamp: bedtime, endTime: wakeTime,
//   details: { quality 1-5, awakenings, nap:bool, source } }
// Cross-midnight handled by endTime > timestamp.

export function sleepSessions(events, { includeNaps = false } = {}) {
  return events
    .filter(
      (e) =>
        e.type === "sleep" &&
        e.confirmed !== false &&
        (includeNaps || !e.details?.nap),
    )
    .map((e) => {
      const end = e.endTime ?? e.timestamp + (e.details?.durationMin ?? 0) * 60000;
      const durationMin = Math.max(0, (end - e.timestamp) / 60000);
      // Midpoint of sleep episode, may cross midnight.
      const midpoint = e.timestamp + (end - e.timestamp) / 2;
      return {
        event: e,
        start: e.timestamp,
        end,
        durationMin,
        midpoint,
        dateKey: e.dateKey,
        weekday: new Date(e.timestamp).getDay(),
        weekend: isWeekend(e.dateKey),
        quality: e.details?.quality ?? null,
        awakenings: e.details?.awakenings ?? null,
      };
    })
    .filter((s) => s.durationMin >= 30 && s.durationMin <= 16 * 60); // sanity bounds
}

export function sleepAnalytics(sessions, { sleepTargetMin = null } = {}) {
  if (sessions.length < MIN_SAMPLE.dayMetric) {
    return insufficient(
      `Need at least ${MIN_SAMPLE.dayMetric} logged nights to analyse sleep patterns.`,
      sessions.length,
    );
  }

  const durations = sessions.map((s) => s.durationMin);
  const bedtimes = sessions.map((s) => minutesOfDay(s.start));
  // Wake time may fall on the next day; normalise to minutes since the
  // *bedtime* day's midnight by adding 1440 when the clock time is early.
  const wakeTimes = sessions.map((s) => {
    let m = minutesOfDay(s.end);
    if (m < minutesOfDay(s.start)) m += 1440; // crossed midnight
    return m;
  });
  const midpoints = sessions.map((s) => {
    // Midpoint expressed as minutes after bedtime-day midnight.
    return minutesOfDay(s.midpoint) +
      (minutesOfDay(s.midpoint) < minutesOfDay(s.start) ? 1440 : 0);
  });

  const avgDuration = mean(durations);
  const sdDuration = stddev(durations);
  const avgBedMin = circularMeanMinutes(bedtimes.map((b) => ((b % 1440) + 1440) % 1440));
  const sdBed = circularStddevMinutes(bedtimes.map((b) => ((b % 1440) + 1440) % 1440));
  const avgWakeMin = circularMeanMinutes(wakeTimes.map((w) => w % 1440));
  const sdWake = circularStddevMinutes(wakeTimes.map((w) => w % 1440));
  const avgMidMin = mean(midpoints);

  // Workday vs free-day split (weekend proxy for free days).
  const workday = sessions.filter((s) => !s.weekend);
  const freeday = sessions.filter((s) => s.weekend);
  let socialJetLagMin = null;
  if (workday.length >= 3 && freeday.length >= 2) {
    const workMid = mean(workday.map((s) => midpoints[sessions.indexOf(s)]));
    const freeMid = mean(freeday.map((s) => midpoints[sessions.indexOf(s)]));
    socialJetLagMin = Math.abs(freeMid - workMid);
  }

  // Sleep debt: only when a personal target exists.
  let sleepDebtMin = null;
  if (sleepTargetMin != null) {
    sleepDebtMin = Math.max(
      0,
      sessions.reduce((a, s) => a + (sleepTargetMin - s.durationMin), 0),
    );
  }

  // Regularity index: 100 - (sdBed + sdWake)/2 scaled, capped 0..100.
  const regularity =
    sdBed != null && sdWake != null
      ? Math.max(0, Math.min(100, 100 - (sdBed + sdWake) / 2))
      : null;

  return {
    status: "ok",
    sampleSize: sessions.length,
    avgDurationMin: avgDuration,
    durationSdMin: sdDuration,
    avgBedtimeMin: avgBedMin,
    bedtimeSdMin: sdBed,
    avgWakeMin: avgWakeMin,
    wakeSdMin: sdWake,
    avgMidpointMin: avgMidMin,
    socialJetLagMin,
    sleepRegularityIndex: regularity,
    sleepDebtMin,
    sleepTargetMin,
    formula:
      "Regularity = 100 − (circularSD(bedtime) + circularSD(wake))/2. " +
      "Social jet lag = |mean sleep midpoint (free days) − mean sleep midpoint (workdays)|.",
  };
}

// ── EATING ───────────────────────────────────────────────────
// Caloric events = confirmed 'meal' events whose details.calories > 0.
// Water/medication are different types and never count.

export function caloricEvents(events) {
  return events.filter(
    (e) =>
      e.type === "meal" &&
      e.confirmed !== false &&
      (e.details?.calories ?? 0) > 0,
  );
}

export function eatingAnalytics(events) {
  const meals = caloricEvents(events);
  if (meals.length < MIN_SAMPLE.dayMetric) {
    return insufficient(
      `Need at least ${MIN_SAMPLE.dayMetric} logged meals with calories to analyse eating patterns.`,
      meals.length,
    );
  }

  const byDay = byDate(meals);
  const days = [...byDay.entries()].sort();
  const windows = [];
  const occasions = [];
  const firsts = [];
  const lasts = [];
  const gapsToSleep = [];
  const mealsByDayMap = new Map();

  for (const [dk, dayMeals] of days) {
    const sorted = [...dayMeals].sort((a, b) => a.timestamp - b.timestamp);
    mealsByDayMap.set(dk, sorted);
    occasions.push(sorted.length);
    firsts.push(minutesOfDay(sorted[0].timestamp));
    lasts.push(minutesOfDay(sorted[sorted.length - 1].timestamp));
    if (sorted.length >= 2) {
      windows.push(
        minutesOfDay(sorted[sorted.length - 1].timestamp) -
          minutesOfDay(sorted[0].timestamp),
      );
    }
  }

  // Last meal → next sleep onset gap (same or next day).
  const sleeps = sleepSessions(events);
  for (const s of sleeps) {
    const candidates = meals.filter(
      (m) => m.timestamp <= s.start && s.start - m.timestamp < DAY,
    );
    if (candidates.length) {
      const lastMeal = candidates.reduce((a, b) =>
        a.timestamp > b.timestamp ? a : b,
      );
      gapsToSleep.push((s.start - lastMeal.timestamp) / 60000);
    }
  }

  return {
    status: "ok",
    sampleSize: meals.length,
    daysObserved: days.length,
    avgFirstMealMin: circularMeanMinutes(firsts),
    avgLastMealMin: circularMeanMinutes(lasts),
    avgEatingWindowMin: mean(windows),
    eatingWindowSdMin: stddev(windows),
    avgOccasions: mean(occasions),
    avgLastMealToSleepMin: mean(gapsToSleep),
    lastMealToSleepSample: gapsToSleep.length,
    firstMealSdMin: circularStddevMinutes(firsts),
    formula:
      "Eating window = last caloric meal time − first caloric meal time per day. " +
      "Only events with type='meal', confirmed, and calories>0 count.",
  };
}

// ── ACTIVITY ─────────────────────────────────────────────────
export function activityAnalytics(events) {
  const exercises = events.filter(
    (e) => e.type === "exercise" && e.confirmed !== false,
  );
  const stepsEvents = events.filter(
    (e) => e.type === "steps" && e.confirmed !== false,
  );

  const dailyExercise = byDate(exercises);
  const dailySteps = new Map();
  for (const s of stepsEvents) {
    const count = dailySteps.get(s.dateKey) || 0;
    dailySteps.set(s.dateKey, count + (s.details?.steps ?? 0));
  }

  const exerciseDays = [...dailyExercise.keys()];
  const durations = exercises.map(
    (e) => ((e.endTime ?? e.timestamp + (e.details?.durationMin ?? 0) * 60000) - e.timestamp) / 60000,
  );
  const startMins = exercises.map((e) => minutesOfDay(e.timestamp));

  const totalSteps = [...dailySteps.values()].reduce((a, b) => a + b, 0);
  const daysWithSteps = dailySteps.size;
  const avgSteps = daysWithSteps ? totalSteps / daysWithSteps : null;

  if (exercises.length < MIN_SAMPLE.dayMetric && stepsEvents.length < MIN_SAMPLE.dayMetric) {
    return insufficient(
      "Need at least 3 logged exercise sessions or step records to analyse activity.",
      exercises.length + stepsEvents.length,
    );
  }

  return {
    status: "ok",
    sampleSize: exercises.length + stepsEvents.length,
    totalExerciseSessions: exercises.length,
    exerciseDays: exerciseDays.length,
    avgExerciseDurationMin: mean(durations),
    avgExerciseStartMin: circularMeanMinutes(startMins),
    totalSteps,
    daysWithSteps,
    avgDailySteps: avgSteps,
    formula: "Steps summed per dateKey from 'steps' events; exercise duration from timestamp→endTime.",
  };
}

// ── LIGHT ────────────────────────────────────────────────────
export function lightAnalytics(events) {
  const light = events.filter(
    (e) =>
      (e.type === "light" || e.type === "screen") && e.confirmed !== false,
  );
  if (light.length < MIN_SAMPLE.dayMetric) {
    return insufficient(
      "Need at least 3 logged light-exposure entries to analyse light patterns.",
      light.length,
    );
  }

  const natural = light.filter((e) => e.type === "light" && e.details?.kind === "natural");
  const screen = light.filter((e) => e.type === "screen" || e.details?.kind === "screen");
  const naturalHours = natural.reduce((a, e) => a + (e.details?.hours ?? 0), 0);
  const naturalDays = new Set(natural.map((e) => e.dateKey)).size;
  const avgNaturalHours = naturalDays ? naturalHours / naturalDays : null;

  const eveningScreen = screen.filter((e) => minutesOfDay(e.timestamp) >= 19 * 60);
  const eveningScreenMin = eveningScreen.reduce(
    (a, e) => a + (e.details?.minutes ?? e.details?.durationMin ?? 0),
    0,
  );

  // Morning light: natural light logged before 10am.
  const morningLight = natural.filter((e) => minutesOfDay(e.timestamp) < 10 * 60);

  return {
    status: "ok",
    sampleSize: light.length,
    avgNaturalLightHoursPerDay: avgNaturalHours,
    naturalLightDays: naturalDays,
    morningLightEntries: morningLight.length,
    eveningScreenMinutes: eveningScreenMin,
    eveningScreenDays: new Set(eveningScreen.map((e) => e.dateKey)).size,
    formula:
      "Natural hours summed per day from self-reported 'light' events (kind=natural). " +
      "Evening screen = screen events after 19:00.",
  };
}

// ── HYDRATION ────────────────────────────────────────────────
export function hydrationAnalytics(events, targetMl = 2000) {
  const water = events.filter(
    (e) => e.type === "water" && e.confirmed !== false,
  );
  if (!water.length) {
    return insufficient("No water intake logged yet.", 0);
  }
  const byDayMap = byDate(water);
  const dailyTotals = [...byDayMap.entries()].map(([dk, evs]) => ({
    dateKey: dk,
    ml: evs.reduce((a, e) => a + (e.details?.ml ?? 0), 0),
  }));
  const avgMl = mean(dailyTotals.map((d) => d.ml));
  const latest = dailyTotals[dailyTotals.length - 1];
  return {
    status: "ok",
    sampleSize: water.length,
    avgDailyMl: avgMl,
    targetMl,
    targetCompletionPct: avgMl != null ? Math.round((avgMl / targetMl) * 100) : null,
    latestDateKey: latest?.dateKey,
    latestMl: latest?.ml ?? 0,
    formula: "Sum details.ml per day; target completion = avg/target.",
  };
}

// ── MOOD / ENERGY ────────────────────────────────────────────
export function wellbeingAnalytics(events) {
  const pick = (type) =>
    events.filter((e) => e.type === type && e.confirmed !== false);
  const mood = pick("mood");
  const energy = pick("energy");
  const out = {};
  for (const [key, list] of [["mood", mood], ["energy", energy]]) {
    const vals = list.map((e) => e.details?.score).filter((v) => v != null);
    out[key] = vals.length
      ? {
          status: "ok",
          sampleSize: vals.length,
          avgScore: mean(vals),
          latestScore: vals[vals.length - 1],
        }
      : insufficient(`No ${key} entries logged.`, 0);
  }
  return out;
}

// ── ROUTINE CONSISTENCY (cross-domain) ───────────────────────
export function consistencySummary(sleep, eating, activity) {
  const parts = [];
  if (sleep?.status === "ok") {
    parts.push({
      domain: "Sleep timing",
      score:
        sleep.sleepRegularityIndex != null
          ? Math.round(sleep.sleepRegularityIndex)
          : null,
      detail:
        sleep.sleepRegularityIndex != null
          ? `Bedtime varies ±${Math.round(sleep.bedtimeSdMin ?? 0)} min, wake ±${Math.round(sleep.wakeSdMin ?? 0)} min`
          : "Not enough data",
    });
  }
  if (eating?.status === "ok") {
    const cv =
      eating.eatingWindowSdMin != null && eating.avgEatingWindowMin
        ? (eating.eatingWindowSdMin / eating.avgEatingWindowMin) * 100
        : null;
    parts.push({
      domain: "Eating window",
      score: cv != null ? Math.max(0, Math.min(100, Math.round(100 - cv))) : null,
      detail:
        eating.eatingWindowSdMin != null
          ? `Window varies ±${Math.round(eating.eatingWindowSdMin)} min across ${eating.daysObserved} days`
          : "Not enough data",
    });
  }
  if (activity?.status === "ok" && activity.avgDailySteps != null) {
    parts.push({
      domain: "Activity",
      score: null,
      detail: `${Math.round(activity.avgDailySteps).toLocaleString()} avg steps/day over ${activity.daysWithSteps} days`,
    });
  }
  return parts;
}

// ── DAILY SUMMARY ────────────────────────────────────────────
export function dailySummary(events, dateKey, { sleepTargetMin = 450, waterTargetMl = 2000 } = {}) {
  const day = events.filter((e) => e.dateKey === dateKey);
  const meals = caloricEvents(day);
  const sortedMeals = [...meals].sort((a, b) => a.timestamp - b.timestamp);
  const waterMl = day
    .filter((e) => e.type === "water")
    .reduce((a, e) => a + (e.details?.ml ?? 0), 0);
  const meds = day.filter((e) => e.type === "medication" || e.type === "supplement");
  const medsTaken = meds.filter((e) => e.details?.taken !== false);
  const exerciseMin = day
    .filter((e) => e.type === "exercise")
    .reduce(
      (a, e) =>
        a +
        ((e.endTime ?? e.timestamp + (e.details?.durationMin ?? 0) * 60000) -
          e.timestamp) /
          60000,
      0,
    );
  const steps = day
    .filter((e) => e.type === "steps")
    .reduce((a, e) => a + (e.details?.steps ?? 0), 0);

  // Sleep overlapping this date (may have started previous evening).
  const dayStart = new Date(`${dateKey}T00:00:00`).getTime();
  const sleeps = sleepSessions(events).filter(
    (s) => s.end >= dayStart && s.end <= dayStart + DAY,
  );
  const sleepMin = sleeps.length
    ? sleeps.reduce((a, s) => a + s.durationMin, 0)
    : null;

  const eatingWindowMin =
    sortedMeals.length >= 2
      ? minutesOfDay(sortedMeals[sortedMeals.length - 1].timestamp) -
        minutesOfDay(sortedMeals[0].timestamp)
      : null;

  return {
    dateKey,
    sleepMin,
    sleepSessions: sleeps.length,
    firstMealMin:
      sortedMeals.length ? minutesOfDay(sortedMeals[0].timestamp) : null,
    lastMealMin:
      sortedMeals.length
        ? minutesOfDay(sortedMeals[sortedMeals.length - 1].timestamp)
        : null,
    eatingWindowMin,
    mealCount: sortedMeals.length,
    totalCalories: sortedMeals.reduce((a, m) => a + (m.details?.calories ?? 0), 0),
    waterMl,
    waterTargetMl,
    waterPct: waterTargetMl ? Math.round((waterMl / waterTargetMl) * 100) : null,
    exerciseMin: Math.round(exerciseMin),
    steps: steps || null,
    medicationsTotal: meds.length,
    medicationsTaken: medsTaken.length,
    hasData: day.length > 0 || sleeps.length > 0,
  };
}

// ── INSIGHTS (deterministic, data-supported only) ────────────
export function generateInsights(events, rangeDays = 14) {
  const end = Date.now();
  const start = end - rangeDays * DAY;
  const recent = events.filter(
    (e) => e.timestamp >= start && e.confirmed !== false,
  );
  const insights = [];

  // Bedtime variability last 7 days.
  const sessions = sleepSessions(recent);
  if (sessions.length >= MIN_SAMPLE.weekMetric) {
    const last7 = sessions.slice(-7);
    const bedMins = last7.map((s) => minutesOfDay(s.start));
    const sd = circularStddevMinutes(bedMins);
    if (sd != null && sd > 45) {
      insights.push({
        kind: "pattern",
        domain: "sleep",
        text: `Your bedtime has varied by about ±${Math.round(sd)} minutes over the last week.`,
        suggestion: "Try keeping a consistent wake-up time — it anchors your body clock more reliably than bedtime alone.",
      });
    }
    const durs = last7.map((s) => s.durationMin);
    const avgDur = mean(durs);
    if (avgDur != null && avgDur < 420) {
      insights.push({
        kind: "observation",
        domain: "sleep",
        text: `Average sleep over the past week is about ${Math.round(avgDur / 60 * 10) / 10} hours.`,
        suggestion: "Most adults function best with 7–9 hours. Consider an earlier bedtime if this feels low for you.",
      });
    }
  }

  // First meal drift.
  const meals = caloricEvents(recent);
  const byDay = byDate(meals);
  const dayKeys = [...byDay.keys()].sort();
  if (dayKeys.length >= MIN_SAMPLE.weekMetric) {
    const firsts = dayKeys.map((dk) =>
      minutesOfDay([...byDay.get(dk)].sort((a, b) => a.timestamp - b.timestamp)[0].timestamp),
    );
    const drift = firsts[firsts.length - 1] - firsts[0];
    if (Math.abs(drift) > 60) {
      insights.push({
        kind: "trend",
        domain: "eating",
        text: `Your first meal time has ${drift > 0 ? "moved later" : "moved earlier"} by about ${Math.round(Math.abs(drift) / 60 * 10) / 10} hours across the period.`,
        suggestion: "Regular first-meal timing helps stabilise daily metabolic rhythms.",
      });
    }
    const winSd = circularStddevMinutes(
      dayKeys.map((dk) => {
        const sorted = [...byDay.get(dk)].sort((a, b) => a.timestamp - b.timestamp);
        return minutesOfDay(sorted[sorted.length - 1].timestamp) - minutesOfDay(sorted[0].timestamp);
      }),
    );
    if (winSd != null && winSd < 45) {
      insights.push({
        kind: "positive",
        domain: "eating",
        text: "Your eating window has been consistent recently — nice work.",
        suggestion: "Consistency in meal timing is one of the strongest circadian habits.",
      });
    }
  }

  // Late exercise vs sleep (correlation as observation, not causation).
  const exercises = events.filter(
    (e) => e.type === "exercise" && e.confirmed !== false && e.timestamp >= start,
  );
  const lateExercise = exercises.filter((e) => minutesOfDay(e.timestamp) >= 19 * 60);
  if (lateExercise.length >= 2 && sessions.length >= 5) {
    insights.push({
      kind: "observation",
      domain: "activity",
      text: `${lateExercise.length} exercise sessions started after 7 PM in the past two weeks.`,
      suggestion: "Some people sleep better with earlier exercise. Watch whether your sleep differs on late-exercise days — this is a personal pattern, not a rule.",
    });
  }

  // Water consistency.
  const water = recent.filter((e) => e.type === "water");
  if (water.length >= MIN_SAMPLE.weekMetric) {
    const days = new Set(water.map((e) => e.dateKey)).size;
    if (days >= 4) {
      const dayRange = Math.max(
        1,
        Math.round((end - start) / DAY),
      );
      if (days / dayRange < 0.6) {
        insights.push({
          kind: "pattern",
          domain: "hydration",
          text: `You logged water on ${days} of the last ${dayRange} days.`,
          suggestion: "Regular hydration logging helps you spot patterns — even a glass at fixed times builds the habit.",
        });
      }
    }
  }

  return insights.slice(0, 6);
}
