// ─── assessments.js ──────────────────────────────────────────
// Assessment questionnaire definitions.
//
// IMPORTANT: Questions 1–103 reproduce the public ChronoPrakriti
// assessment wording verbatim as published at
// https://chronoprakriti.com/ChronoprakritiAssessment/ (accessed
// 2026-12-09). The scoring below is OUR OWN transparent exploratory
// method — it is NOT ChronoPrakriti's proprietary algorithm and this
// app does not claim clinical validation.
//
// The sleep questionnaire is a custom instrument created for this app.

export const DISCLAIMER =
  "These assessments are self-report lifestyle questionnaires for " +
  "personal reflection and tracking. They are not clinically validated " +
  "diagnostic tools and do not diagnose any medical condition.";

// ── Circadian lifestyle section (ChronoPrakriti Q1–25) ───────
export const CIRCADIANS_QUESTIONS = [
  {
    id: 1,
    text: "At what time do you wake up on work days?",
    options: [
      "Before 4 am",
      "Between 4 am to 6 am",
      "Between 6 am to 8 am",
      "Between 8 am to 10 am",
      "Between 10 am to 12 pm",
      "After 12 pm",
    ],
  },
  {
    id: 2,
    text: "At what time do you wake up on free days?",
    options: [
      "Before 4 am",
      "Between 4 am to 6 am",
      "Between 6 am to 8 am",
      "Between 8 am to 10 am",
      "Between 10 am to 12 pm",
      "After 12 pm",
    ],
  },
  {
    id: 3,
    text: "At what time do you sleep on work days?",
    options: [
      "Before 9 pm",
      "Between 9 pm to 10 pm",
      "Between 10 pm to 11 pm",
      "Between 11 pm to 12 am",
      "Between 12 am to 1 am",
      "After 1 am",
    ],
  },
  {
    id: 4,
    text: "At what time do you sleep on free days?",
    options: [
      "Before 9 pm",
      "Between 9 pm to 10 pm",
      "Between 10 pm to 11 pm",
      "Between 11 pm to 12 am",
      "Between 12 am to 1 am",
      "After 1 am",
    ],
  },
  {
    id: 5,
    text: "Ease of waking up assuming adequate environmental / physical conditions",
    options: ["Very easy", "Easy", "Not so easy", "Not at all easy"],
  },
  {
    id: 6,
    text: "Dependency on alarm clocks",
    options: [
      "Not at all dependent",
      "Slightly dependent",
      "Less dependent",
      "Highly dependent",
    ],
  },
  {
    id: 7,
    text: "Time spent reading book / using phone / laptop / watching TV etc before going to bed",
    options: ["Less than 30 min", "30 min - 1 hr", "1 hr - 2 hrs", "Beyond 2 hrs"],
  },
  {
    id: 8,
    text: "Duration taken to fall asleep",
    options: [
      "Less than 15 min",
      "15 min – 30 min",
      "30 min – 1 hr",
      "Beyond 1 hr",
    ],
  },
  {
    id: 9,
    text: "How alert do you feel in the first half an hour after waking up?",
    options: ["Most alert", "Alert", "Slightly alert", "Least alert"],
  },
  {
    id: 10,
    text: "How long does it take to attain complete alertness?",
    options: [
      "Less than 15 min",
      "15 min – 30 min",
      "30 min – 45 min",
      "45 min – 60 min",
      "More than 1 hr",
    ],
  },
  {
    id: 11,
    text: "How tired do you feel after first thirty minutes of waking up?",
    options: ["Least tired", "Slightly tired", "Tired", "Most tired"],
  },
  {
    id: 12,
    text: "There is every possibility of falling asleep during following situations in day time",
    options: [
      "Not applicable",
      "Sitting & Reading",
      "Between 8 am to 10 am",
      "Between 10 am to 12 pm",
      "After 12 pm",
    ],
  },
  {
    id: 13,
    text: "For some reason you have to go to bed several hours later than usual, but there is no need to wake up at any particular time next morning. You will prefer",
    options: [
      "Wake up at the usual time and not go back to sleep",
      "Wake up at the usual time and doze",
      "Wake up at the usual time and go back to sleep",
      "Wake up later than usual",
    ],
  },
  {
    id: 14,
    text: "One night you have to remain awake between 4 am to 6 am. You have no commitments next day, which suits you best?",
    options: [
      "Sleep before 4 am and remain awake after 6 am",
      "Sleep before 4 am and nap after 6 am",
      "Nap before 4 am and sleep after 6 am",
      "Not to go to bed till 6 am",
    ],
  },
  {
    id: 15,
    text: "You are required to be at your peak for a test which is going to be a mentally exhaustive test and lasting for two hours. Which two hours you will prefer, if you were free to plan your day?",
    options: [
      "Before 8 am",
      "Between 8 am to 10 am",
      "Between 11 am to 1 pm",
      "Between 3 pm to 5 pm",
      "Between 7 pm to 9 pm",
      "After 9 pm",
    ],
  },
  {
    id: 16,
    text: "If you were to work for 5 hours, what time slot would you prefer the most?",
    options: [
      "Before 7 am",
      "Between 7 am to 12 pm",
      "Between 10 am to 3 pm",
      "Between 1 pm to 6 pm",
      "Between 4 pm to 9 pm",
      "After 6 pm",
    ],
  },
  {
    id: 17,
    text: "When are you most active during your working hours?",
    options: ["First quarter", "Second quarter", "Third quarter", "Fourth quarter"],
  },
  {
    id: 18,
    text: "You have to do hours of physical work, which hours would you prefer to do it between?",
    options: [
      "Before 8 am",
      "Between 8 am to 10 am",
      "Between 3 pm to 5 pm",
      "Between 7 pm to 9 pm",
      "After 9 pm",
    ],
  },
  {
    id: 19,
    text: "You have decided to engage in some physical exercises, a friend suggests that you do this between 10.00 pm to 11.00 pm in the night twice a week. How do you think, you would like to perform?",
    options: [
      "Very difficult",
      "Difficult",
      "Slightly difficult",
      "Not at all difficult",
    ],
  },
  {
    id: 20,
    text: "How many hours of natural light are you exposed to on working days?",
    options: ["Beyond 4 hrs", "Between 2 hrs to 4 hrs", "Between 1 hr to 2 hrs", "Less than 1 hr"],
  },
  {
    id: 21,
    text: "How many hours of natural light are you exposed to on free days?",
    options: ["Beyond 4 hrs", "Between 2 hrs to 4 hrs", "Between 1 hr to 2 hrs", "Less than 1 hr"],
  },
  {
    id: 22,
    text: "How many hours of artificial lights are you exposed to on working days?",
    options: ["Less than 4 hrs", "Between 4 hrs to 6 hrs", "Between 6 hrs to 10 hrs", "More than 10 hrs"],
  },
  {
    id: 23,
    text: "How many hours of artificial light are you exposed to on holidays?",
    options: ["Less than 4 hrs", "Between 4 hrs to 6 hrs", "Between 6 hrs to 10 hrs", "More than 10 hrs"],
  },
  {
    id: 24,
    text: "Time of your dinner on work day",
    options: [
      "Between 7 pm to 8 pm",
      "Between 8 pm to 9 pm",
      "Between 9 pm to 10 pm",
      "After 10 pm",
    ],
  },
  {
    id: 25,
    text: "Time of your dinner on free day",
    options: [
      "Between 7 pm to 8 pm",
      "Between 8 pm to 9 pm",
      "Between 9 pm to 10 pm",
      "After 10 pm",
    ],
  },
];

