// ─── adaptiveEngine.js ──────────────────────────────────────
// Computerized adaptive selection for the three assessments.
// Provisional heuristics — NO calibrated IRT parameters exist yet.
// See OPTIMIZED_QUESTIONNAIRE.md.

import {
  CIRCADIANS_QUESTIONS,
  PRAKRITI_SECTIONS,
  SLEEP_QUESTIONS,
} from "../data/assessments";
import {
  CIRC_META,
  SLEEP_META,
  PRAKRITI_RANK,
  DUP_GROUPS,
  PARAM_REQ as CIRC_REQ,
  PARAM_W as CIRC_W,
  CIRCADIAN_CAP,
  CIRC_GENERATED,
  SLEEP_PARAM_REQ,
  SLEEP_PARAM_W,
  PRAKRITI_SECTION_CAP,
  PRAKRITI_CI_HALFWIDTH,
} from "../data/adaptiveMeta";

const answered = (v) => v != null && v !== "";
const sid = (id) => String(id);

// ── Question bank ───────────────────────────────────────────
function bankFor(kind) {
  if (kind === "circadian") {
    return CIRCADIANS_QUESTIONS.map((q) => ({ ...q, id: sid(q.id) }));
  }
  if (kind === "sleep") {
    return SLEEP_QUESTIONS.map((q) => ({ ...q, id: sid(q.id) }));
  }
  // prakriti: dosha sections only (circadian has its own assessment)
  return PRAKRITI_SECTIONS.flatMap((s) =>
    s.questions.map((q) => ({ ...q, id: sid(q.id), section: s.key })),
  );
}

const bankCache = {};
function bank(kind) {
  if (!bankCache[kind]) bankCache[kind] = bankFor(kind);
  return bankCache[kind];
}

function metaFor(kind, id) {
  if (kind === "circadian") return CIRC_META[id];
  if (kind === "sleep") return SLEEP_META[id];
  return null; // prakriti uses rank tables
}

export function questionFor(kind, id) {
  const b = bank(kind).find((q) => q.id === sid(id));
  if (b) return b;
  if (kind === "circadian") {
    const g = CIRC_GENERATED.find((q) => q.id === id);
    if (g) return g;
  }
  return null;
}

// ── Parameter state ─────────────────────────────────────────
// status: established (answered here) | inferred (known from another
// assessment or derived) | unknown. A skipped question NEVER sets a param.
function paramState(kind, answers, knownParams = {}) {
  const state = {};
  const req = kind === "circadian" ? CIRC_REQ : kind === "sleep" ? SLEEP_PARAM_REQ : {};
  const allParams = new Set([...Object.keys(req), ...Object.keys(knownParams)]);
  for (const p of allParams) {
    state[p] = { status: "unknown", count: 0, contributors: [] };
  }

  for (const q of bank(kind)) {
    const meta = metaFor(kind, q.id);
    if (!meta?.params) continue;
    const a = answers[q.id];
    if (!answered(a)) continue;
    for (const p of meta.params) {
      if (!state[p]) state[p] = { status: "unknown", count: 0, contributors: [] };
      state[p].count += 1;
      state[p].contributors.push(q.id);
      state[p].status = knownParams[p] ? "inferred" : "established";
    }
  }

  // Params established by other completed assessments count as inferred.
  for (const [p, src] of Object.entries(knownParams)) {
    if (!state[p]) state[p] = { status: "inferred", count: 0, contributors: [] };
    else if (state[p].count === 0) {
      state[p].status = "inferred";
      state[p].contributors = [src || "prior-assessment"];
    }
  }

  // Derived params.
  if (kind === "circadian" && ["1", "2", "3", "4"].every((id) => answered(answers[id]))) {
    state.socialJetLag = { status: "established", count: 4, contributors: ["1", "2", "3", "4"], derived: true };
  }
  return state;
}

// ── Known params from other assessments' saved answers ──────
export function knownParamsFromDocs(kind, docs = {}) {
  const known = {};
  for (const [otherKind, doc] of Object.entries(docs)) {
    if (otherKind === kind || !doc?.answers) continue;
    for (const q of bank(otherKind)) {
      const meta = metaFor(otherKind, q.id);
      if (!meta?.params || !answered(doc.answers[q.id])) continue;
      for (const p of meta.params) {
        // Only params that exist in THIS assessment's param space matter,
        // but marking extras is harmless.
        if (!known[p]) known[p] = `${otherKind}:${q.id}`;
      }
    }
  }
  return known;
}

// ── Eligibility + scoring (circadian & sleep) ────────────────
function groupCount(kind, answers, askedIds, group) {
  return bank(kind).filter((q) => {
    const m = metaFor(kind, q.id);
    return m?.group === group && askedIds.has(q.id);
  }).length;
}

