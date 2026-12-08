#!/usr/bin/env python3
"""
features.py — Feature engineering over canonical event rows.

Produces one row per participant per date with circadian features:
  sleep_duration_min, sleep_midpoint_min, bedtime_min, wake_min,
  first_meal_min, last_meal_min, eating_window_min, meal_count,
  total_kcal, water_ml, exercise_min, steps, light_hours,
  evening_screen_min, meds_taken, meds_total, mood_avg, energy_avg

Missing data stays missing (empty), never zero-filled.

Usage:
  python pipeline/features.py dataset/processed/events.csv --out dataset/processed/daily_features.csv
"""
import argparse
import csv
import json
import math
import os
from collections import defaultdict
from datetime import datetime, timezone


def ms_to_min_of_day(ts_ms, tz_offset_min=0):
    """Minutes since local midnight. tz_offset_min: minutes east of UTC."""
    dt = datetime.fromtimestamp(ts_ms / 1000 + tz_offset_min * 60, tz=timezone.utc)
    return dt.hour * 60 + dt.minute + dt.second / 60


def load_events(path):
    with open(path, newline="", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            try:
                row["timestamp_ms"] = int(float(row["timestamp_ms"]))
                row["end_time_ms"] = int(float(row["end_time_ms"])) if row.get("end_time_ms") else None
                row["details"] = json.loads(row.get("details_json") or "{}")
            except Exception:
                continue
            yield row


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input")
    ap.add_argument("--out", required=True)
    args = ap.parse_args()
    os.makedirs(os.path.dirname(args.out) or ".", exist_ok=True)

    # (participant, date) -> accumulator
    days = defaultdict(lambda: defaultdict(list))
    for e in load_events(args.input):
        days[(e["participant_id"], e["date_key"])][e["type"]].append(e)

    out_fields = [
        "participant_id", "date_key",
        "sleep_duration_min", "sleep_midpoint_min", "bedtime_min", "wake_min",
        "first_meal_min", "last_meal_min", "eating_window_min", "meal_count", "total_kcal",
        "water_ml", "exercise_min", "steps",
        "natural_light_hours", "evening_screen_min",
        "meds_taken", "meds_total", "mood_avg", "energy_avg",
        "n_events",
    ]

    rows = []
    for (pid, dk), by_type in sorted(days.items()):
        rec = {"participant_id": pid, "date_key": dk}
        ev_count = sum(len(v) for v in by_type.values())
        rec["n_events"] = ev_count

        # Sleep: prefer longest confirmed non-nap session.
        sleeps = [e for e in by_type.get("sleep", []) if e["details"].get("nap") is not True]
        if sleeps:
            s = max(sleeps, key=lambda e: (e["end_time_ms"] or 0) - e["timestamp_ms"])
            end = s["end_time_ms"] or s["timestamp_ms"] + (s["details"].get("durationMin") or 0) * 60000
            dur = (end - s["timestamp_ms"]) / 60000
            rec["sleep_duration_min"] = round(dur, 1)
            rec["bedtime_min"] = round(ms_to_min_of_day(s["timestamp_ms"]), 1)
            rec["wake_min"] = round(ms_to_min_of_day(end), 1)
            rec["sleep_midpoint_min"] = round(ms_to_min_of_day(s["timestamp_ms"] + (end - s["timestamp_ms"]) / 2), 1)

        # Caloric meals only.
        meals = [e for e in by_type.get("meal", []) if (e["details"].get("calories") or 0) > 0]
        if meals:
            meals.sort(key=lambda e: e["timestamp_ms"])
            first = ms_to_min_of_day(meals[0]["timestamp_ms"])
            last = ms_to_min_of_day(meals[-1]["timestamp_ms"])
            rec["first_meal_min"] = round(first, 1)
            rec["last_meal_min"] = round(last, 1)
            rec["eating_window_min"] = round(last - first, 1) if last >= first else None
            rec["meal_count"] = len(meals)
            rec["total_kcal"] = sum(e["details"].get("calories") or 0 for e in meals)

        water = by_type.get("water", [])
        if water:
            rec["water_ml"] = sum(e["details"].get("ml") or 0 for e in water)

        ex = by_type.get("exercise", [])
        if ex:
            total = 0
            for e in ex:
                end = e["end_time_ms"] or e["timestamp_ms"] + (e["details"].get("durationMin") or 30) * 60000
                total += (end - e["timestamp_ms"]) / 60000
            rec["exercise_min"] = round(total, 1)

        steps = by_type.get("steps", [])
        if steps:
            rec["steps"] = sum(e["details"].get("steps") or 0 for e in steps)

        lights = [e for e in by_type.get("light", []) if e["details"].get("kind") == "natural"]
        if lights:
            rec["natural_light_hours"] = round(sum(e["details"].get("hours") or 0 for e in lights), 2)
        screens = [e for e in by_type.get("screen", []) if ms_to_min_of_day(e["timestamp_ms"]) >= 19 * 60]
        if screens:
            rec["evening_screen_min"] = sum(e["details"].get("minutes") or 0 for e in screens)

        meds = by_type.get("medication", []) + by_type.get("supplement", [])
        if meds:
            rec["meds_total"] = len(meds)
            rec["meds_taken"] = sum(1 for e in meds if e["details"].get("taken", True))

        for etype, key in (("mood", "mood_avg"), ("energy", "energy_avg")):
            vals = [e["details"].get("score") for e in by_type.get(etype, []) if e["details"].get("score") is not None]
            if vals:
                rec[key] = round(sum(vals) / len(vals), 2)

        rows.append(rec)

    with open(args.out, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=out_fields)
        w.writeheader()
        w.writerows(rows)

    print(f"Wrote {len(rows)} participant-day rows -> {args.out}")


if __name__ == "__main__":
    main()