// ── Prakriti sections (ChronoPrakriti Q26–103) ───────────────
// All Yes/No. Section maps to Vata / Pitta / Kapha tendency.
const yn = (id, text) => ({ id, text, options: ["Yes", "No"] });

export const PRAKRITI_SECTIONS = [
  {
    key: "vata",
    label: "Vata-associated characteristics",
    range: "Questions 26–50",
    questions: [
      yn(26, "Do your veins and tendons (muscle endings) all over the body are clearly visible?"),
      yn(27, "Do you make frequent movements of joints (jaws, knees etc)?"),
      yn(28, "Is there any sound on normal movement especially in knees or ankles?"),
      yn(29, "Do you have dry or rough eyes?"),
      yn(30, "Do you have / had unevenly arranged teeth?"),
      yn(31, "Are your nails dry and rough?"),
      yn(32, "Is your skin colour dark?"),
      yn(33, "Is your skin colour dusky?"),
      yn(34, "Is the colour of your eyes hazy white?"),
      yn(35, "Is texture of your hair (Scalp/Body hair/ Moustache) hard?"),
      yn(36, "Is the colour of your hair (Scalp/Body hair/ Moustache) dusky?"),
      yn(37, "Do you have crack skin on soles and/or palms?"),
      yn(38, "Are your eyes small?"),
      yn(39, "Are your nails small?"),
      yn(40, "Do your eyes remain half open during sleep?"),
      yn(41, "Is your body sensitive to excessive cold season?"),
      yn(42, "Do you frequently get dreams of walking /flying in the sky / mountains / dried water bodies / trees etc.?"),
      yn(43, "Do you walk fast?"),
      yn(44, "Do you respond promptly to given task?"),
      yn(45, "Is your voice harsh / cracked?"),
      yn(46, "Do you have frequent sleep disturbance?"),
      yn(47, "Do you have tendency towards constipation / hard stool?"),
      yn(48, "Do you often forget some important jobs / things like filling tuitions fees, electricity bills, important dates and later remember it?"),
      yn(49, "Do you have slightly anxious nature?"),
      yn(50, "Are you talkative?"),
    ],
  },
  {
    key: "pitta",
    label: "Pitta-associated characteristics",
    range: "Questions 51–75",
    questions: [
      yn(51, "Do you have pink tinge on nails and nail beds?"),
      yn(52, "Is your skin fair with wheatish tinge?"),
      yn(53, "Is the colour of your eyes reddish?"),
      yn(54, "Is texture of your hair (Scalp/Body hair/ Moustache) soft silky?"),
      yn(55, "Is the colour of your hair (Scalp/Body hair/ Moustache) brownish?"),
      yn(56, "Do you have moles, pimples, and freckles on your skin?"),
      yn(57, "Is your body sensitive to excessive heat/summer season?"),
      yn(58, "Is your body sensitive to excessive hot and spicy food items?"),
      yn(59, "Do you frequently get reddening of your eyes on exposure to heat and sunlight?"),
      yn(60, "Do you have a tendency of early hair loss / baldness?"),
      yn(61, "Do you have a tendency of greying of hair?"),
      yn(62, "Do you frequently get dreams of fire / lightning / gold / red flowers / falling of meteors etc.?"),
      yn(63, "Do you respond promptly to a given task?"),
      yn(64, "Is your voice feeble?"),
      yn(65, "Are you alert in sleep?"),
      yn(66, "Do you have a tendency towards slightly unformed/semi-solid stool?"),
      yn(67, "Do you have frequent feelings of hunger / frequent intake of food?"),
      yn(68, "Do you have intense body odour from armpits / mouth / head?"),
      yn(69, "Do you prefer cold over hot beverages?"),
      yn(70, "Is your touch warmer?"),
      yn(71, "Generally do you become restless if you don’t get food when you are hungry?"),
      yn(72, "Generally do you become restless if you don’t get water when you are thirsty?"),
      yn(73, "Do you have tendency towards profuse sweating?"),
      yn(74, "Do you lose your temper and become restless in unfavourable conditions?"),
      yn(75, "Are you a dominant speaker?"),
    ],
  },
  {
    key: "kapha",
    label: "Kapha-associated characteristics",
    range: "Questions 76–103",
    questions: [
      yn(76, "Do your veins and tendons (muscle endings) all over the body are clearly visible?"),
      yn(77, "Do you make frequent movements of joints (jaws, knees etc)?"),
      yn(78, "Is there any sound on normal movement especially in knees or ankles?"),
      yn(79, "Do you have glossy (Snigdha) eyes?"),
      yn(80, "Do you have / had evenly arranged teeth?"),
      yn(81, "Do you have glossy (Snigdha) nails?"),
      yn(82, "Is your skin colour fair?"),
      yn(83, "Is your skin glossy (Snigdha)?"),
      yn(84, "Is the colour of your eyes milky white?"),
      yn(85, "Is texture of your hair (Scalp/Body hair/ Moustache) oily?"),
      yn(86, "Is the colour of your hair (Scalp/Body hair/ Moustache) black?"),
      yn(87, "Do you have smooth & soft skin on soles and on palms?"),
      yn(88, "Are your eyes big?"),
      yn(89, "Are your nails big?"),
      yn(90, "Is your forehead broader than width of four horizontal fingers?"),
      yn(91, "You do not face a problem of hair fall."),
      yn(92, "Do you frequently get dreams of water bodies / lotus / water birds swan, duck etc.?"),
      yn(93, "Do you walk slowly?"),
      yn(94, "Do you need some time to respond to a given task?"),
      yn(95, "Is your voice deep?"),
      yn(96, "Is your sleep deep?"),
      yn(97, "Do you generally get well-formed soft stools?"),
      yn(98, "Are you able to tolerate your hunger?"),
      yn(99, "Do you need less water?"),
      yn(100, "Do you have a tendency of less sweating?"),
      yn(101, "Do you generally forget some important jobs / things like filling tuition's fees, electricity bills, important dates and later remember it?"),
      yn(102, "Do you remain calm and respond peacefully to unfavourable conditions?"),
      yn(103, "Do you prefer not to talk much?"),
    ],
  },
];

