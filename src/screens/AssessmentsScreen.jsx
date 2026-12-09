// ─── AssessmentsScreen.jsx ────────────────────────────────────
// Hub for the three assessment modules + multi-step runner
// with progress, auto-save and resume-later.
import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft, ChevronRight, Clock, MoonStar, Leaf,
  CheckCircle2, Play, RotateCcw,
} from "lucide-react";
import {
  CIRCADIANS_QUESTIONS, PRAKRITI_SECTIONS, SLEEP_QUESTIONS,
  DISCLAIMER, scoreCircadian, scorePrakriti, scoreSleepQuestionnaire,
} from "../data/assessments";
import { assessmentStore, profileStore } from "../services/events";
import { storage } from "../utils/storage";

const ASSESSMENTS = [
  {
    key: "circadian",
    title: "Circadian Lifestyle",
    desc: "25 questions about your sleep-wake timing, light, meals and routine — based on the published ChronoPrakriti questionnaire.",
    icon: Clock,
    color: "var(--accent)",
    count: CIRCADIANS_QUESTIONS.length,
    minutes: "~6 min",
  },
  {
    key: "sleep",
    title: "Sleep Assessment",
    desc: "11 questions about your sleep schedule, quality and daytime sleepiness. Custom questionnaire.",
    icon: MoonStar,
    color: "var(--accent2)",
    count: SLEEP_QUESTIONS.length,
    minutes: "~3 min",
  },
  {
    key: "prakriti",
    title: "Prakriti Profile",
    desc: "103 questions exploring Vata, Pitta and Kapha tendencies — answer Yes/No in quick batches.",
    icon: Leaf,
    color: "var(--green)",
    count: 103,
    minutes: "~8 min",
  },
];

