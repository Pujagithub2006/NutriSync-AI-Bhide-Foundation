// ─── voiceLog.js ─────────────────────────────────────────────
// Voice-based logging: Web Speech API for transcription +
// deterministic parser that converts utterances into structured
// event drafts. Ambiguous input returns needsClarification.

export function isVoiceSupported() {
  return (
    typeof window !== "undefined" &&
    ("webkitSpeechRecognition" in window || "SpeechRecognition" in window)
  );
}

export function listenOnce({ lang = "en-IN", timeoutMs = 12000 } = {}) {
  return new Promise((resolve, reject) => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return reject(new Error("Speech recognition not supported"));
    const rec = new SR();
    rec.lang = lang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    const timer = setTimeout(() => {
      try { rec.stop(); } catch {}
      reject(new Error("No speech detected — try again."));
    }, timeoutMs);
    rec.onresult = (e) => {
      clearTimeout(timer);
      const text = e.results[0][0].transcript;
      resolve(text);
    };
    rec.onerror = (e) => {
      clearTimeout(timer);
      reject(new Error(e.error === "not-allowed" ? "Microphone permission denied" : `Speech error: ${e.error}`));
    };
    rec.onend = () => clearTimeout(timer);
    try {
      rec.start();
    } catch (e) {
      clearTimeout(timer);
      reject(e);
    }
  });
}

// ── deterministic transcript parser ─────────────────────────
const MEAL_WORDS = /\b(had|ate|eat|eating|drank|drink|lunch|dinner|breakfast|snack|meal)\b/i;
const WATER_RE = /(\d+(?:\.\d+)?)\s*(ml|millilit(?:er|re)s?|l|lit(?:er|re)s?|glasses?|glass|cups?|cup)\s*(of)?\s*(water|hydration)/i;
const WATER_WORD_RE = /(water|hydration)/i;
const SLEEP_RE = /(sleep|slept|bed|bedtime|went to bed|hit the hay)/i;
const WAKE_RE = /(wake|woke|waking|get up|got up|risen)/i;
const EXERCISE_RE = /(walk|walked|running|ran|jog|yoga|gym|exercise|workout|cycle|cycling|swim|cricket|football|badminton|lifting|weights)/i;
const MED_RE = /(medicine|medication|pill|tablet|capsule|dose|metformin|insulin|vitamin)/i;
const STEPS_RE = /(\d[\d,]*)\s*steps?/i;

function parseTime(text) {
  // "at 1:30 pm", "at 7 pm", "7:30 in the morning"
  let m = text.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?/i);
  if (!m) return null;
  let h = parseInt(m[1], 10);
  const min = m[2] ? parseInt(m[2], 10) : 0;
  const mer = (m[3] || "").toLowerCase().replace(/\./g, "");
  const hasMer = !!mer;
  const morning = /morning|am/.test(text.toLowerCase());
  const evening = /evening|night|pm/.test(text.toLowerCase());
  if (hasMer) {
    if (mer === "pm" && h < 12) h += 12;
    if (mer === "am" && h === 12) h = 0;
  } else if (h <= 6 && (morning || evening)) {
    // "6" with morning/night context
    if (morning) h += 0;
    else if (evening || /night|sleep|bed/.test(text.toLowerCase())) h += 12;
  } else if (h >= 1 && h <= 6 && /night|sleep|bed|pm/.test(text.toLowerCase())) {
    h += 12;
  } else if (h >= 7 && h <= 11 && /pm|night|evening/.test(text.toLowerCase()) && !/am|morning/.test(text.toLowerCase())) {
    h += 12;
  }
  if (h > 23) return null;
  return { hours: h, minutes: min };
}

function timeToToday(h, min, { past = true } = {}) {
  const d = new Date();
  d.setHours(h, min, 0, 0);
  // If the parsed time is in the future and likely meant today-past, shift back a day for sleep events.
  if (past && d.getTime() > Date.now() + 30 * 60000) {
    // caller decides; keep as-is for meals
  }
  return d.getTime();
}

/**
 * Parse a transcript into an event draft.
 * Returns { kind:'event', event:{type,timestamp,endTime,details} }
 *      or { kind:'clarify', question, partial }
 *      or { kind:'unknown', message }
 */
