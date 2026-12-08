// ─── events.js ───────────────────────────────────────────────
// Unified timestamped event store for circadian lifestyle tracking.
// Every tracked record (sleep, meal, water, exercise, medication,
// light, mood, vitals, note) is stored as one document in
// users/{uid}/events with a consistent schema.
//
// Schema:
//   type        string   event type (see EVENT_TYPES)
//   timestamp   number   epoch ms of the event (start time for spans)
//   endTime     number?  epoch ms (for events with duration)
//   dateKey     string   YYYY-MM-DD in the user's local timezone
//   timezone    string   IANA timezone captured at write time
//   source      string   'manual' | 'voice' | 'photo' | 'device' | 'ai'
//   confirmed   boolean  false for pending AI-extracted entries
//   details     object   type-specific payload (nutrition, intensity…)
//   createdAt   number   epoch ms
//   updatedAt   number   epoch ms

import { db } from "../firebase";
import {
  collection,
  addDoc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  orderBy,
  limit,
} from "firebase/firestore";

export const EVENT_TYPES = [
  "sleep",
  "meal",
  "water",
  "exercise",
  "steps",
  "medication",
  "supplement",
  "light",
  "screen",
  "mood",
  "energy",
  "vitals",
  "note",
];

export const EVENT_SOURCES = ["manual", "voice", "photo", "device", "ai"];

