// ─── adaptiveMeta.js ────────────────────────────────────────
// Metadata for the adaptive assessment engine.
// Provisional heuristics only — NO calibrated IRT parameters exist yet.
// See OPTIMIZED_QUESTIONNAIRE.md for the full design rationale.

// ── Circadian (Q1–25) ────────────────────────────────────────
// priority: lower = asked earlier. group: redundancy group with cap.
// params: parameters this item contributes to.
export const CIRC_META = {
  1:  { params: ["workWakeTime"], priority: 1 },
  3:  { params: ["workSleepTime"], priority: 2 },
  2:  { params: ["freeWakeTime"], priority: 3 },
  4:  { params: ["freeSleepTime"], priority: 4 },
  6:  { params: ["alarmDependence"], priority: 5 },
  15: { params: ["chronotypePreference", "peakWindow"], priority: 6 },
  8:  { params: ["sleepOnsetLatency"], priority: 7 },
  7:  { params: ["eveningMediaUse"], priority: 8 },
  12: { params: ["daytimeSleepiness"], priority: 9, naOption: true },
  20: { params: ["naturalLight"], priority: 10, group: "naturalLight", groupCap: 1 },
  11: { params: ["morningAlertness"], priority: 11, group: "alertAM", groupCap: 1 },
  24: { params: ["lateDinner"], priority: 12, group: "dinner", groupCap: 1 },
  18: { params: ["physicalPeak"], priority: 13, group: "physicalPref", groupCap: 1 },
  16: { params: ["chronotypePreference"], priority: 14, group: "workPref", groupCap: 1 },
  22: { params: ["artificialLight"], priority: 15, group: "artLight", groupCap: 1 },
  13: { params: ["chronotypePreference"], priority: 16, group: "chronoScenario", groupCap: 1 },
  9:  { params: ["morningAlertness"], priority: 30, group: "alertAM", groupCap: 1 },
  5:  { params: ["morningAlertness"], priority: 31, group: "alertAM", groupCap: 1 },
  10: { params: ["morningAlertness"], priority: 32, group: "alertAM", groupCap: 1 },
  17: { params: ["chronotypePreference"], priority: 33, group: "workPref", groupCap: 1 },
  14: { params: ["chronotypePreference"], priority: 34, group: "chronoScenario", groupCap: 1 },
  19: { params: ["exerciseTolerance"], priority: 40, group: "exercisePref", groupCap: 1 },
  21: { params: ["naturalLight"], priority: 41, group: "naturalLight", groupCap: 1 },
  23: { params: ["artificialLight"], priority: 42, group: "artLight", groupCap: 1 },
  25: { params: ["lateDinner"], priority: 43, group: "dinner", groupCap: 1 },
};

// Parameter requirements: min direct answers needed (0 = optional/informational).
export const PARAM_REQ = {
  workWakeTime: 1, freeWakeTime: 1, workSleepTime: 1, freeSleepTime: 1,
  alarmDependence: 1, chronotypePreference: 2, peakWindow: 1,
  sleepOnsetLatency: 1, eveningMediaUse: 1, daytimeSleepiness: 1,
  morningAlertness: 1, naturalLight: 1, artificialLight: 1,
  lateDinner: 1, physicalPeak: 1,
  exerciseTolerance: 0, // optional — reported as not assessed if skipped
  socialJetLag: 0,       // derived, not asked directly
};

// Relative importance weights for information-gain scoring.
export const PARAM_W = {
  workWakeTime: 5, workSleepTime: 5, freeWakeTime: 4, freeSleepTime: 4,
  sleepOnsetLatency: 4, chronotypePreference: 4, alarmDependence: 3,
  eveningMediaUse: 3, daytimeSleepiness: 3, peakWindow: 3,
  lateDinner: 2, morningAlertness: 2, naturalLight: 2,
  artificialLight: 1.5, physicalPeak: 1.5, exerciseTolerance: 0.5,
};

export const CIRCADIAN_CAP = 16;

// Generated follow-up (clearly app-generated, not ChronoPrakriti).
export const CIRC_GENERATED = [
  {
    id: "gen-screen-before-bed",
    gen: true,
    text: "Do you use phones, laptops or watch TV within 30 minutes before bed?",
    options: ["Yes", "No"],
    params: ["eveningMediaUse"],
    priority: 50,
    trigger: (answers) => {
      const a = answers[8];
      return a === "30 min – 1 hr" || a === "Beyond 1 hr";
    },
  },
];

// ── Sleep (11 items) ─────────────────────────────────────────
export const SLEEP_META = {
  bedtime:          { params: ["bedtime"], priority: 1 },
  wakeTime:         { params: ["wakeTime"], priority: 2 },
  sleepOnset:       { params: ["sleepOnsetLatency"], priority: 3 },
  freeBedtime:      { params: ["freeBedtime"], priority: 8 },
  freeWake:         { params: ["freeWake"], priority: 9 },
  daytimeSleepiness:{ params: ["daytimeSleepiness"], priority: 4 },
  quality:          { params: ["sleepQuality"], priority: 5 },
  awakenings:       { params: ["awakenings"], priority: 6 },
  naps:             { params: ["naps"], priority: 10, conditional: "napCheck" },
  consistency:      { params: ["consistency"], priority: 11 },
  targetHours:      { params: ["targetHours"], priority: 12, optional: true },
};

export const SLEEP_PARAM_REQ = {
  bedtime: 1, wakeTime: 1, freeBedtime: 1, freeWake: 1,
  sleepOnsetLatency: 1, daytimeSleepiness: 1, sleepQuality: 1,
  awakenings: 1, naps: 1, consistency: 0, targetHours: 1,
};

export const SLEEP_PARAM_W = {
  bedtime: 5, wakeTime: 5, freeBedtime: 3, freeWake: 3,
  sleepOnsetLatency: 3, daytimeSleepiness: 3, sleepQuality: 2,
  awakenings: 2, naps: 1.5, consistency: 0.5, targetHours: 2,
};

// ── Prakriti (Q26–103) ───────────────────────────────────────
// Provisional discrimination ordering per section (sub-domain spread).
// Lower rank = asked earlier. NOT calibrated IRT — heuristic only.
export const PRAKRITI_RANK = {
  vata: [42, 49, 47, 46, 26, 45, 48, 50, 27, 29, 41, 43, 32, 35, 31, 37, 30, 38, 39, 40, 33, 36, 44, 34, 28],
  pitta: [62, 74, 67, 73, 57, 58, 68, 60, 61, 56, 65, 66, 69, 70, 71, 72, 75, 64, 51, 52, 53, 54, 55, 59, 63],
  kapha: [92, 102, 96, 97, 99, 100, 98, 103, 93, 94, 95, 91, 90, 88, 89, 87, 82, 83, 84, 85, 86, 79, 80, 81, 76, 77, 78, 101],
};

// Duplicate pairs across sections — only the first asked counts.
export const DUP_GROUPS = [[26, 76], [27, 77], [28, 78], [44, 63], [48, 101]];

export const PRAKRITI_SECTION_CAP = 10;
export const PRAKRITI_CI_HALFWIDTH = 0.22; // 90% CI half-width on %Yes proportion
