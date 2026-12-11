<div align="center">

# NutriSync — Health & Lifestyle Intelligence Platform

**How well is your daily life aligned with your biological clock — and what small changes could help?**

Combines **what** you do, **when** you do it, and **how those patterns change over time** —
with timestamped longitudinal tracking, transparent circadian analytics, and a
research-grade dataset pipeline. Built on top of the NutriSync nutrition engine.

**Live beta:** https://bhide-foundation-nutrisync.onrender.com/

## Release

**v1.0.0 — Version 1.** Alpha testing complete; ready for beta.
Includes Firebase per-user persistence with offline retry, adaptive
computerized assessments (`OPTIMIZED_QUESTIONNAIRE.md`), AI meal/plan features,
goals, reports/export, and the full daily-tracking suite.

</div>

---

## What it does

- **Circadian & sleep assessments** — adaptive computerized versions of the
  ChronoPrakriti questionnaire (103 questions), the 25-question circadian
  lifestyle section, and a custom sleep questionnaire — asking only the most
  informative items (~40–60% fewer questions). Full versions remain available.
  All clearly labelled as self-report, non-diagnostic tools.
- **Low-friction daily tracking** — one-tap quick actions, food-photo recognition,
  voice logging (speech → structured entries), and a conversational daily check-in.
- **24-hour Feedogram** — a real timeline of sleep, meals, water, exercise,
  medication, light and screen events, generated only from logged data.
- **Transparent analytics** — deterministic sleep/eating/activity/light/hydration
  metrics with documented formulas, timezone awareness, and explicit
  "insufficient data" states (missing ≠ zero).
- **Personalised insights & recommendations** — rule-based, each with its
  supporting data; Ayurveda-inspired suggestions are kept in a separate category.
- **Goals, reminders & an optional 14-week programme** — weeks 1–2 baseline,
  weeks 3–14 improvement; pause/resume anytime, tracking continues past week 14.
- **Reports** — daily/weekly/monthly summaries with CSV export and print/PDF.
- **Nutrition (preserved from NutriSync)** — food diary, scanner, AI meal
  suggestions, pantry, day plans, exercise guidance, hydration tracking.
- **Dataset engineering** — canonical event schema, validation/dedup pipeline,
  per-day feature engineering, aggregate analytics and anonymised exports.
- **Researcher dashboard** — role-gated aggregate view and data-quality stats.

## Honest limitations

- Assessments are **not clinically validated** and do not diagnose anything.
- Wearable sync (HealthKit / Health Connect) requires a **native companion app**;
  the web app cannot read those APIs directly. Steps/sleep can be logged manually
  or by voice until then. No fake "connected" states are shown.
- AI features (Groq) degrade gracefully — the app works fully without them.
- Photo nutrition is an **estimate**; users review and correct before saving.

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | React 19 (CRA), custom light design system, lucide-react icons |
| Backend | Node.js + Express (`server.js`) — food recognition, AI chat, meal plans |
| Auth + DB | Firebase Authentication + Firestore (per-user data isolation) |
| Analytics | `src/utils/circadianAnalytics.js` — pure, documented formulas |
| Dataset | Python pipeline (`pipeline/`) — CSV/JSON ingest → features → exports |
| AI | Groq API (optional), local TF food model (`predict_food.py`) |

## Run locally

```powershell
npm install
npm run build     # or: npm start (serves API + built frontend on :5000)
# in another terminal, for frontend dev with hot reload:
npm run dev
```

Open http://localhost:3000 (dev) or http://localhost:5000 (production build).
Without Firebase env vars the app shows a config notice; tracking still works
against the localStorage cache once signed in is bypassed — configure Firebase
for cloud sync (see below).

### Firebase setup

1. Firebase Console → create project → add a **Web app**.
2. Copy config into `.env` (see `.env.example`):
   `REACT_APP_FIREBASE_API_KEY`, `REACT_APP_FIREBASE_PROJECT_ID`.
3. Enable **Authentication → Email/Password**; add your domain under
   **Authentication → Settings → Authorized domains**.
4. Create **Firestore** database and publish `firestore.rules`
   (rules already scope all data under `users/{uid}`).

### AI services (optional)

- `GROQ_API_KEY` — food-photo recognition, AI meal/chat endpoints.
- `UNSPLASH_ACCESS_KEY` — food imagery.
- Without them, deterministic fallbacks are used.

## Dataset pipeline

```bash
pip install -r pipeline/requirements.txt
python pipeline/export_firestore.py --output dataset/raw/events.csv   # needs Admin SDK creds
python pipeline/ingest.py dataset/raw/events.csv --out dataset/processed/events.csv
python pipeline/features.py dataset/processed/events.csv --out dataset/processed/daily_features.csv
python pipeline/analytics.py dataset/processed/daily_features.csv --out dataset/analytics/
```

See `dataset/README.md`, `dataset/data_dictionary.md`,
`dataset/source_register.csv`, `dataset/preprocessing_notes.md`,
`dataset/feature_definitions.md`. **Real participant data is never committed** —
`dataset/raw|processed|exports` are gitignored.

## Deployment

- `render.yaml` is included for Render (build `npm run build`, start `npm start`).
- Live deployment: https://bhide-foundation-nutrisync.onrender.com/
- Set env vars in the host dashboard; `REACT_APP_*` vars are baked at build time.

## Project structure

```
src/
  components/   AppShell, Feedogram, EventForm, VoiceLogModal, MealPhotoModal
  screens/      Dashboard, Track, Rhythm, Assessments, Insights, Goals,
                Reports, Settings, Admin, CheckIn, Nutrition + legacy NutriSync screens
  services/     events.js (Firestore store), voiceLog.js, recommendations.js, api.js
  hooks/        useCircadianData.js
  utils/        circadianAnalytics.js (+ tests), storage.js
  data/         assessments.js (103-question bank, verbatim + scoring)
pipeline/       dataset export/ingest/features/analytics (Python)
dataset/        schema docs, source register, feature definitions
server.js       Express API (food scan, AI chat, meals, recipes)
nutricalc-engine/, predict_food.py, food_model.keras, *.csv  (existing datasets/model)
```

## Credits & references

- Question wording: public ChronoPrakriti assessment (chronoprakriti.com).
- Tracking concepts inspired by MyCircadianClock (mycircadianclock.org) — no
  proprietary data or branding used.
- Nutrition engine, datasets and AI integrations inherited from NutriSync.