export default function AssessmentsScreen({ uid }) {
  const [active, setActive] = useState(null); // assessment key being run
  const [results, setResults] = useState({});
  const [inProgress, setInProgress] = useState({});

  useEffect(() => {
    let live = true;
    (async () => {
      const [c, s, p] = await Promise.all([
        assessmentStore.load(uid, "circadian"),
        assessmentStore.load(uid, "sleep"),
        assessmentStore.load(uid, "prakriti"),
      ]);
      if (!live) return;
      if (c?.result) setResults((r) => ({ ...r, circadian: c.result }));
      if (s?.result) setResults((r) => ({ ...r, sleep: s.result }));
      if (p?.result) setResults((r) => ({ ...r, prakriti: p.result }));
      const prog = {};
      for (const key of ["circadian", "sleep", "prakriti"]) {
        const saved = await assessmentStore.load(uid, key);
        if (saved?.answers && !saved?.submitted) prog[key] = saved;
      }
      setInProgress(prog);
    })();
    return () => {
      live = false;
    };
  }, [uid]);

  if (active) {
    if (active === "prakriti") {
      return (
        <PrakritiRunner
          uid={uid}
          saved={inProgress.prakriti}
          onExit={() => setActive(null)}
          onComplete={(result) => {
            setResults((r) => ({ ...r, prakriti: result }));
            setActive(null);
          }}
        />
      );
    }
    return (
      <AssessmentRunner
        uid={uid}
        kind={active}
        saved={inProgress[active]}
        onExit={() => setActive(null)}
        onComplete={(result) => {
          setResults((r) => ({ ...r, [active]: result }));
          setActive(null);
        }}
      />
    );
  }

  return (
    <div className="screen">
      <div style={{ padding: "24px 24px 0" }}>
        <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 24, color: "var(--primary-dark)" }}>Assessments</div>
        <div style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 4, lineHeight: 1.5 }}>
          {DISCLAIMER}
        </div>
      </div>

      <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
        {ASSESSMENTS.map((a) => {
          const done = !!results[a.key];
          const resuming = !!inProgress[a.key];
          const Icon = a.icon;
          return (
            <div key={a.key} className="card card-hover">
              <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
                <div style={{ width: 44, height: 44, borderRadius: 12, background: `color-mix(in srgb, ${a.color} 12%, white)`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Icon size={22} color={a.color} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ fontFamily: "var(--font-head)", fontWeight: 700, fontSize: 16, color: "var(--text)" }}>{a.title}</div>
                    {done && <CheckCircle2 size={16} color="var(--green)" />}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 3, lineHeight: 1.5 }}>{a.desc}</div>
                  <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 6, fontWeight: 600 }}>
                    {a.count} questions · {a.minutes}
                    {resuming && <span className="badge badge-amber" style={{ marginLeft: 8 }}>in progress</span>}
                  </div>
                  {done && (
                    <button className="btn-ghost" style={{ marginTop: 10, fontSize: 12, padding: "6px 12px" }} onClick={() => setActive(a.key)}>
                      View / retake
                    </button>
                  )}
                </div>
                {!done && (
                  <button className="btn-primary" style={{ padding: "10px 16px", fontSize: 13, whiteSpace: "nowrap", alignSelf: "center" }} onClick={() => setActive(a.key)}>
                    {resuming ? "Resume" : <><Play size={14} style={{ display: "inline", verticalAlign: -2 }} /> Start</>}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ padding: "0 20px 30px" }}>
        <div className="card" style={{ background: "var(--surface2)", border: "1px dashed var(--border-strong)" }}>
          <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.6 }}>
            <strong style={{ color: "var(--text)" }}>About the Prakriti assessment:</strong> the 103 questions reproduce the public
            ChronoPrakriti questionnaire verbatim. Our scoring is a transparent exploratory method
            (% of “Yes” answers per section) — it is not ChronoPrakriti’s proprietary algorithm
            and is not a medical diagnosis.
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Generic runner ───────────────────────────────────────────
function AssessmentRunner({ uid, kind, saved, onExit, onComplete }) {
  const questions = useMemo(() => {
    if (kind === "circadian") return CIRCADIANS_QUESTIONS;
    if (kind === "sleep") return SLEEP_QUESTIONS;
    return [];
  }, [kind]);

  const [answers, setAnswers] = useState(saved?.answers || {});
  const [idx, setIdx] = useState(() => {
    // Resume at first unanswered question.
    if (saved?.answers) {
      const firstUnanswered = questions.findIndex(
        (q) => saved.answers[q.id] == null,
      );
      return firstUnanswered >= 0 ? firstUnanswered : 0;
    }
    return 0;
  });
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [result, setResult] = useState(null);

  let persistTimer = null;
  function persistSoon(ans) {
    clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      assessmentStore.save(uid, kind, { answers: ans, submitted: false });
    }, 600);
  }

  async function finish(finalAnswers) {
    setSaving(true);
    let res;
    if (kind === "circadian") res = scoreCircadian(finalAnswers);
    else if (kind === "sleep") res = scoreSleepQuestionnaire(finalAnswers);
    else res = scorePrakriti(finalAnswers);
    setResult(res);
    await assessmentStore.save(uid, kind, { answers: finalAnswers, submitted: true, result: res, completedAt: Date.now() });
    // Mark profile flags.
    try {
      const profile = storage.getProfile() || {};
      const flag = kind === "circadian" ? "circadianAssessmentDone" : kind === "sleep" ? "sleepAssessmentDone" : "prakritiAssessmentDone";
      const updated = { ...profile, [flag]: true };
      storage.setProfile(uid, updated);
      await profileStore.save(uid, { [flag]: true });
    } catch {}
    setSaving(false);
    setDone(true);
  }

  function pick(questionId, value) {
    const next = { ...answers, [questionId]: value };
    setAnswers(next);
    persistSoon(next);
    const qi = questions.findIndex((q) => q.id === questionId);
    setTimeout(() => {
      if (qi < questions.length - 1) setIdx(qi + 1);
      else finish(next);
    }, 200);
  }

  // ── Results view ─────────────────────────────────────────
  if (done && result) {
    return <AssessmentResult kind={kind} result={result} onDone={() => onComplete(result)} onRetake={() => { setDone(false); setAnswers({}); setIdx(0); }} />;
  }

  // ── Standard runner (circadian & sleep) ──────────────────
  const question = questions[idx];
  const progress = ((idx + 1) / questions.length) * 100;

  return (
    <div className="screen">
      <div style={{ padding: "20px 24px 0", position: "sticky", top: 0, background: "var(--bg)", zIndex: 10 }}>
        <button className="btn-ghost" style={{ padding: "6px 12px", fontSize: 12, marginBottom: 10 }} onClick={onExit}>
          <ChevronLeft size={14} style={{ display: "inline", verticalAlign: -2 }} /> Exit (progress saved)
        </button>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700, color: "var(--text-muted)", marginBottom: 6 }}>
          <span>{ASSESSMENTS.find((a) => a.key === kind)?.title}</span>
          <span>{idx + 1} / {questions.length} · {Math.round(progress)}%</span>
        </div>
        <div className="progress-track"><div className="progress-fill" style={{ width: `${progress}%` }} /></div>
      </div>

      <div style={{ padding: "20px 24px 0" }} className="animate-up" key={question.id}>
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
                persistSoon(next);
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
                persistSoon(next);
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
                onClick={() => pick(question.id, opt)}
              >
                {opt}
              </button>
            ))}
          </div>
        )}
        {question.optional && <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 8 }}>Optional — you can skip.</div>}
      </div>

      <div style={{ padding: "20px 24px", display: "flex", gap: 10 }}>
        <button className="btn-outline" style={{ flex: 1 }} disabled={idx === 0} onClick={() => setIdx((i) => Math.max(0, i - 1))}>
          ← Back
        </button>
        <button
          className="btn-primary"
          style={{ flex: 2 }}
          disabled={saving || (answers[question.id] == null && !question.optional)}
          onClick={() => {
            if (idx < questions.length - 1) setIdx(idx + 1);
            else finish(answers);
          }}
        >
          {idx === questions.length - 1 ? (saving ? "Saving…" : "Finish") : "Next →"}
        </button>
      </div>
    </div>
  );
}

