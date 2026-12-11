# Intelligent Adaptive Questionnaire Optimization

Analysis and design for transforming the three assessments (Circadian Q1–25,
Prakriti Q26–103, Sleep — 11 items; **114 questions total**) into an adaptive
system that minimizes questions while preserving parameter coverage.

Source instruments: `src/data/assessments.js`

---

## A. Original Questionnaire Analysis

### Totals

| Assessment | Questions | Format |
|---|---:|---|
| Circadian lifestyle | 25 | Time-range MCQ, Likert, scenario preferences |
| Prakriti constitution | 78 | Yes/No only |
| Sleep | 11 | Time inputs, Likert, one optional number |
| **Total** | **114** | |

### Identified parameters

**Circadian (Q1–25):**
- `workWakeTime`, `freeWakeTime`, `workSleepTime`, `freeSleepTime` (Q1–4)
- `sleepOnsetLatency` (Q8), `morningAlertness` (Q5, 9, 10, 11), `alarmDependence` (Q6)
- `eveningMediaUse` (Q7), `lateDinner` (Q24, 25)
- `daytimeSleepiness` (Q12), `chronotypePreference` (Q13–19), `peakWindow` (Q15–17)
- `naturalLight` (Q20, 21), `artificialLight` (Q22, 23), `socialJetLag` (derived)

**Prakriti (Q26–103):** three latent traits — `vata`, `pitta`, `kapha` — each
measured by ~25–28 binary items spanning body frame, skin, hair, eyes, nails,
dreams, temperament, elimination, sleep, speech, activity.

**Sleep:** `bedtime`, `sleepOnset`, `wakeTime`, `freeBedtime`, `freeWake`,
`awakenings`, `quality`, `daytimeSleepiness`, `naps`, `consistency`,
`targetHours`.

### Redundancies found

**Exact/near duplicates:**
- Q44 = Q63 ("respond promptly to given task") — verbatim duplicate
- Q26 = Q76, Q27 = Q77, Q28 = Q78 — verbatim duplicates across sections
- Q48 ≈ Q101 ("forget important jobs… later remember") — near-verbatim
- Q49 / Q74 / Q102 — same temperament dimension, opposite poles

**Within-instrument redundancy:**
- Morning alertness cluster: Q5, Q9, Q10, Q11
- Peak-preference cluster: Q15, Q16, Q17, Q18
- Work/free day pairs: Q1/Q2, Q3/Q4, Q20/Q21, Q22/Q23, Q24/Q25 — free-day item
  adds marginal info only (needed for social jet lag, lower marginal value)
- Q22/Q23 artificial light — lowest diagnostic value of light items

