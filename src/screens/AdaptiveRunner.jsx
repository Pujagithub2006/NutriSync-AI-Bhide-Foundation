// ─── AdaptiveRunner.jsx ─────────────────────────────────────
// Computerized adaptive runner for all three assessments.
// Question order is chosen per-answer by services/adaptiveEngine.js.
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft } from "lucide-react";
import {
  scoreCircadian,
  scoreSleepQuestionnaire,
  scorePrakritiAdaptive,
} from "../data/assessments";
import { assessmentStore, profileStore } from "../services/events";
import { storage } from "../utils/storage";
import {
  selectNext,
  adaptiveSummary,
  knownParamsFromDocs,
  questionFor,
} from "../services/adaptiveEngine";
import AssessmentResult from "./assessmentResults";

const TITLES = { circadian: "Circadian Lifestyle", sleep: "Sleep Assessment", prakriti: "Prakriti Profile" };
const EST_TOTAL = { circadian: 16, sleep: 11, prakriti: 30 };

export default function AdaptiveRunner({ uid, kind, saved, priorDocs = {}, onExit, onComplete }) {
  const knownParams = useMemo(() => knownParamsFromDocs(kind, priorDocs), [kind, priorDocs]);

  const [answers, setAnswers] = useState(saved?.answers || {});
  const [order, setOrder] = useState(saved?.order || []);
  const [pos, setPos] = useState(saved?.pos ?? (saved?.order?.length || 0));
  const [done, setDone] = useState(false);
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);
  const persistTimer = useRef(null);

  const askedSet = useMemo(
    () => new Set([...order.map(String), ...Object.keys(answers).map(String)]),
    [order, answers],
  );
  const currentId = order[pos] != null ? String(order[pos]) : null;
  const question = currentId ? questionFor(kind, currentId) : null;

  function persist(ans, ord, p) {
    clearTimeout(persistTimer.current);
    persistTimer.current = setTimeout(() => {
      assessmentStore.save(uid, kind, {
        answers: ans,
        order: ord,
        pos: p,
        mode: "adaptive",
        submitted: false,
      });
    }, 500);
  }

  async function finish(finalAnswers, finalOrder) {
    setSaving(true);
    const asked = new Set([...finalOrder.map(String), ...Object.keys(finalAnswers).map(String)]);
    let res;
    if (kind === "circadian") res = scoreCircadian(finalAnswers);
    else if (kind === "sleep") res = scoreSleepQuestionnaire(finalAnswers);
    else res = scorePrakritiAdaptive(finalAnswers, asked);
    res.adaptive = adaptiveSummary(kind, finalAnswers, asked, knownParams);
    setResult(res);
    await assessmentStore.save(uid, kind, {
      answers: finalAnswers,
      order: finalOrder,
      pos: finalOrder.length,
      mode: "adaptive",
      submitted: true,
      result: res,
      completedAt: Date.now(),
    });
    try {
      const flag =
        kind === "circadian" ? "circadianAssessmentDone" :
        kind === "sleep" ? "sleepAssessmentDone" : "prakritiAssessmentDone";
      const profile = storage.getProfile() || {};
      const updated = { ...profile, [flag]: true };
      storage.setProfile(uid, updated);
      await profileStore.save(uid, { [flag]: true });
    } catch {}
    setSaving(false);
    setDone(true);
  }

  // Compute the next question whenever the pointer runs past the order.
  // pos already equals the index the new question will occupy after append.
  useEffect(() => {
    if (done || saving) return;
    if (pos < order.length) return; // reviewing an already-asked question
    const nq = selectNext(kind, answers, askedSet, knownParams);
    if (nq) {
      setOrder((o) => [...o, String(nq.id)]);
    } else {
      finish(answers, order);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos, order.length, done, saving]);

  function recordAnswer(qid, value) {
    const next = { ...answers, [qid]: value };
    setAnswers(next);
    persist(next, order, pos);
    setTimeout(() => setPos((p) => p + 1), 200);
  }

  function goNext() {
    setPos((p) => p + 1);
  }

  function retake() {
    setDone(false);
    setResult(null);
    setAnswers({});
    setOrder([]);
    setPos(0);
  }

  if (done && result) {
    return (
      <AssessmentResult
        kind={kind}
        result={result}
        onDone={() => onComplete(result)}
        onRetake={retake}
      />
    );
  }

  if (!question) {
    return (
      <div className="screen" style={{ alignItems: "center", justifyContent: "center" }}>
        <div className="spinner" />
      </div>
    );
  }

  const answeredCount = Object.keys(answers).filter((k) => answers[k] != null && answers[k] !== "").length;
  const gen = !!question.gen;

  return (
    <div className="screen">
      <div style={{ padding: "20px 24px 0", position: "sticky", top: 0, background: "var(--bg)", zIndex: 10 }}>
        <button className="btn-ghost" style={{ padding: "6px 12px", fontSize: 12, marginBottom: 10 }} onClick={onExit}>
          <ChevronLeft size={14} style={{ display: "inline", verticalAlign: -2 }} /> Exit (progress saved)
        </button>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700, color: "var(--text-muted)", marginBottom: 6 }}>
          <span>{TITLES[kind]} <span className="badge badge-blue" style={{ fontSize: 9, marginLeft: 4 }}>adaptive</span></span>
          <span>{pos + 1} · ~{EST_TOTAL[kind]} max</span>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${Math.min(100, (answeredCount / EST_TOTAL[kind]) * 100)}%` }} />
        </div>
        <div style={{ fontSize: 10, color: "var(--text-faint)", marginTop: 6 }}>
          {answeredCount} answered · next questions chosen based on your answers
        </div>
      </div>

      <div style={{ padding: "20px 24px 0" }} className="animate-up" key={question.id}>
        {gen && (
          <div className="badge badge-grey" style={{ fontSize: 10, marginBottom: 8 }}>Generated follow-up</div>
        )}
        <div style={{ fontFamily: "var(--font-head)", fontWeight: 700, fontSize: 17, color: "var(--text)", marginBottom: 18, lineHeight: 1.45 }}>
          {question.text}
        </div>
        {question.type === "time" && (
          <input
            className="input-field"
            type="time"
            value={answers[question.id] || ""}
            onChange={(e) => {
              const v = e.target.value;
              setAnswers((a) => {
                const next = { ...a, [question.id]: v };
                persist(next, order, pos);
                return next;
              });
            }}
            style={{ maxWidth: 200 }}
          />
        )}
        {question.type === "number" && (
          <input
            className="input-field"
            type="number"
            min="0"
            step="0.5"
            placeholder="e.g. 7.5"
            value={answers[question.id] || ""}
            onChange={(e) => {
              const v = e.target.value;
              setAnswers((a) => {
                const next = { ...a, [question.id]: v };
                persist(next, order, pos);
                return next;
              });
            }}
            style={{ maxWidth: 200 }}
          />
        )}
        {question.options && (
          <div>
            {question.options.map((opt) => (
              <button
                key={opt}
                className={`assess-option ${answers[question.id] === opt ? "selected" : ""}`}
                onClick={() => recordAnswer(question.id, opt)}
              >
                {opt}
              </button>
            ))}
          </div>
        )}
        {question.optional && <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 8 }}>Optional — you can skip.</div>}
      </div>

      <div style={{ padding: "20px 24px", display: "flex", gap: 10 }}>
        <button className="btn-outline" style={{ flex: 1 }} disabled={pos === 0} onClick={() => setPos((p) => Math.max(0, p - 1))}>
          ← Back
        </button>
        <button
          className="btn-primary"
          style={{ flex: 2 }}
          disabled={saving || (!question.optional && answers[question.id] == null)}
          onClick={goNext}
        >
          {saving ? "Saving…" : pos >= order.length - 1 ? "Next →" : "Next →"}
        </button>
      </div>
    </div>
  );
}