function sleepConditionalOk(kind, answers, q) {
  const meta = metaFor(kind, q.id);
  if (meta?.conditional !== "napCheck") return true;
  // Skip naps probe when sleep looks healthy: long duration + good quality
  // + rare awakenings. Duration needs bedtime+wake.
  const toMin = (t) => {
    if (!t) return null;
    const [h, m] = String(t).split(":").map(Number);
    return (h % 24) * 60 + (m || 0);
  };
  const bed = toMin(answers.bedtime);
  const wake = toMin(answers.wakeTime);
  const dur = bed != null && wake != null ? (wake <= bed ? wake + 1440 - bed : wake - bed) : null;
  const healthy =
    dur != null && dur >= 420 &&
    (answers.quality === "Good" || answers.quality === "Very good") &&
    answers.awakenings === "Rarely or never";
  return !healthy;
}

function candidatesFor(kind, answers, askedIds, knownParams) {
  const state = paramState(kind, answers, knownParams);
  const req = kind === "circadian" ? CIRC_REQ : SLEEP_PARAM_REQ;
  const weights = kind === "circadian" ? CIRC_W : SLEEP_PARAM_W;
  const out = [];

  for (const q of bank(kind)) {
    if (askedIds.has(q.id)) continue;
    const meta = metaFor(kind, q.id);
    if (!meta?.params) continue;
    if (meta.group) {
      const cap = meta.groupCap || 1;
      if (groupCount(kind, answers, askedIds, meta.group) >= cap) continue;
    }
    if (!sleepConditionalOk(kind, answers, q)) continue;

    // Params still needing coverage.
    const serving = meta.params.filter((p) => {
      const need = req[p] ?? 1;
      const have = state[p]?.count || 0;
      const known = state[p]?.status === "inferred";
      return !known && have < need;
    });
    if (!serving.length) continue;

    const score =
      serving.reduce((s, p) => s + (weights[p] || 1) / (1 + (state[p]?.count || 0)), 0) * 1000 -
      (meta.priority || 99);
    out.push({ q, score });
  }

  // Generated follow-ups (circadian only) — validation probes, asked last.
  if (kind === "circadian") {
    for (const g of CIRC_GENERATED) {
      if (askedIds.has(g.id)) continue;
      if (!g.trigger(answers)) continue;
      out.push({ q: g, score: 5 });
    }
  }

  out.sort((a, b) => b.score - a.score);
  return out;
}

function completeLinear(kind, answers, askedIds, knownParams) {
  const state = paramState(kind, answers, knownParams);
  const req = kind === "circadian" ? CIRC_REQ : SLEEP_PARAM_REQ;
  for (const [p, min] of Object.entries(req)) {
    if (min <= 0) continue;
    const have = state[p]?.count || 0;
    if (state[p]?.status !== "inferred" && have < min) return false;
  }
  return true;
}

// ── Prakriti: beta-binomial sequential section stopping ─────
function betaHalfWidth(yes, n) {
  // Normal approximation to Beta(1+yes, 1+n-yes) posterior, 90% CI.
  if (n === 0) return 1;
  const a = 1 + yes;
  const b = 1 + n - yes;
  const variance = (a * b) / ((a + b) ** 2 * (a + b + 1));
  return 1.645 * Math.sqrt(variance);
}

function dupSkippedIds(answers, askedIds) {
  const skipped = new Set();
  const isAsked = (id) => answered(answers[id]) || askedIds.has(sid(id));
  for (const group of DUP_GROUPS) {
    const askedOnes = group.filter((id) => isAsked(id));
    if (askedOnes.length === 1) {
      // The answered member wins; every other member is auto-skipped.
      for (const id of group) {
        if (sid(id) !== sid(askedOnes[0])) skipped.add(sid(id));
      }
    }
  }
  return skipped;
}

function prakritiSectionStats(answers, askedIds) {
  const stats = {};
  for (const s of PRAKRITI_SECTIONS) {
    const ids = s.questions.map((q) => sid(q.id));
    const asked = ids.filter((id) => askedIds.has(id));
    const yes = asked.filter((id) => answers[id] === "Yes").length;
    stats[s.key] = { asked: asked.length, yes, total: ids.length };
  }
  return stats;
}

function prakritiSectionDone(stats, key) {
  const s = stats[key];
  if (!s) return true;
  if (s.asked >= PRAKRITI_SECTION_CAP) return true;
  if (s.asked >= s.total) return true;
  return betaHalfWidth(s.yes, s.asked) < PRAKRITI_CI_HALFWIDTH;
}