export function parseTranscript(text) {
  const t = text.trim();
  const lower = t.toLowerCase();

  // Water
  let m = t.match(WATER_RE);
  if (m || WATER_WORD_RE.test(t)) {
    let ml = 250;
    let when = null;
    if (m) {
      const qty = parseFloat(m[1]);
      const unit = m[2].toLowerCase();
      if (unit.startsWith("l") || unit.startsWith("lit")) ml = qty * 1000;
      else if (unit.startsWith("gl") || unit.startsWith("glass") || unit.startsWith("cup")) ml = qty * 250;
      else ml = qty;
      when = parseTime(t.slice(m.index + m[0].length));
    }
    const ts = when ? timeToToday(when.hours, when.minutes) : Date.now();
    return {
      kind: "event",
      event: { type: "water", timestamp: ts, details: { ml: Math.round(ml) } },
      summary: `Water · ${Math.round(ml)} ml`,
    };
  }

  // Steps
  m = t.match(STEPS_RE);
  if (m) {
    const steps = parseInt(m[1].replace(/,/g, ""), 10);
    return {
      kind: "event",
      event: { type: "steps", timestamp: Date.now(), details: { steps } },
      summary: `Steps · ${steps.toLocaleString()}`,
    };
  }

  // Sleep: "slept at 11:30 pm" / "went to bed at 10" / "woke up at 6:30"
  if (WAKE_RE.test(t) && /\d/.test(t)) {
    const tm = parseTime(t);
    if (tm) {
      return {
        kind: "event",
        event: { type: "note", timestamp: timeToToday(tm.hours, tm.minutes), details: { text: `Woke up ${t}` } },
        summary: `Wake-up noted · ${tm.hours}:${String(tm.minutes).padStart(2, "0")}`,
        clarify: "For accurate sleep analytics, log sleep as a bedtime→wake pair in Daily Tracking.",
      };
    }
  }
  if (SLEEP_RE.test(t) && /\d/.test(t)) {
    const tm = parseTime(t);
    if (tm) {
      return {
        kind: "event",
        event: { type: "note", timestamp: timeToToday(tm.hours, tm.minutes), details: { text: `Sleep noted: ${t}` } },
        summary: `Sleep time noted · ${tm.hours}:${String(tm.minutes).padStart(2, "0")}`,
        clarify: "To compute sleep duration, add the wake-up time in Daily Tracking → Sleep.",
      };
    }
  }

  // Medication
  if (MED_RE.test(t)) {
    const tm = parseTime(t);
    return {
      kind: "event",
      event: {
        type: "medication",
        timestamp: tm ? timeToToday(tm.hours, tm.minutes) : Date.now(),
        details: { name: t.replace(/^(i\s+)?(took|had|taken)\s+/i, "").trim() || "Medication", taken: true },
      },
      summary: `Medication · ${timeToToday(tm?.hours ?? new Date().getHours(), tm?.minutes ?? new Date().getMinutes()) ? new Date(timeToToday(tm?.hours ?? new Date().getHours(), tm?.minutes ?? new Date().getMinutes())).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "now"}`,
    };
  }

  // Exercise
  if (EXERCISE_RE.test(t)) {
    const durM = t.match(/(\d+)\s*(min|minute|minutes|mins|hour|hours|hr)/i);
    let durationMin = 30;
    if (durM) {
      durationMin = /hour|hr/i.test(durM[2]) ? parseInt(durM[1], 10) * 60 : parseInt(durM[1], 10);
    }
    const tm = parseTime(t);
    const start = tm ? timeToToday(tm.hours, tm.minutes) : Date.now() - durationMin * 60000;
    const name = t.replace(/^(i\s+)?(went for a|did|did some|had a)?\s*/i, "").replace(/\bfor\s+\d+\s*(min|minute|minutes|mins|hour|hours|hr|hours?)\b/i, "").trim() || "Exercise";
    return {
      kind: "event",
      event: {
        type: "exercise",
        timestamp: start,
        endTime: start + durationMin * 60000,
        details: { name: name[0].toUpperCase() + name.slice(1), durationMin, intensity: "moderate" },
      },
      summary: `Exercise · ${name} · ${durationMin} min`,
    };
  }

  // Meal (fallback for "had X")
  if (MEAL_WORDS.test(t)) {
    const tm = parseTime(t);
    const food = t
      .replace(/^(i\s+)?(had|ate|eat|drank|drink)\s+(breakfast|lunch|dinner|a snack|snack)?\s*/i, "")
      .replace(/\s+at\s+\d{1,2}(:\d{2})?\s*(am|pm|a\.m\.|p\.m\.)?.*$/i, "")
      .trim();
    if (!food) {
      return { kind: "clarify", question: "What did you have? e.g. \"two chapatis, dal and rice\"", partial: t };
    }
    return {
      kind: "event",
      event: {
        type: "meal",
        timestamp: tm ? timeToToday(tm.hours, tm.minutes) : Date.now(),
        details: { name: food, calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, mealType: guessMealType(tm?.hours ?? new Date().getHours()) },
      },
      summary: `Meal · ${food}`,
      clarify: "Nutrition values unknown — please enter them or use photo search.",
    };
  }

  return {
    kind: "unknown",
    message: "I couldn't turn that into a log entry. Try things like:\n• “I had dal rice at 1:30 pm”\n• “Drank 500 ml water”\n• “Walked 30 minutes”\n• “Took my medicine”",
  };
}

function guessMealType(h) {
  if (h >= 4 && h < 11) return "Breakfast";
  if (h >= 11 && h < 16) return "Lunch";
  if (h >= 16 && h < 21) return "Snack";
  return "Dinner";
}
