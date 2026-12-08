# Feature Definitions

All features are computed per participant per `date_key` (local day).
Missing inputs → missing feature (empty), never zero.

| Feature | Formula / rule |
|---|---|
| sleep_duration_min | (end_time_ms − timestamp_ms)/60000 of the longest confirmed non-nap sleep event that day; fallback details.durationMin |
| sleep_midpoint_min | timestamp_ms + duration/2, converted to minutes-of-day |
| bedtime_min / wake_min | minutes-of-day of sleep start / end |
| first_meal_min / last_meal_min | minutes-of-day of earliest / latest meal event with calories>0 |
| eating_window_min | last_meal_min − first_meal_min (only when ≥2 caloric meals) |
| meal_count | count of confirmed meal events with calories>0 |
| total_kcal | sum of details.calories over caloric meals |
| water_ml | sum of details.ml over water events |
| exercise_min | sum of (end−start)/60000 over exercise events |
| steps | sum of details.steps over steps events |
| natural_light_hours | sum of details.hours over light events with kind=natural |
| evening_screen_min | sum of details.minutes over screen events after 19:00 local |
| meds_taken / meds_total | counts over medication+supplement events |
| mood_avg / energy_avg | mean of details.score over mood/energy events |
| n_events | total events for the day |

## Derived analytics (client-side, same formulas in JS)

- **Sleep regularity index** = 100 − (circSD(bedtime) + circSD(wake))/2, 0–100.
- **Social jet lag** = |mean sleep midpoint on free days − mean on workdays|.
- **Sleep debt** = Σ(max(0, targetMin − durationMin)) when a target exists.
- **Eating window variability** = sample stddev of daily eating_window_min.
- **Last meal → sleep gap** = sleep start − latest preceding caloric meal.

Circular statistics (circSD/circMean) handle midnight wraparound by
mapping times-of-day onto the unit circle.
