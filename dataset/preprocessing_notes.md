# Preprocessing Notes

## Pipeline order

1. `export_firestore.py` — raw Firestore dump → `dataset/raw/events.csv`.
   uids are hashed to `participant_id` at export time.
2. `ingest.py` — validates and normalises into the canonical schema:
   - timestamp coercion: epoch ms or ISO-8601 → epoch ms
   - type whitelist (unknown types dropped, counted)
   - source whitelist (unknown → `import`)
   - dedup on (participant_id, event_id|timestamp, type)
   - `end_time_ms` kept only when it is after `timestamp_ms`
   - missing values stay empty — never zero-filled
3. `features.py` — per participant-day feature rows.
4. `analytics.py` — aggregate summaries (safe to commit).

## Validation rules

- `timestamp_ms` required; rows without a parseable timestamp are dropped.
- `type` must be one of the canonical enums.
- `confirmed=false` rows are retained in processed data but excluded
  from feature engineering? — **No**: features.py currently includes all
  rows; filter `confirmed=true` upstream if a study requires confirmed-only.
  (Documented limitation; add a `--confirmed-only` flag when needed.)
- Sleep sessions crossing midnight are handled via `end_time_ms`;
  `date_key` is the *start* date in the user's local timezone.
- `eating_window_min` is only computed when ≥2 caloric meals exist that day.
- Water and medication never count toward caloric intake or eating window.

## Outlier handling

- No outliers are silently dropped. Extreme values are preserved with
  provenance; flag in analysis (e.g., sleep_duration_min > 960 or < 60).
- `features.py` rounds durations to 0.1 min; kcal sums are exact.

## Timezone handling

- `date_key` comes from the client at write time (local timezone).
- Pipeline `ms_to_min_of_day` uses UTC unless a per-row offset is added —
  for research-grade timing analysis, extend with proper tz database
  lookups using each row's `timezone` field.

## Known limitations

- Voice/photo-parsed entries may contain approximate nutrition; they are
  marked via `source`/`details.nutritionSource`.
- `steps` events are user-entered unless a device import exists.
- No wearable/device sync is implemented yet (see Settings → Connected devices).