// ── Sleep questionnaire (custom, clearly labelled) ───────────
export const SLEEP_QUESTIONS = [
  {
    id: "bedtime",
    text: "What time do you usually go to bed on work nights?",
    type: "time",
  },
  {
    id: "sleepOnset",
    text: "About how long does it usually take you to fall asleep?",
    options: ["Less than 15 min", "15–30 min", "30–60 min", "More than 1 hr"],
  },
  {
    id: "wakeTime",
    text: "What time do you usually wake up on workdays?",
    type: "time",
  },
  {
    id: "freeBedtime",
    text: "What time do you usually go to bed on free days / weekends?",
    type: "time",
  },
  {
    id: "freeWake",
    text: "What time do you usually wake up on free days / weekends?",
    type: "time",
  },
  {
    id: "awakenings",
    text: "How often do you wake up during the night?",
    options: ["Rarely or never", "Once or twice a week", "Most nights", "Every night"],
  },
  {
    id: "quality",
    text: "Overall, how would you rate your sleep quality?",
    options: ["Very poor", "Poor", "Fair", "Good", "Very good"],
  },
  {
    id: "daytimeSleepiness",
    text: "How sleepy do you feel during the day?",
    options: ["Not at all", "Slightly", "Moderately", "Very", "Extremely"],
  },
  {
    id: "naps",
    text: "How often do you nap?",
    options: ["Never", "Rarely", "A few times a week", "Daily"],
  },
  {
    id: "consistency",
    text: "How consistent is your sleep schedule week to week?",
    options: ["Very consistent", "Mostly consistent", "Somewhat consistent", "Inconsistent"],
  },
  {
    id: "targetHours",
    text: "How many hours of sleep are you aiming for? (optional)",
    type: "number",
    optional: true,
  },
];

