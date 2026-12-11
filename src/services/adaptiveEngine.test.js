import {
  selectNext,
  isComplete,
  adaptiveSummary,
  knownParamsFromDocs,
} from "./adaptiveEngine";
import { PRAKRITI_SECTIONS } from "../data/assessments";
import { DUP_GROUPS } from "../data/adaptiveMeta";

function answerFor(q) {
  if (q.type === "time") return q.id === "bedtime" || q.id === "freeBedtime" ? "23:00" : "07:00";
  if (q.type === "number") return "7.5";
  if (!q.options) return "Yes";
  return q.options[Math.floor(q.options.length / 2)];
}

function runAll(kind, knownParams = {}) {
  const answers = {};
  const asked = new Set();
  let guard = 0;
  while (guard++ < 200) {
    const q = selectNext(kind, answers, asked, knownParams);
    if (!q) break;
    asked.add(String(q.id));
    answers[q.id] = answerFor(q);
  }
  return { answers, asked };
}

describe("adaptiveEngine", () => {
  test("circadian asks core timing questions and stays under cap", () => {
    const { asked } = runAll("circadian");
    expect(asked.size).toBeGreaterThanOrEqual(8);
    expect(asked.size).toBeLessThanOrEqual(16);
    for (const id of ["1", "2", "3", "4", "6"]) expect(asked.has(id)).toBe(true);
  });

  test("sleep covers scorer-required inputs and stays small", () => {
    const { asked } = runAll("sleep");
    expect(asked.size).toBeLessThanOrEqual(11);
    for (const id of ["bedtime", "wakeTime", "freeBedtime", "freeWake"]) {
      expect(asked.has(id)).toBe(true);
    }
  });

  test("prakriti interleaves sections, caps items, and never double-asks duplicates", () => {
    const { answers, asked } = runAll("prakriti");
    const askedArr = [...asked].map(Number);
    expect(askedArr.length).toBeGreaterThanOrEqual(15);
    expect(askedArr.length).toBeLessThanOrEqual(30);
    for (const group of DUP_GROUPS) {
      const hits = group.filter((id) => asked.has(String(id)));
      expect(hits.length).toBeLessThanOrEqual(1);
    }
    const sectionsHit = new Set(
      PRAKRITI_SECTIONS.filter((s) => s.questions.some((q) => asked.has(String(q.id)))).map((s) => s.key),
    );
    expect(sectionsHit.size).toBe(3);
  });

  test("cross-assessment params suppress duplicate questions", () => {
    const docs = { sleep: { answers: { sleepOnset: "30–60 min", daytimeSleepiness: "Moderately" } } };
    const known = knownParamsFromDocs("circadian", docs);
    expect(known.sleepOnsetLatency).toBeTruthy();
    const { asked } = runAll("circadian", known);
    expect(asked.has("8")).toBe(false); // Q8 sleep latency already known
  });

  test("summary reports reduction and honest uncovered params", () => {
    const { answers, asked } = runAll("circadian");
    const s = adaptiveSummary("circadian", answers, asked, {});
    expect(s.mode).toBe("adaptive");
    expect(s.reductionPct).toBeGreaterThan(0);
    expect(s.asked).toBe(asked.size);
  });

  test("isComplete agrees with selectNext exhaustion", () => {
    const { answers, asked } = runAll("sleep");
    expect(isComplete("sleep", answers, asked, {})).toBe(true);
    expect(selectNext("sleep", answers, asked, {})).toBeNull();
  });
});