function nextPrakriti(answers, askedIds) {
  const stats = prakritiSectionStats(answers, askedIds);
  const dupSkip = dupSkippedIds(answers, askedIds);

  // Eligible sections: not done.
  const open = PRAKRITI_SECTIONS.filter((s) => !prakritiSectionDone(stats, s.key));
  if (!open.length) return null;

  // Pick most uncertain section (widest CI), tie → fewest asked.
  open.sort((a, b) => {
    const ha = betaHalfWidth(stats[a.key].yes, stats[a.key].asked);
    const hb = betaHalfWidth(stats[b.key].yes, stats[b.key].asked);
    if (Math.abs(ha - hb) > 0.001) return hb - ha;
    return stats[a.key].asked - stats[b.key].asked;
  });
  const section = open[0];
  const rank = PRAKRITI_RANK[section.key] || [];
  const rankPos = new Map(rank.map((id, i) => [sid(id), i]));

  const candidates = section.questions
    .map((q) => ({ q: { ...q, id: sid(q.id), section: section.key }, pos: rankPos.get(sid(q.id)) ?? 999 }))
    .filter(({ q }) => !askedIds.has(q.id) && !dupSkip.has(q.id))
    .sort((a, b) => a.pos - b.pos);

  return candidates[0]?.q || null;
}

// ── Public API ──────────────────────────────────────────────
export function selectNext(kind, answers, askedIds, knownParams = {}) {
  const asked = new Set([...askedIds].map(sid));
  if (kind === "prakriti") return nextPrakriti(answers, asked);

  if (kind === "circadian" && asked.size >= CIRCADIAN_CAP) return null;

  const cands = candidatesFor(kind, answers, asked, knownParams);
  if (!cands.length) return null;

  // Once every required parameter is covered, only generated
  // follow-up probes may still be pending.
  if (completeLinear(kind, answers, asked, knownParams)) {
    const gen = cands.find((c) => c.q.gen);
    return gen ? gen.q : null;
  }
  return cands[0].q;
}

export function isComplete(kind, answers, askedIds, knownParams = {}) {
  return selectNext(kind, answers, askedIds, knownParams) == null;
}

// ── Coverage + reduction summary ────────────────────────────
export function adaptiveSummary(kind, answers, askedIds, knownParams = {}) {
  const total = bank(kind).length + (kind === "circadian" ? CIRC_GENERATED.length : 0);
  const asked = [...askedIds].map(sid);
  const askedSet = new Set(asked);
  const state = paramState(kind, answers, knownParams);

  const coverage = Object.entries(state).map(([param, s]) => ({
    param,
    status: s.status,
    contributors: s.contributors.length,
    derived: !!s.derived,
  }));

  const uncovered = coverage.filter((c) => c.status === "unknown");
  const inferred = coverage.filter((c) => c.status === "inferred");

  let autoSkipped = 0;
  let coverageOut = coverage;
  if (kind === "prakriti") {
    const stats = prakritiSectionStats(answers, askedSet);
    autoSkipped = Object.values(stats).reduce((n, s) => n + (s.total - s.asked), 0);
    coverageOut = PRAKRITI_SECTIONS.map((s) => {
      const st = stats[s.key];
      const done = prakritiSectionDone(stats, s.key);
      return {
        param: `${s.key}Score`,
        status: done ? "established" : st.asked === 0 ? "unknown" : "uncertain",
        contributors: st.asked,
        detail: `${st.yes}/${st.asked} Yes of ${st.total} items`,
      };
    });
  } else {
    autoSkipped = bank(kind).filter((q) => !askedSet.has(q.id)).length;
  }

  const generatedAsked = asked.filter((id) => String(id).startsWith("gen-"));

  const uncoveredOut =
    kind === "prakriti"
      ? coverageOut.filter((c) => c.status !== "established").map((c) => c.param)
      : uncovered.map((c) => c.param);
  const inferredOut =
    kind === "prakriti"
      ? []
      : inferred.map((c) => c.param);

  return {
    mode: "adaptive",
    method:
      "Adaptive selection: information-need scoring with redundancy caps; " +
      (kind === "prakriti"
        ? "beta-binomial sequential stopping per dosha section (provisional, uncalibrated)."
        : "parameter-coverage stopping (provisional heuristics, uncalibrated)."),
    asked: asked.length,
    total,
    skipped: autoSkipped,
    reductionPct: total ? Math.round((1 - asked.length / total) * 100) : 0,
    generatedFollowUps: generatedAsked.length,
    coverage: coverageOut,
    uncoveredParams: uncoveredOut,
    inferredParams: inferredOut,
    disclaimer:
      "Adaptive mode uses provisional heuristics, not calibrated IRT parameters. " +
      "Skipped questions are reported as not assessed — never as evaluated.",
  };
}