// ── Scoring ──────────────────────────────────────────────────

/** Time-range option → representative minutes since midnight (midpoint). */
export function circadianTimeMidpoint(optionText) {
  const t = optionText.toLowerCase();
  if (t.includes("before 4")) return 2 * 60;
  if (t.includes("4 am to 6")) return 5 * 60;
  if (t.includes("6 am to 8")) return 7 * 60;
  if (t.includes("8 am to 10")) return 9 * 60;
  if (t.includes("10 am to 12")) return 11 * 60;
  if (t.includes("after 12 pm")) return 13 * 60;
  if (t.includes("before 7")) return 6 * 60;
  if (t.includes("7 am to 12")) return 9.5 * 60;
  if (t.includes("10 am to 3")) return 12.5 * 60;
  if (t.includes("1 pm to 6")) return 15.5 * 60;
  if (t.includes("4 pm to 9")) return 18.5 * 60;
  if (t.includes("after 6")) return 20 * 60;
  if (t.includes("before 8 am") || t.includes("before 8")) return 7 * 60;
  if (t.includes("8 am to 10")) return 9 * 60;
  if (t.includes("11 am to 1")) return 12 * 60;
  if (t.includes("3 pm to 5")) return 16 * 60;
  if (t.includes("7 pm to 9")) return 20 * 60;
  if (t.includes("after 9")) return 22 * 60;
  if (t.includes("before 9 pm")) return 20.5 * 60;
  if (t.includes("9 pm to 10")) return 21.5 * 60;
  if (t.includes("10 pm to 11")) return 22.5 * 60;
  if (t.includes("11 pm to 12")) return 23.5 * 60;
  if (t.includes("12 am to 1")) return 0.5 * 60;
  if (t.includes("after 1 am")) return 2 * 60;
  if (t.includes("7 pm to 8")) return 19.5 * 60;
  if (t.includes("8 pm to 9")) return 20.5 * 60;
  if (t.includes("9 pm to 10")) return 21.5 * 60;
  if (t.includes("after 10")) return 23 * 60;
  return null;
}