// ── Prakriti runner (separate because it's sectioned) ────────
export function PrakritiRunner({ uid, saved, onExit, onComplete }) {
  const sections = useMemo(() => {
    // Section 0 = circadian questions 1–25, then 3 dosha sections.
    return [
      { key: "circadian", label: "Circadian lifestyle", range: "Questions 1–25", questions: CIRCADIANS_QUESTIONS },
      ...PRAKRITI_SECTIONS,
    ];
  }, []);

  const [sectionIdx, setSectionIdx] = useState(0);
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState(saved?.answers || {});
  const [done, setDone] = useState(false);
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);

  const section = sections[sectionIdx];
  const question = section.questions[qIdx];
  const totalQuestions = sections.reduce((a, s) => a + s.questions.length, 0);
  const answeredCount = Object.keys(answers).filter((k) => answers[k] != null && answers[k] !== "").length;
  const progress = (answeredCount / totalQuestions) * 100;

  function persistSoon(ans) {
    assessmentStore.save(uid, "prakriti", { answers: ans, submitted: false });
  }

  async function finish(finalAnswers) {
    setSaving(true);
    const res = scorePrakriti(finalAnswers);
    setResult(res);
    await assessmentStore.save(uid, "prakriti", { answers: finalAnswers, submitted: true, result: res, completedAt: Date.now() });
    try {
      const profile = storage.getProfile() || {};
      const updated = { ...profile, prakritiAssessmentDone: true };
      storage.setProfile(uid, updated);
      await profileStore.save(uid, { prakritiAssessmentDone: true });
    } catch {}
    setSaving(false);
    setDone(true);
  }

  if (done && result) {
    return <AssessmentResult kind="prakriti" result={result} onDone={() => onComplete(result)} onRetake={() => { setDone(false); setAnswers({}); setSectionIdx(0); setQIdx(0); }} />;
  }

  const isLast = sectionIdx === sections.length - 1 && qIdx === section.questions.length - 1;
  const isCircadianSection = section.key === "circadian";
  const sectionAnswered = section.questions.filter((q) => answers[q.id] != null && answers[q.id] !== "").length;
  const allSectionAnswered = sectionAnswered === section.questions.length;

  function goNextSection() {
    if (sectionIdx < sections.length - 1) {
      setSectionIdx(sectionIdx + 1);
      setQIdx(0);
      window.scrollTo({ top: 0 });
    } else {
      finish(answers);
    }
  }

  // ── Bulk Yes/No grid for dosha sections ──────────────────
  if (!isCircadianSection) {
    return (
      <div className="screen">
        <div style={{ padding: "20px 24px 0", position: "sticky", top: 0, background: "var(--bg)", zIndex: 10 }}>
          <button className="btn-ghost" style={{ padding: "6px 12px", fontSize: 12, marginBottom: 10 }} onClick={onExit}>
            <ChevronLeft size={14} style={{ display: "inline", verticalAlign: -2 }} /> Exit (progress saved)
          </button>
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", marginBottom: 4 }}>
            Section {sectionIdx + 1} of {sections.length} · {section.label}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700, color: "var(--text-muted)", marginBottom: 6 }}>
            <span>Prakriti Profile</span>
            <span>{answeredCount} / {totalQuestions} answered</span>
          </div>
          <div className="progress-track"><div className="progress-fill" style={{ width: `${progress}%` }} /></div>
          <div className="chip-row" style={{ marginTop: 10 }}>
            {sections.map((s, i) => (
              <span key={s.key} className={`badge ${i === sectionIdx ? "badge-blue" : "badge-grey"}`} style={{ fontSize: 10 }}>
                {i + 1}. {s.key === "circadian" ? "Circadian" : s.key[0].toUpperCase() + s.key.slice(1)}
              </span>
            ))}
          </div>
        </div>

        <div style={{ padding: "16px 20px 110px" }}>
          <div style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 14, lineHeight: 1.5 }}>
            Answer <strong>Yes</strong> or <strong>No</strong> for each statement — tap quickly, you can change answers anytime.
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {section.questions.map((q, i) => (
              <div key={q.id} className="card" style={{ padding: "14px 16px" }}>
                <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: "var(--text-faint)", minWidth: 22, paddingTop: 2 }}>{i + 1}.</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13.5, color: "var(--text)", lineHeight: 1.55, marginBottom: 10 }}>{q.text}</div>
                    <div className="yn-pair">
                      {["Yes", "No"].map((opt) => (
                        <button
                          key={opt}
                          className={`yn-btn ${opt.toLowerCase()} ${answers[q.id] === opt ? "selected" : ""}`}
                          onClick={() => {
                            const next = { ...answers, [q.id]: opt };
                            setAnswers(next);
                            persistSoon(next);
                          }}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ position: "sticky", bottom: 0, padding: "12px 20px", background: "linear-gradient(180deg, transparent, var(--bg) 30%)" }}>
          <button
            className="btn-primary"
            disabled={!allSectionAnswered || saving}
            onClick={goNextSection}
          >
            {saving ? "Saving…" : isLast ? "See results" : `Continue — ${section.questions.length - sectionAnswered} unanswered`}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <div style={{ padding: "20px 24px 0", position: "sticky", top: 0, background: "var(--bg)", zIndex: 10 }}>
        <button className="btn-ghost" style={{ padding: "6px 12px", fontSize: 12, marginBottom: 10 }} onClick={onExit}>
          <ChevronLeft size={14} style={{ display: "inline", verticalAlign: -2 }} /> Exit (progress saved)
        </button>
        <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", marginBottom: 4 }}>
          Section {sectionIdx + 1} of {sections.length} · {section.label} · {section.range}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700, color: "var(--text-muted)", marginBottom: 6 }}>
          <span>Prakriti Profile</span>
          <span>{answeredCount} / {totalQuestions} · {Math.round(progress)}%</span>
        </div>
        <div className="progress-track"><div className="progress-fill" style={{ width: `${progress}%` }} /></div>
        {/* Section dots */}
        <div className="chip-row" style={{ marginTop: 10 }}>
          {sections.map((s, i) => (
            <span key={s.key} className={`badge ${i === sectionIdx ? "badge-blue" : "badge-grey"}`} style={{ fontSize: 10 }}>
              {i + 1}. {s.key === "circadian" ? "Circadian" : s.key[0].toUpperCase() + s.key.slice(1)}
            </span>
          ))}
        </div>
      </div>

      <div style={{ padding: "20px 24px 0" }} className="animate-up" key={`${sectionIdx}-${qIdx}`}>
        <div style={{ fontSize: 11, color: "var(--text-faint)", fontWeight: 700, marginBottom: 8 }}>
          Question {qIdx + 1} of {section.questions.length}
        </div>
        <div style={{ fontFamily: "var(--font-head)", fontWeight: 700, fontSize: 16, color: "var(--text)", marginBottom: 16, lineHeight: 1.45 }}>
          {question.text}
        </div>
        <div>
          {question.options.map((opt) => (
            <button
              key={opt}
              className={`assess-option ${answers[question.id] === opt ? "selected" : ""}`}
              onClick={() => {
                const next = { ...answers, [question.id]: opt };
                setAnswers(next);
                persistSoon(next);
                setTimeout(() => {
                  if (isLast) finish(next);
                  else if (qIdx < section.questions.length - 1) setQIdx(qIdx + 1);
                  else if (sectionIdx < sections.length - 1) { setSectionIdx(sectionIdx + 1); setQIdx(0); }
                }, 160);
              }}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding: "20px 24px", display: "flex", gap: 10 }}>
        <button
          className="btn-outline"
          style={{ flex: 1 }}
          disabled={qIdx === 0 && sectionIdx === 0}
          onClick={() => {
            if (qIdx > 0) setQIdx(qIdx - 1);
            else if (sectionIdx > 0) {
              setSectionIdx(sectionIdx - 1);
              setQIdx(sections[sectionIdx - 1].questions.length - 1);
            }
          }}
        >
          ← Back
        </button>
        <button
          className="btn-primary"
          style={{ flex: 2 }}
          disabled={answers[question.id] == null || saving}
          onClick={() => {
            if (qIdx < section.questions.length - 1) setQIdx(qIdx + 1);
            else if (sectionIdx < sections.length - 1) { setSectionIdx(sectionIdx + 1); setQIdx(0); }
            else finish(answers);
          }}
        >
          {isLast ? (saving ? "Saving…" : "See results") : "Next →"}
        </button>
      </div>
    </div>
  );
}

