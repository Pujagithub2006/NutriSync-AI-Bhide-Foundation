#!/usr/bin/env python3
"""
analytics.py — Aggregate dataset analytics over daily features.
Produces a markdown summary + CSV of per-participant aggregates.

Usage:
  python pipeline/analytics.py dataset/processed/daily_features.csv --out dataset/analytics/
"""
import argparse
import csv
import json
import math
import os
from collections import defaultdict


def mean(xs):
    xs = list(xs)
    return sum(xs) / len(xs) if xs else None


def pct(part, whole):
    return round(100 * part / whole, 1) if whole else 0


def load(path):
    with open(path, newline="", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            for k, v in row.items():
                if k in ("participant_id", "date_key"):
                    continue
                try:
                    row[k] = float(v) if v not in ("", None) else None
                except ValueError:
                    row[k] = None
            yield row


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input")
    ap.add_argument("--out", required=True)
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)

    rows = list(load(args.input))
    participants = {r["participant_id"] for r in rows}
    dates = sorted({r["date_key"] for r in rows})

    def col(name):
        return [r[name] for r in rows if r.get(name) is not None]

    summary = {
        "participants": len(participants),
        "participant_days": len(rows),
        "date_range": [dates[0], dates[-1]] if dates else [],
        "total_events_proxy": sum(int(r.get("n_events") or 0) for r in rows),
        "completeness": {
            "sleep": pct(len(col("sleep_duration_min")), len(rows)),
            "meals": pct(len(col("meal_count")), len(rows)),
            "water": pct(len(col("water_ml")), len(rows)),
            "exercise": pct(len(col("exercise_min")), len(rows)),
            "steps": pct(len(col("steps")), len(rows)),
            "light": pct(len(col("natural_light_hours")), len(rows)),
            "mood_energy": pct(len(col("mood_avg")) + len(col("energy_avg")), len(rows) * 2),
        },
        "distributions": {},
    }

    for name in ["sleep_duration_min", "sleep_midpoint_min", "bedtime_min", "wake_min",
                 "first_meal_min", "last_meal_min", "eating_window_min", "meal_count",
                 "total_kcal", "water_ml", "exercise_min", "steps",
                 "natural_light_hours", "evening_screen_min"]:
        vals = col(name)
        if vals:
            vals_sorted = sorted(vals)
            summary["distributions"][name] = {
                "n": len(vals),
                "mean": round(mean(vals), 2),
                "median": round(vals_sorted[len(vals_sorted) // 2], 2),
                "min": round(min(vals), 2),
                "max": round(max(vals), 2),
            }

    # Weekday vs weekend comparison for sleep midpoint & eating window.
    def dow(dk):
        return __import__("datetime").datetime.strptime(dk, "%Y-%m-%d").weekday()

    weekend = [r for r in rows if dow(r["date_key"]) >= 5]
    weekday = [r for r in rows if dow(r["date_key"]) < 5]
    summary["weekday_weekend"] = {}
    for name in ["sleep_midpoint_min", "eating_window_min", "sleep_duration_min"]:
        wv = [r[name] for r in weekday if r.get(name) is not None]
        ev = [r[name] for r in weekend if r.get(name) is not None]
        summary["weekday_weekend"][name] = {
            "weekday_mean": round(mean(wv), 2) if wv else None,
            "weekend_mean": round(mean(ev), 2) if ev else None,
            "weekday_n": len(wv), "weekend_n": len(ev),
        }

    with open(os.path.join(args.out, "dataset_summary.json"), "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)

    # Per-participant aggregates.
    per_p = defaultdict(list)
    for r in rows:
        per_p[r["participant_id"]].append(r)
    agg_fields = ["participant_id", "days", "sleep_days", "avg_sleep_min",
                  "avg_bedtime_min", "avg_wake_min", "avg_eating_window_min",
                  "avg_meals", "avg_water_ml", "avg_steps", "avg_exercise_min"]
    with open(os.path.join(args.out, "participant_aggregates.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=agg_fields)
        w.writeheader()
        for pid, rs in per_p.items():
            def m(k):
                v = [r[k] for r in rs if r.get(k) is not None]
                return round(mean(v), 1) if v else ""
            w.writerow({
                "participant_id": pid,
                "days": len(rs),
                "sleep_days": len([r for r in rs if r.get("sleep_duration_min") is not None]),
                "avg_sleep_min": m("sleep_duration_min"),
                "avg_bedtime_min": m("bedtime_min"),
                "avg_wake_min": m("wake_min"),
                "avg_eating_window_min": m("eating_window_min"),
                "avg_meals": m("meal_count"),
                "avg_water_ml": m("water_ml"),
                "avg_steps": m("steps"),
                "avg_exercise_min": m("exercise_min"),
            })

    print(json.dumps({k: summary[k] for k in ("participants", "participant_days", "date_range")}, indent=2))
    print(f"Wrote {args.out}/dataset_summary.json and participant_aggregates.csv")


if __name__ == "__main__":
    main()