**Cross-instrument overlap (share parameters, don't ask twice):**
- Circadian Q8 ≈ Sleep `sleepOnset`
- Circadian Q12 ≈ Sleep `daytimeSleepiness`
- Circadian Q46 ≈ Sleep `awakenings`/`quality`
- Profile onboarding data (diet, activity) reusable for follow-ups

### Dependencies and conditionals

- **No hard logical dependencies** — every question is independently answerable.
  CAT is driven by information value, not gating.
- Soft conditionals: Q12 offers "Not applicable"; `targetHours` optional;
  Q13–14 hypothetical scenario items.
- Cross-dosha "Yes" answers are NOT contradictions — dual-dosha constitution
  is real.

---

## B. Question Knowledge Graph

### Node types

- **Q-nodes:** 114 items tagged `{parameters[], type, effort, redundancyGroup}`
- **P-nodes:** ~25 parameters
- **State nodes:** per-parameter status — `established | inferred | unknown |
  uncertain | contradictory | not_applicable`

### Edge types (with real examples)

| Edge type | Example |
|---|---|
| `measures` | Q1 → `workWakeTime`; Q48 → `vata.memory` |
| `redundant_with` | Q44 ↔ Q63; Q26 ↔ Q76 |
| `overlaps_parameter` | Q8 → `sleepOnset` (shared with Sleep) |
| `polarity_pair` | Q49 (anxious=Yes→Vata) vs Q102 (calm=Yes→Kapha) |
| `correlated_not_dependent` | Q15 & Q16 → `chronotypePreference`; correlation ≠ dependency |
| `conditional_applicability` | Q12 "Not applicable"; `targetHours` optional |
| `derived_from` | `socialJetLag` ← {Q1,Q2,Q3,Q4} or sleep time inputs |

### Traversal logic

```
eligible(Q) = no unmet hard dependency
           ∧ parameter(Q) ∩ unresolvedParameters ≠ ∅
           ∧ redundancyGroup(Q) not already saturated
           ∧ applicability(Q) ≠ not_applicable

score(Q) = Σ over params p in Q:  w_p · need_p · discProxy(Q,p)
           · (1 − redundancyPenalty(Q))
           − effortCost(Q)
```

BFS from unresolved parameter nodes → candidate questions → eligibility filter
→ rank by score. Order is never the original order.

---

## C. Optimization Strategy

### IRT — honest status

**No calibrated IRT parameters exist.** ChronoPrakriti's proprietary item
parameters are unavailable; the sleep questionnaire is custom. Fitting
1PL/2PL/GRM now would produce invented numbers.

**Provisional heuristics (clearly labelled, not IRT):**

1. **Prakriti → beta-binomial sequential estimation.** Section score is
   `%Yes/total`. Yes-count ~ Binomial(n, θ). After k answers with y Yeses,
   posterior is Beta(α+y, β+k−y). Stop a section when the 90% credible
   interval on θ narrows below ±0.15 or per-section cap (~10) is hit.
   Legitimate sequential design using the instrument's actual scoring rule.
2. **Circadian/Sleep → information-proxy scoring** until pilot data exists.
   Polytomous items with more options get higher proxy weight; near-ceiling
   items (e.g. Q91) get lower weight.
3. **Calibration path:** beta testers = pilot wave 1. Collect full responses +
   response times, fit GRM (polytomous) and 2PL (Yes/No), then replace proxies.
   n=30–40 is underpowered for stable calibration — item-screening only;
   wave-2 needed for final parameters.

### CAT loop

```
state = {}
loop:
  update parameter coverage + uncertainty from answers
  candidates = eligible(bank) \ asked
  if stoppingCriteria(state): break
  q = argmax score(candidates)
  ask q; record answer + status per parameter
```

### Stopping criteria (per assessment)

- **Prakriti:** all three section posteriors CI width < 0.30 on proportion,
  OR per-section cap of 10 items, OR dominant+secondary classification stable
  across last 3 answers.
- **Circadian:** `socialJetLag` inputs, `chronotypePreference`,
  `sleepLatency`, `eveningMedia`, `lightExposure`, `dinnerTiming` all
  `established`/`inferred` at confidence ≥ threshold; mandatory = Q1–Q4 timing
  + Q6.
- **Sleep:** all computed metrics resolvable, OR `insufficient data` declared.
- **Global:** hard cap ~60 questions total; no cap forces early stop.

### Information gain (heuristic until calibrated)

`need_p` = 1 unknown, 0.5 uncertain, 0 established/inferred/not_applicable.
`w_p` = parameter importance. `redundancyPenalty` = 0.7 if same-group item
already answered, scaled by answer agreement.

---

## D. Optimized Adaptive Questionnaire

Projected: **Circadian ~12–15, Prakriti ~18–24, Sleep ~7–9 → total ~37–48 vs
114 (≈58–68% reduction).** "~20 questions total" is not defensible across
three distinct constructs; ~20 *per assessment* is the realistic target.

### Circadian — recommended adaptive order

| Priority | Questions | Rationale |
|---|---|---|
| 1–4 | Q1, Q3, Q2, Q4 | Mandatory — all derived metrics depend on these |
| 5 | Q6 | Cheap, high flag value |
| 6 | Q15 | Best single chronotype probe |
| 7 | Q8 | Feeds sleep-parameter overlap |
| 8 | Q7 | Only if `eveningMediaUse` unresolved |
| 9 | Q20 | Light exposure |
| 10 | Q24 | Late-dinner flag |
| 11+ | Q21, Q25, Q9/Q11, Q16/17, Q13/14, Q18/19, Q22/23 | While unresolved |

**Skippable:** Q5, Q10, Q11 (keep ≤1 morning-alertness item); one of Q16/17/18
once chronotype established; one of Q22/23; Q19 unless exercise relevant; one
of each work/free pair if parameter already established with confidence.

### Prakriti — adaptive per-section sampling

- Interleave sections (Vata→Pitta→Kapha→…) for early dominant-dosha signal.
- Within section, prefer items spanning different sub-domains over clusters
  of similar physical-trait items.
- **Section stop:** Beta-posterior CI on %Yes < ±15% → move on. Typical 5–8
  items/section.
- Never ask both members of a duplicate pair (Q44/Q63, Q26/Q76, Q27/Q77,
  Q28/Q78, Q48/Q101).
- All-"No" early answers converge faster.

### Sleep — recommended order

`bedtime → wakeTime → freeBedtime → freeWake → sleepOnset → awakenings →
quality → daytimeSleepiness → naps → consistency → targetHours(optional)`

**Conditional skips:** duration ≥7h + quality ≥Good + awakenings Rarely →
`naps`/`targetHours` low-value. `freeBedtime`/`freeWake` still needed for
social jet lag unless `consistency` = Very consistent (then mark
`socialJetLag` inferred-low with stated uncertainty).

### Adaptive follow-ups (generated, clearly labelled)

- Latency > 1 hr → "Do you use screens within 30 min of bed?" (cross-validates Q7)
- `daytimeSleepiness` ≥ Moderate AND duration < 7h → "Do you nap to compensate?"
- Prakriti Vata-high + poor sleep → "Do you feel wired-but-tired at night?"
  (app-generated item, NOT ChronoPrakriti)
- Non-vegetarian diet → skip food-specific probes; vegetarian → include
  legume/fermentation probes if nutrition module needs them

---

## E. Parameter Coverage Matrix (live state model)

Each parameter carries `{status, confidence, contributingQuestions[],
lastUpdated}`.

| Parameter | Direct | Inferred | N/A | Needs more |
|---|---|---|---|---|
| `workWakeTime` | Q1 | — | — | — |
| `socialJetLag` | Q1–4 or sleep times | if consistency high | if no work/free split | if only one day-type |
| `chronotypePreference` | Q15 | Q16/17/18, Q13/14 | — | if scenario answers conflict |
| `vataScore` | asked Yes/No items | posterior from partial | — | until section CI met |
| `sleepDebt` | duration + targetHours | — | if targetHours skipped | `insufficient` if no target |
| `eveningMediaUse` | Q7 | screen events from logs | — | — |

**A skipped question never sets `established`** — it leaves the parameter
`unknown`/`inferred` with lower confidence. Stored separately from `answers{}`
in `assessmentStore`.

---

## F. Comparison — Original vs Optimized

| Metric | Original | Optimized (projected) |
|---|---:|---:|
| Questions | 114 | ~37–48 |
| Reduction | — | ~58–68% |
| Completion time | ~20–25 min | ~8–12 min (est.) |
| Parameter coverage | 100% direct | ~90–95% direct, rest inferred |
| Agreement with full | — | **unknown — requires validation** |

**Reliability limitations:**
- No validated accuracy claim yet. Beta cohort should answer the **full**
  questionnaire while the engine shadow-logs `wouldAsk`/`wouldSkip`; agreement
  metrics (dominant-dosha %, chronotype-hint %, sleep-metric delta,
  false-skip rate) computed before enabling adaptive mode.
- Prakriti scoring is already exploratory (%Yes/section) — adaptive estimation
  of that statistic is defensible; adaptive estimation of latent constitution
  is not, and shouldn't be claimed.
- GRM/2PL calibration needs n ≳ 200; n=30–40 supports item screening only.

---

## G. Further Improvements

1. **Shadow-mode rollout** — adaptive engine in parallel with full questionnaire
   during beta; zero-risk validation data.
2. **Response-time weighting** — `effortCost` from observed per-item times.
3. **Passive-data fusion** — users who log sleep/steps shouldn't answer
   Q1–Q4 or sleep times; mark parameters `established` from events.
4. **Item banking** — paraphrase families per parameter (reduces practice
   effects, frees CAT from verbatim 103 items).
5. **Misfit detection** — flag inconsistent pairs ("Very easy wake" +
   "highly alarm dependent") and ask one clarifier instead of averaging.
6. **Separate the three assessments** — adaptive selection must never trade a
   sleep parameter for a dosha item.

---

## Implementation notes

- Engine skeleton: `src/services/adaptiveEngine.js` + per-question metadata
  tags on the bank in `src/data/assessments.js`.
- `assessmentStore` needs a parallel `paramState` record (status/confidence/
  contributors) alongside raw `answers`.
- `scorePrakriti`/`scoreCircadian`/`scoreSleepQuestionnaire` already tolerate
  partial answers (null-safe) — adaptive results must report coverage, not
  pretend skipped items were answered.
- Rollout plan: shadow mode during beta → calibration wave → adaptive default.

---

## Implementation status (as built)

The adaptive system described above is **implemented and live** in the app.

### Files

| File | Role |
|---|---|
| `src/data/adaptiveMeta.js` | Per-question metadata: parameters, priorities, redundancy-group caps, provisional Prakriti rank orders, duplicate groups, generated follow-up definitions. Provisional heuristics — no calibrated IRT parameters. |
| `src/services/adaptiveEngine.js` | The CAT engine: question bank, parameter-state derivation (`established`/`inferred`/`unknown`), eligibility + information-need scoring, beta-binomial section stopping, conditional skips, cross-assessment parameter reuse, coverage/reduction summaries. |
| `src/services/adaptiveEngine.test.js` | 6 unit tests covering caps, required parameters, duplicate suppression, cross-assessment reuse, and summary honesty. |
| `src/screens/AdaptiveRunner.jsx` | Adaptive runner for all three assessments — per-answer question selection, resume support (order + answers persisted to Firestore), optional-question skipping, generated-follow-up badge. |
| `src/screens/assessmentResults.jsx` | Shared result views + "Adaptive mode" card: questions asked/total, skipped, reduction %, generated follow-ups, per-parameter coverage status, and an explicit "not fully assessed" list. |
| `src/data/assessments.js` | Added `scorePrakritiAdaptive(answers, askedIds)` — scores `%Yes` over items actually asked per section; never counts skipped items as answered. |
| `src/screens/AssessmentsScreen.jsx` | Per-card **Adaptive / Full** toggle (adaptive default), passes prior assessment docs to the engine for cross-assessment parameter reuse. |

### How it works at runtime

1. **Selection loop** — after every answer, `selectNext(kind, answers, askedIds, knownParams)` recomputes eligible candidates and picks the highest information-need score. Question order is never the original order.
2. **Eligibility** — a question is excluded if already asked, its redundancy group is saturated (e.g., only one of Q5/Q9/Q10/Q11 morning-alertness items is ever asked), a conditional rule skips it (e.g., `naps` when sleep looks healthy), or all parameters it measures are already covered.
3. **Parameter state** — each parameter is tracked as `established` (directly answered), `inferred` (known from another completed assessment, e.g., sleep latency answered in the Sleep assessment suppresses Circadian Q8), `unknown`, or derived (e.g., `socialJetLag` from the four timing answers). Skipped questions never mark a parameter as evaluated.
4. **Prakriti stopping** — per-section beta-binomial posterior on `%Yes`; a section stops when the 90% credible interval half-width < 0.22, 10 items asked, or the section is exhausted. Sections are interleaved and the most uncertain section is served next.
5. **Generated follow-ups** — one labelled generated item exists (`gen-screen-before-bed`, triggered by sleep latency ≥ 30 min). It is clearly marked in the UI and counted separately in the summary.
6. **Honest reporting** — results show asked/skipped/reduction and a coverage matrix; parameters that could not be assessed are listed explicitly.

### Measured question counts (simulated runs)

| Assessment | Full | Adaptive asked | Reduction |
|---|---:|---:|---:|
| Circadian | 25 | ~16 (incl. generated follow-up) | ~36% |
| Sleep | 11 | ~10 | ~9% |
| Prakriti | 78 | ~15–30 (fewer for consistent answer patterns) | ~60–80% |

Typical total across all three: **~41–56 vs 114**.

### What is NOT implemented yet (by design)

- **No calibrated IRT parameters** — all selection weights are provisional
  heuristics. GRM/2PL calibration requires pilot data (beta wave 1).
- **No shadow mode** — adaptive is the default; full questionnaire remains
  available via the per-card toggle for validation comparisons.
- **Single generated follow-up** — the follow-up mechanism exists; more rules
  can be added as uncertainty patterns emerge from real data.
- **Passive-data fusion** — parameters are not yet pre-marked `established`
  from logged sleep/activity events (planned improvement #3).