// ── Result views ─────────────────────────────────────────────
function AssessmentResult({ kind, result, onDone, onRetake }) {
  return (
    <div className="screen">
      <div style={{ padding: "24px 24px 0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <CheckCircle2 size={26} color="var(--green)" />
          <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 22, color: "var(--primary-dark)" }}>Assessment complete</div>
        </div>
        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{result.disclaimer}</div>
      </div>

      <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
        {kind === "circadian" && <CircadianResult r={result} />}
        {kind === "sleep" && <SleepResult r={result} />}
        {kind === "prakriti" && <PrakritiResult r={result} />}

        <div className="card" style={{ background: "var(--surface2)" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>Scoring method</div>
          <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.6 }}>{result.method}</div>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button className="btn-outline" style={{ flex: 1 }} onClick={onRetake}>
            <RotateCcw size={14} style={{ display: "inline", verticalAlign: -2 }} /> Retake
          </button>
          <button className="btn-primary" style={{ flex: 2 }} onClick={onDone}>Done</button>
        </div>
      </div>
    </div>
  );
}

function CircadianResult({ r }) {
  const fmt = (m) => m == null ? "–" : `${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, "0")}`;
  return (
    <>
      {r.chronotypeHint && (
        <div className="card" style={{ borderLeft: "3px solid var(--accent)" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Observed pattern</div>
          <div style={{ fontFamily: "var(--font-head)", fontWeight: 800, fontSize: 20, color: "var(--primary-dark)", marginTop: 4 }}>{r.chronotypeHint}</div>
        </div>
      )}
      <div className="card">
        <div className="kv-row"><span className="k">Workday wake-up</span><span className="v">{fmt(r.workWakeMin)}</span></div>
        <div className="kv-row"><span className="k">Free-day wake-up</span><span className="v">{fmt(r.freeWakeMin)}</span></div>
        <div className="kv-row"><span className="k">Workday bedtime</span><span className="v">{fmt(r.workSleepMin)}</span></div>
        <div className="kv-row"><span className="k">Free-day bedtime</span><span className="v">{fmt(r.freeSleepMin)}</span></div>
        <div className="kv-row"><span className="k">Work/free wake difference</span><span className="v">{r.socialJetLagMin != null ? `${Math.round(r.socialJetLagMin / 60 * 10) / 10} h` : "–"}</span></div>
        <div className="kv-row"><span className="k">Preferred mental peak</span><span className="v">{r.peakWindow || "–"}</span></div>
      </div>
      {r.flags?.length > 0 && (
        <div className="card">
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>Worth watching</div>
          {r.flags.map((f, i) => (
            <div key={i} style={{ fontSize: 13, color: "var(--text)", padding: "6px 0", borderBottom: i < r.flags.length - 1 ? "1px solid var(--border)" : "none" }}>• {f}</div>
          ))}
        </div>
      )}
    </>
  );
}

function SleepResult({ r }) {
  const fmt = (m) => m == null ? "–" : `${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, "0")}`;
  return (
    <div className="card">
      <div className="kv-row"><span className="k">Estimated sleep duration</span><span className="v">{r.estimatedDurationMin != null ? `${(r.estimatedDurationMin / 60).toFixed(1)} h` : "–"}</span></div>
      <div className="kv-row"><span className="k">Free-day duration</span><span className="v">{r.freeDayDurationMin != null ? `${(r.freeDayDurationMin / 60).toFixed(1)} h` : "–"}</span></div>
      <div className="kv-row"><span className="k">Sleep midpoint</span><span className="v">{fmt(r.sleepMidpointMin)}</span></div>
      <div className="kv-row"><span className="k">Work/free midpoint gap</span><span className="v">{r.socialJetLagMin != null ? `${Math.round(r.socialJetLagMin / 60 * 10) / 10} h` : "–"}</span></div>
      {r.sleepDebtMin != null && (
        <div className="kv-row"><span className="k">Estimated nightly shortfall vs target</span><span className="v">{Math.round(r.sleepDebtMin)} min</span></div>
      )}
      <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 10, lineHeight: 1.5 }}>{r.assumptions}</div>
    </div>
  );
}

function PrakritiResult({ r }) {
  const names = { vata: "Vata", pitta: "Pitta", kapha: "Kapha" };
  const colors = { vata: "#6366f1", pitta: "#ef4444", kapha: "#0d9488" };
  return (
    <>
      <div className="card">
        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>Tendency profile</div>
        {Object.entries(r.normalized).map(([k, pct]) => (
          <div key={k} style={{ marginBottom: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
              <span>{names[k]} {k === r.dominant && <span className="badge badge-green" style={{ fontSize: 9, marginLeft: 4 }}>dominant</span>}</span>
              <span style={{ color: "var(--text-muted)" }}>{pct}%</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${pct}%`, background: colors[k] }} />
            </div>
            <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 2 }}>{r.doshas[k].yes}/{r.doshas[k].total} “Yes” answers</div>
          </div>
        ))}
      </div>
      <div className="card" style={{ background: "rgba(13,148,136,0.06)", borderColor: "rgba(13,148,136,0.25)" }}>
        <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.6 }}>
          This is a <strong>traditional self-assessment</strong> inspired by Ayurveda. It is kept
          separate from your physiological circadian analytics and is not a medical diagnosis.
        </div>
      </div>
    </>
  );
}
