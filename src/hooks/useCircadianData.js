// ─── useCircadianData.js ─────────────────────────────────────
// Shared hook: loads events for a day or range, plus profile,
// and computes circadian analytics once.
import { useState, useEffect, useCallback, useMemo } from "react";
import { eventStore, assessmentStore } from "../services/events";
import { storage } from "../utils/storage";
import {
  sleepSessions,
  sleepAnalytics,
  eatingAnalytics,
  activityAnalytics,
  lightAnalytics,
  hydrationAnalytics,
  wellbeingAnalytics,
  dailySummary,
  generateInsights,
  dateKeyOf,
} from "../utils/circadianAnalytics";

export function todayKey() {
  return dateKeyOf(Date.now());
}

export function shiftDateKey(dateKey, days) {
  const d = new Date(`${dateKey}T12:00:00`);
  d.setDate(d.getDate() + days);
  return dateKeyOf(d.getTime());
}

export function useProfile(uid) {
  const [profile, setProfile] = useState(() => storage.getProfile() || {});
  useEffect(() => {
    let live = true;
    (async () => {
      const p = await storage.loadProfile(uid);
      if (live && p) setProfile(p);
    })();
    return () => {
      live = false;
    };
  }, [uid]);
  return [profile, setProfile];
}

/** Load events for a single dateKey. */
export function useDayEvents(uid, dateKey, refreshToken = 0) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    const evts = await eventStore.forDate(uid, dateKey);
    setEvents(evts);
    setLoading(false);
  }, [uid, dateKey]);

  useEffect(() => {
    reload();
  }, [reload, refreshToken]);

  return { events, loading, reload, setEvents };
}

/** Load events across a range (default: last 30 days through today). */
export function useRangeEvents(uid, { days = 30, endDateKey = todayKey(), refreshToken = 0 } = {}) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  const range = useMemo(() => {
    const end = new Date(`${endDateKey}T23:59:59`).getTime();
    const start = new Date(`${shiftDateKey(endDateKey, -(days - 1))}T00:00:00`).getTime();
    return { start, end };
  }, [days, endDateKey]);

  const reload = useCallback(async () => {
    setLoading(true);
    // Load a wider window so sleep sessions starting the prior evening are included.
    const evts = await eventStore.forRange(uid, range.start - 24 * 3600e3, range.end);
    setEvents(evts.filter((e) => e.timestamp <= range.end));
    setLoading(false);
  }, [uid, range.start, range.end]);

  useEffect(() => {
    reload();
  }, [reload, refreshToken]);

  return { events, loading, reload, setEvents, range };
}

/** Load saved assessment results (circadian, sleep, prakriti). */
export function useAssessments(uid, refreshToken = 0) {
  const [assessments, setAssessments] = useState({});
  useEffect(() => {
    let live = true;
    (async () => {
      const [c, s, p] = await Promise.all([
        assessmentStore.load(uid, "circadian"),
        assessmentStore.load(uid, "sleep"),
        assessmentStore.load(uid, "prakriti"),
      ]);
      if (!live) return;
      setAssessments({
        circadian: c?.result || null,
        sleep: s?.result || null,
        prakriti: p?.result || null,
        done: !!(c?.result || s?.result || p?.result),
      });
    })();
    return () => { live = false; };
  }, [uid, refreshToken]);
  return assessments;
}

/** Compute all circadian analytics for a set of events. */
export function useAnalytics(events, profile) {
  return useMemo(() => {
    const sleepTargetMin = profile?.sleepTargetHours
      ? profile.sleepTargetHours * 60
      : null;
    const waterTargetMl = profile?.waterTargetMl ?? 2000;
    const sessions = sleepSessions(events);
    return {
      sleep: sleepAnalytics(sessions, { sleepTargetMin }),
      eating: eatingAnalytics(events),
      activity: activityAnalytics(events),
      light: lightAnalytics(events),
      hydration: hydrationAnalytics(events, waterTargetMl),
      wellbeing: wellbeingAnalytics(events),
      insights: generateInsights(events),
    };
  }, [events, profile]);
}

export { dailySummary, dateKeyOf, sleepSessions };
