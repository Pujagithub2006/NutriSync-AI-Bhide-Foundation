# Data Dictionary — Canonical Event Schema

One row per tracked event. Produced by `pipeline/ingest.py` from raw
Firestore exports or external CSV/JSON.

| Field | Type | Description |
|---|---|---|
| participant_id | string | Pseudonymous id: `p_` + first 16 hex chars of SHA-256(uid) |
| event_id | string | Firestore document id (or local id) |
| type | enum | sleep, meal, water, exercise, steps, medication, supplement, light, screen, mood, energy, vitals, note |
| timestamp_ms | int | Event start time, epoch milliseconds (UTC) |
| end_time_ms | int/null | Event end time for spans (sleep, exercise); null otherwise |
| date_key | string | Local date `YYYY-MM-DD` in the user's timezone |
| timezone | string | IANA timezone captured at write time |
| source | enum | manual, voice, photo, device, ai, import |
| collection_method | string | How the record entered the system (same domain as source; may be more specific) |
| confirmed | bool | False for pending/unconfirmed AI-extracted entries |
| details_json | JSON | Type-specific payload (see below) |
| created_at | int/null | Record creation time (epoch ms) |
| updated_at | int/null | Last update time (epoch ms) |
| ingest_batch | string | Pipeline batch identifier |
| raw_file | string | Source file path for provenance |

## details_json by type

- **sleep**: `{quality: 1-5|null, awakenings: int|null, nap: bool, durationMin?: number}`
- **meal**: `{name, mealType, calories, protein, carbs, fat, fibre, nutritionSource, imageRef?, notes?}`
- **water**: `{ml}`
- **exercise**: `{name, durationMin, intensity, notes?}`
- **steps**: `{steps}`
- **medication/supplement**: `{name, dose, taken: bool, schedule?}`
- **light**: `{kind: "natural", hours, morning?: bool}`
- **screen**: `{kind: "screen", minutes, evening?: bool}`
- **mood/energy**: `{score: 1-5, scale: "1-5"}`
- **vitals**: `{measurementType, value, unit, source}` where source ∈ manual/imported/device-measured/simulated-demo
- **note**: `{text}`

## Assessments (stored separately, not in events)

`users/{uid}/data/assessment_{circadian|sleep|prakriti}`:
`{answers: {questionId: optionText}, submitted: bool, result: {...}, completedAt}`

## Profile fields (relevant subset)

`users/{uid}/data/profile`: name, age, gender, height, weight, bmi,
activity, dietPreference, allergies[], diseases[], goal,
sleepTargetHours, waterTargetMl, circadianAssessmentDone,
sleepAssessmentDone, prakritiAssessmentDone, role.

## Goals

`users/{uid}/goals/{id}`: `{title, metric, icon, active, reminderTime,
reminderEnabled, createdAt, updatedAt}`

## Settings/consent

`users/{uid}/data/settings_{key}`: `{value, updatedAt}` where key ∈
waterTargetMl, sleepTargetHours, consent, programme.