function dateKeyOf(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

function cacheKey(uid) {
  return `ns_events_${uid}`;
}

function readCache(uid) {
  try {
    return JSON.parse(localStorage.getItem(cacheKey(uid))) || [];
  } catch {
    return [];
  }
}

function writeCache(uid, events) {
  try {
    // Keep cache bounded: retain newest 5000 events.
    localStorage.setItem(
      cacheKey(uid),
      JSON.stringify(events.slice(-5000)),
    );
  } catch {}
}

function normalizeEvent(e) {
  return {
    id: e.id,
    type: e.type,
    timestamp: e.timestamp,
    endTime: e.endTime ?? null,
    dateKey: e.dateKey || dateKeyOf(e.timestamp),
    timezone:
      e.timezone ||
      Intl.DateTimeFormat().resolvedOptions().timeZone ||
      "local",
    source: e.source || "manual",
    confirmed: e.confirmed !== false,
    details: e.details || {},
    createdAt: e.createdAt || e.timestamp,
    updatedAt: e.updatedAt || e.createdAt || e.timestamp,
  };
}

export const eventStore = {
  /** Create an event. Returns the stored event (with id). */
  async add(uid, input) {
    const timestamp = input.timestamp ?? Date.now();
    const event = normalizeEvent({
      id: null,
      ...input,
      timestamp,
      endTime: input.endTime ?? null,
      dateKey: input.dateKey || dateKeyOf(timestamp),
    });
    delete event.id;

    let id = null;
    if (uid && db) {
      try {
        const ref = await addDoc(collection(db, "users", uid, "events"), {
          ...event,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
        id = ref.id;
      } catch (e) {
        console.warn("Firestore event add failed, using local cache:", e);
      }
    }
    if (!id) id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const stored = { ...event, id, createdAt: Date.now(), updatedAt: Date.now() };
    if (uid) {
      const cache = readCache(uid);
      cache.push(stored);
      writeCache(uid, cache);
    }
    return stored;
  },

  /** Update an existing event by id. */
  async update(uid, id, patch) {
    const updatedAt = Date.now();
    if (uid && db && !String(id).startsWith("local-")) {
      try {
        await updateDoc(doc(db, "users", uid, "events", id), {
          ...patch,
          updatedAt,
        });
      } catch (e) {
        console.warn("Firestore event update failed:", e);
      }
    }
    if (uid) {
      const cache = readCache(uid).map((e) =>
        e.id === id ? { ...e, ...patch, id, updatedAt } : e,
      );
      writeCache(uid, cache);
    }
    return { id, ...patch, updatedAt };
  },

  /** Delete an event by id. */
  async remove(uid, id) {
    if (uid && db && !String(id).startsWith("local-")) {
      try {
        await deleteDoc(doc(db, "users", uid, "events", id));
      } catch (e) {
        console.warn("Firestore event delete failed:", e);
      }
    }
    if (uid) {
      writeCache(
        uid,
        readCache(uid).filter((e) => e.id !== id),
      );
    }
  },

  /**
   * Load events. Options:
   *   dateKey  — single day 'YYYY-MM-DD'
   *   startMs / endMs — epoch range
   *   type     — filter by event type
   *   limitN   — max results (default 2000, newest last)
   * Merges Firestore results with the local cache (deduped by id).
   */
  async load(uid, opts = {}) {
    const { dateKey, startMs, endMs, type, limitN = 2000 } = opts;
    let results = [];
    const seen = new Set();

    const push = (list) => {
      for (const raw of list) {
        const e = normalizeEvent({ id: raw.id, ...raw });
        if (seen.has(e.id)) continue;
        if (type && e.type !== type) continue;
        if (dateKey && e.dateKey !== dateKey) continue;
        if (startMs != null && e.timestamp < startMs) continue;
        if (endMs != null && e.timestamp > endMs) continue;
        seen.add(e.id);
        results.push(e);
      }
    };

    // Local cache first so the UI works offline / without Firebase.
    if (uid) push(readCache(uid));

    if (uid && db) {
      try {
        let q = collection(db, "users", uid, "events");
        const constraints = [];
        if (dateKey) constraints.push(where("dateKey", "==", dateKey));
        constraints.push(orderBy("timestamp", "asc"));
        constraints.push(limit(Math.min(limitN, 3000)));
        const snap = await getDocs(query(q, ...constraints));
        push(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        // Re-sync cache with freshest server view merged in.
        const merged = [...readCache(uid)];
        const idx = new Map(merged.map((e, i) => [e.id, i]));
        for (const e of results) {
          if (idx.has(e.id)) merged[idx.get(e.id)] = e;
          else merged.push(e);
        }
        merged.sort((a, b) => a.timestamp - b.timestamp);
        writeCache(uid, merged.slice(-5000));
      } catch (e) {
        console.warn("Firestore events load failed, using cache:", e);
      }
    }

    results.sort((a, b) => a.timestamp - b.timestamp);
    if (startMs != null || endMs != null || dateKey) {
      // Range already filtered above; also apply endTime overlap for spans.
    }
    return results.slice(0, limitN);
  },

  /** All events for one local day. */
  forDate(uid, dateKey) {
    return this.load(uid, { dateKey });
  },

  /** Events overlapping a range (includes events that started before but end inside). */
  async forRange(uid, startMs, endMs, type) {
    const events = await this.load(uid, {
      startMs: startMs - 36 * 3600 * 1000, // sleep may start previous evening
      endMs,
      type,
      limitN: 5000,
    });
    return events.filter(
      (e) => e.timestamp <= endMs && (e.endTime ?? e.timestamp) >= startMs,
    );
  },
};

// ── Profile extras (circadian onboarding fields) ─────────────
export const profileStore = {
  async save(uid, patch) {
    if (uid && db) {
      try {
        const ref = doc(db, "users", uid, "data", "profile");
        const snap = await getDoc(ref);
        const base = snap.exists() ? snap.data() : {};
        await setDoc(ref, { ...base, ...patch }, { merge: true });
      } catch (e) {
        console.warn("Firestore profile patch failed:", e);
      }
    }
    return patch;
  },

  async get(uid) {
    if (uid && db) {
      try {
        const snap = await getDoc(doc(db, "users", uid, "data", "profile"));
        if (snap.exists()) return snap.data();
      } catch (e) {
        console.warn("Firestore profile read failed:", e);
      }
    }
    return null;
  },
};

// ── Assessments ──────────────────────────────────────────────
export const assessmentStore = {
  async save(uid, kind, data) {
    const payload = { ...data, updatedAt: Date.now(), kind };
    if (uid && db) {
      try {
        await setDoc(doc(db, "users", uid, "data", `assessment_${kind}`), payload);
      } catch (e) {
        console.warn("Firestore assessment save failed:", e);
      }
    }
    try {
      localStorage.setItem(`ns_assessment_${uid}_${kind}`, JSON.stringify(payload));
    } catch {}
    return payload;
  },

  async load(uid, kind) {
    try {
      const local = JSON.parse(
        localStorage.getItem(`ns_assessment_${uid}_${kind}`) || "null",
      );
      if (local) return local;
    } catch {}
    if (uid && db) {
      try {
        const snap = await getDoc(
          doc(db, "users", uid, "data", `assessment_${kind}`),
        );
        if (snap.exists()) {
          const data = snap.data();
          try {
            localStorage.setItem(
              `ns_assessment_${uid}_${kind}`,
              JSON.stringify(data),
            );
          } catch {}
          return data;
        }
      } catch (e) {
        console.warn("Firestore assessment read failed:", e);
      }
    }
    return null;
  },
};

// ── Goals ────────────────────────────────────────────────────
export const goalStore = {
  async list(uid) {
    if (uid && db) {
      try {
        const snap = await getDocs(collection(db, "users", uid, "goals"));
        return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      } catch (e) {
        console.warn("Firestore goals read failed:", e);
      }
    }
    try {
      return JSON.parse(localStorage.getItem(`ns_goals_${uid}`) || "[]");
    } catch {
      return [];
    }
  },

  async save(uid, goal) {
    let saved = { ...goal, updatedAt: Date.now() };
    if (uid && db) {
      try {
        if (goal.id && !String(goal.id).startsWith("local-")) {
          await setDoc(doc(db, "users", uid, "goals", goal.id), saved);
        } else {
          const ref = await addDoc(collection(db, "users", uid, "goals"), saved);
          saved.id = ref.id;
        }
      } catch (e) {
        console.warn("Firestore goal save failed:", e);
        saved.id = saved.id || `local-${Date.now()}`;
      }
    } else {
      saved.id = saved.id || `local-${Date.now()}`;
    }
    if (uid) {
      const goals = await this.list(uid);
      const idx = goals.findIndex((g) => g.id === saved.id);
      if (idx >= 0) goals[idx] = saved;
      else goals.push(saved);
      try {
        localStorage.setItem(`ns_goals_${uid}`, JSON.stringify(goals));
      } catch {}
    }
    return saved;
  },

  async remove(uid, id) {
    if (uid && db && !String(id).startsWith("local-")) {
      try {
        await deleteDoc(doc(db, "users", uid, "goals", id));
      } catch (e) {
        console.warn("Firestore goal delete failed:", e);
      }
    }
    if (uid) {
      const goals = (await this.list(uid)).filter((g) => g.id !== id);
      try {
        localStorage.setItem(`ns_goals_${uid}`, JSON.stringify(goals));
      } catch {}
    }
  },
};

// ── Settings / programme state ───────────────────────────────
export const settingsStore = {
  async get(uid, key, fallback = null) {
    if (uid && db) {
      try {
        const snap = await getDoc(doc(db, "users", uid, "data", `settings_${key}`));
        if (snap.exists()) return snap.data().value ?? fallback;
      } catch (e) {
        console.warn("Firestore settings read failed:", e);
      }
    }
    try {
      const v = localStorage.getItem(`ns_setting_${uid}_${key}`);
      return v != null ? JSON.parse(v) : fallback;
    } catch {
      return fallback;
    }
  },

  async set(uid, key, value) {
    if (uid && db) {
      try {
        await setDoc(
          doc(db, "users", uid, "data", `settings_${key}`),
          { value, updatedAt: Date.now() },
        );
      } catch (e) {
        console.warn("Firestore settings write failed:", e);
      }
    }
    try {
      localStorage.setItem(`ns_setting_${uid}_${key}`, JSON.stringify(value));
    } catch {}
    return value;
  },
};