/**
 * Exploratory circadian profile from Q1–25 answers.
 * Returns a descriptive summary — NOT a diagnosis or validated score.
 */
export function scoreCircadian(answers) {
  // answers: { [questionId]: optionText }
  const get = (id) => answers[id];

  const workWake = circadianTimeMidpoint(get(1));
  const freeWake = circadianTimeMidpoint(get(2));
  const workSleep = circadianTimeMidpoint(get(3));
  const freeSleep = circadianTimeMidpoint(get(4));
  const socialJetLagMin =
    workWake != null && freeWake != null ? Math.abs(freeWake - workWake) : null;

  // Preferred mental peak: map Q15 preference.
  const peakPref = get(15);
  let peakWindow = null;
  if (peakPref) {
    const m = circadianTimeMidpoint(peakPref);
    peakWindow = m != null ? `${Math.floor(m / 60)}:00` : null;
  }

  const chronotypeHint = (() => {
    if (workWake == null) return null;
    if (workWake < 6 * 60) return "Early-rising tendency";
    if (workWake < 9 * 60) return "Morning-leaning tendency";
    if (workWake < 11 * 60) return "Later-rising tendency";
    return "Evening-leaning tendency";
  })();

  const flags = [];
  if (get(6)?.startsWith("Highly")) flags.push("High dependence on alarms");
  if (get(8)?.includes("Beyond 1 hr")) flags.push("Long sleep-onset latency reported");
  if (get(7)?.includes("Beyond 2 hrs") || get(7)?.includes("1 hr - 2"))
    flags.push("Extended evening screen/media time before bed");
  if (socialJetLagMin != null && socialJetLagMin > 90)
    flags.push(`Large workday/free-day wake-time difference (~${Math.round(socialJetLagMin / 60 * 10) / 10}h)`);
  if (get(24)?.includes("After 10") || get(25)?.includes("After 10"))
    flags.push("Late dinner reported");

  return {
    chronotypeHint,
    workWakeMin: workWake,
    freeWakeMin: freeWake,
    workSleepMin: workSleep,
    freeSleepMin: freeSleep,
    socialJetLagMin,
    peakWindow,
    flags,
    disclaimer: DISCLAIMER,
    method:
      "Exploratory descriptive summary computed from questionnaire responses. " +
      "Not a validated chronotype instrument.",
  };
}

/**
 * Exploratory Prakriti profile.
 * Method: percentage of "Yes" answers within each dosha section.
 * Transparent and configurable — NOT ChronoPrakriti's algorithm.
 */
export function scorePrakriti(answers) {
  const result = {};
  let dominant = null;
  let dominantPct = -1;
  for (const section of PRAKRITI_SECTIONS) {
    const yes = section.questions.filter(
      (q) => answers[q.id] === "Yes",
    ).length;
    const total = section.questions.length;
    const pct = Math.round((yes / total) * 100);
    result[section.key] = { yes, total, pct };
    if (pct > dominantPct) {
      dominantPct = pct;
      dominant = section.key;
    }
  }
  const sum =
    result.vata.pct + result.pitta.pct + result.kapha.pct || 1;
  return {
    doshas: result,
    dominant,
    normalized: {
      vata: Math.round((result.vata.pct / sum) * 100),
      pitta: Math.round((result.pitta.pct / sum) * 100),
      kapha: Math.round((result.kapha.pct / sum) * 100),
    },
    method:
      "Exploratory scoring: % of 'Yes' responses per section, then normalised " +
      "across the three sections. This is not ChronoPrakriti's proprietary " +
      "scoring and is not clinically validated.",
    disclaimer: DISCLAIMER,
  };
}

