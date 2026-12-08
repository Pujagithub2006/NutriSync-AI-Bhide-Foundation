import {
  sleepSessions,
  sleepAnalytics,
  eatingAnalytics,
  caloricEvents,
  dailySummary,
  hydrationAnalytics,
  generateInsights,
  minutesOfDay,
} from "./circadianAnalytics";

const DAY = 86400000;
function at(dateKey, h, m = 0) {
  return new Date(`${dateKey}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`).getTime();
}
function ev(type, timestamp, extra = {}) {
  const d = new Date(timestamp);
  const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return { id: Math.random().toString(36).slice(2), type, timestamp, endTime: null, dateKey, timezone: "local", source: "manual", confirmed: true, details: {}, createdAt: timestamp, updatedAt: timestamp, ...extra };
}

const D = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"];

describe("sleepAnalytics", () => {
  test("returns insufficient-data with <3 nights", () => {
    const sessions = sleepSessions([
      ev("sleep", at(D[0], 23), { endTime: at("2026-12-02", 6) }),
    ]);
    const r = sleepAnalytics(sessions);
    expect(r.status).toBe("insufficient-data");
  });

  test("computes duration, midpoint, regularity over 5 nights", () => {
    const events = [];
    for (let i = 0; i < 5; i++) {
      const start = at(D[i], 23, i * 10);
      const wake = new Date(start + DAY);
      wake.setHours(6 + i, 30, 0, 0);
      events.push(ev("sleep", start, { endTime: wake.getTime(), details: { nap: false } }));
    }
    const sessions = sleepSessions(events);
    expect(sessions.length).toBe(5);
    const r = sleepAnalytics(sessions);
    expect(r.status).toBe("ok");
    expect(r.avgDurationMin).toBeGreaterThan(400);
    expect(r.avgDurationMin).toBeLessThan(700);
    expect(r.sleepRegularityIndex).not.toBeNull();
    expect(r.socialJetLagMin).toBeNull(); // all weekdays
  });

  test("cross-midnight sleep handled", () => {
    const s = sleepSessions([
      ev("sleep", at("2026-12-01", 23, 30), { endTime: at("2026-12-02", 6, 45) }),
    ]);
    expect(s[0].durationMin).toBeCloseTo(435, 0);
  });
});

describe("eatingAnalytics", () => {
  test("ignores water and non-caloric events", () => {
    const events = [];
    for (const d of D) {
      events.push(ev("meal", at(d, 8), { details: { calories: 400 } }));
      events.push(ev("meal", at(d, 13), { details: { calories: 600 } }));
      events.push(ev("meal", at(d, 20), { details: { calories: 500 } }));
      events.push(ev("water", at(d, 10), { details: { ml: 300 } }));
      events.push(ev("meal", at(d, 16), { details: { calories: 0, name: "black coffee" } }));
    }
    const meals = caloricEvents(events);
    expect(meals.length).toBe(15);
    const r = eatingAnalytics(events);
    expect(r.status).toBe("ok");
    expect(r.avgFirstMealMin).toBeCloseTo(8 * 60, -1);
    expect(r.avgEatingWindowMin).toBeCloseTo(12 * 60, -1);
    expect(r.avgOccasions).toBeCloseTo(3, 0);
  });
});

describe("dailySummary", () => {
  test("aggregates a day correctly", () => {
    const dk = "2026-12-03";
    const events = [
      ev("sleep", at("2026-12-02", 23), { endTime: at(dk, 7), details: { nap: false } }),
      ev("meal", at(dk, 8), { details: { calories: 400, name: "poha" } }),
      ev("meal", at(dk, 20), { details: { calories: 600, name: "dinner" } }),
      ev("water", at(dk, 9), { details: { ml: 300 } }),
      ev("water", at(dk, 15), { details: { ml: 250 } }),
      ev("exercise", at(dk, 18), { details: { durationMin: 30, name: "walk" } }),
      ev("medication", at(dk, 8, 30), { details: { name: "metformin", taken: true } }),
    ];
    const s = dailySummary(events, dk);
    expect(s.sleepMin).toBeCloseTo(480, 0);
    expect(s.mealCount).toBe(2);
    expect(s.eatingWindowMin).toBeCloseTo(720, 0);
    expect(s.waterMl).toBe(550);
    expect(s.exerciseMin).toBeCloseTo(30, 0);
    expect(s.medicationsTaken).toBe(1);
    expect(s.hasData).toBe(true);
  });
});

describe("hydrationAnalytics", () => {
  test("insufficient when empty", () => {
    expect(hydrationAnalytics([], 2000).status).toBe("insufficient-data");
  });
  test("computes totals", () => {
    const events = [
      ev("water", at(D[0], 9), { details: { ml: 500 } }),
      ev("water", at(D[0], 15), { details: { ml: 500 } }),
      ev("water", at(D[1], 9), { details: { ml: 250 } }),
    ];
    const r = hydrationAnalytics(events, 2000);
    expect(r.status).toBe("ok");
    expect(r.avgDailyMl).toBeCloseTo(625, 0);
    expect(r.targetCompletionPct).toBe(31);
  });
});

describe("generateInsights", () => {
  test("returns array and handles empty data", () => {
    expect(Array.isArray(generateInsights([]))).toBe(true);
    expect(generateInsights([]).length).toBe(0);
  });
});