/**
 * Adaptive Prakriti scoring: % of "Yes" over the items ACTUALLY asked
 * per section (not the full 25/28). Honest about partial coverage.
 */
export function scorePrakritiAdaptive(answers, askedIds) {
  const asked = new Set([...askedIds].map(String));
  const result = {};
  let dominant = null;
  let dominantPct = -1;
  let askedTotal = 0;
  for (const section of PRAKRITI_SECTIONS) {
    const askedQs = section.questions.filter((q) => asked.has(String(q.id)));
    const yes = askedQs.filter((q) => answers[q.id] === "Yes").length;
    const total = askedQs.length;
    askedTotal += total;
    const pct = total ? Math.round((yes / total) * 100) : 0;
    result[section.key] = { yes, total, pct, fullTotal: section.questions.length };
    if (pct > dominantPct) {
      dominantPct = pct;
      dominant = section.key;
    }
  }
  const sum =
    result.vata.pct + result.pitta.pct + result.kapha.pct || 1;
  return {
    doshas: result,
    dominant,
    normalized: {
      vata: Math.round((result.vata.pct / sum) * 100),
      pitta: Math.round((result.pitta.pct / sum) * 100),
      kapha: Math.round((result.kapha.pct / sum) * 100),
    },
    adaptive: true,
    askedCount: askedTotal,
    fullCount: PRAKRITI_SECTIONS.reduce((a, s) => a + s.questions.length, 0),
    method:
      "Adaptive exploratory scoring: % of 'Yes' responses over the items " +
      "actually asked per section (sequential beta-binomial stopping), then " +
      "normalised across sections. Provisional heuristics — not calibrated " +
      "IRT and not ChronoPrakriti's proprietary scoring.",
    disclaimer: DISCLAIMER,
  };
}

/** Sleep questionnaire → metrics. */
export function scoreSleepQuestionnaire(answers) {
  const toMin = (t) => {
    if (!t) return null;
    const [h, m] = String(t).split(":").map(Number);
    return (h % 24) * 60 + (m || 0);
  };
  const bed = toMin(answers.bedtime);
  const wake = toMin(answers.wakeTime);
  const freeBed = toMin(answers.freeBedtime);
  const freeWake = toMin(answers.freeWake);

  // Estimated duration: if wake < bed, assume wake is next day.
  let durationMin = null;
  if (bed != null && wake != null) {
    durationMin = wake <= bed ? wake + 1440 - bed : wake - bed;
  }
  let freeDurationMin = null;
  if (freeBed != null && freeWake != null) {
    freeDurationMin =
      freeWake <= freeBed ? freeWake + 1440 - freeBed : freeWake - freeBed;
  }

  // Midpoint in minutes after bedtime-day midnight.
  const midpoint =
    bed != null && durationMin != null ? bed + durationMin / 2 : null;
  const freeMidpoint =
    freeBed != null && freeDurationMin != null
      ? freeBed + freeDurationMin / 2
      : null;
  const socialJetLagMin =
    midpoint != null && freeMidpoint != null
      ? Math.abs(freeMidpoint - midpoint)
      : null;

  const targetHours = answers.targetHours ? Number(answers.targetHours) : null;

  return {
    estimatedDurationMin: durationMin,
    freeDayDurationMin: freeDurationMin,
    sleepMidpointMin: midpoint,
    socialJetLagMin,
    sleepDebtMin:
      durationMin != null && targetHours
        ? Math.max(0, targetHours * 60 - durationMin)
        : null,
    targetHours,
    disclaimer: DISCLAIMER,
    assumptions:
      "Duration assumes wake time falls after bedtime (overnight). " +
      "Sleep debt assumes the self-reported target is the desired duration " +
      "for a single night — a simplification, not a clinical measure.",
  };
}
