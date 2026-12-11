// ─── storage.js ───────────────────────────────────────────────
// Uses Firebase Firestore for cloud storage + localStorage cache

import { db } from "../firebase";
import {
  enqueuePending,
  readPending,
  removePending,
  dropPendingWhere,
  flushSimplePending,
} from "../services/pendingSync";
import {
  doc,
  getDoc,
  setDoc,
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  query,
  orderBy,
} from "firebase/firestore";

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function cacheGet(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function cacheSet(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

async function flushPendingMeals(uid, limit = 50) {
  if (!uid || !db) return 0;
  const items = readPending(uid, "meals").slice(0, limit);
  if (!items.length) return 0;

  let flushed = 0;
  for (const item of items) {
    try {
      if (item.op === "delete") {
        await deleteDoc(
          doc(db, "users", uid, "diary", item.dateKey, "meals", item.id),
        );
        removePending(uid, "meals", item.pendingId);
        flushed += 1;
        continue;
      }

      const ref = collection(db, "users", uid, "diary", item.dateKey, "meals");
      const docRef = await addDoc(ref, item.payload);
      const cacheKeyName = `ns_diary_${item.dateKey}`;
      const current = cacheGet(cacheKeyName) || [];
      const uploaded = { ...item.payload, id: docRef.id };
      const idx = current.findIndex((m) => m.id === item.localId);
      if (idx >= 0) current[idx] = uploaded;
      else current.push(uploaded);
      current.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
      cacheSet(cacheKeyName, current);
      removePending(uid, "meals", item.pendingId);
      flushed += 1;
    } catch (e) {
      break;
    }
  }
  return flushed;
}

export const storage = {
  // ── Profile ────────────────────────────────────────────────
  getProfile: () => cacheGet("ns_profile"),

  setProfile: async (uid, profile) => {
    cacheSet("ns_profile", profile);
    if (uid && db) {
      try {
        await setDoc(doc(db, "users", uid, "data", "profile"), profile);
      } catch (e) {
        console.warn("Firestore profile save failed, using local cache:", e);
        enqueuePending(uid, "profile", {
          path: ["data", "profile"],
          payload: profile,
          merge: true,
        });
      }
    }
    return true;
  },

  patchProfile: async (uid, patch) => {
    const current = cacheGet("ns_profile") || {};
    const merged = { ...current, ...patch };
    cacheSet("ns_profile", merged);
    if (uid && db) {
      try {
        await setDoc(doc(db, "users", uid, "data", "profile"), patch, {
          merge: true,
        });
      } catch (e) {
        console.warn("Firestore profile patch failed, using local cache:", e);
        enqueuePending(uid, "profile", {
          path: ["data", "profile"],
          payload: patch,
          merge: true,
        });
      }
    }
    return merged;
  },

  loadProfile: async (uid) => {
    if (!uid || !db) return cacheGet("ns_profile");
    await flushSimplePending(uid, "profile");
    try {
      const snap = await getDoc(doc(db, "users", uid, "data", "profile"));
      if (snap.exists()) {
        const data = snap.data();
        cacheSet("ns_profile", data);
        return data;
      }
    } catch (e) {
      console.warn("Firestore read failed, using cache:", e);
    }
    return cacheGet("ns_profile");
  },

  // ── Diary ──────────────────────────────────────────────────
  getTodayKey: todayKey,

  getDiary: () => cacheGet(`ns_diary_${todayKey()}`) || [],

  loadDiary: async (uid, dateKey) => {
    const key = dateKey || todayKey();
    if (!uid || !db) return cacheGet(`ns_diary_${key}`) || [];

    await flushPendingMeals(uid);
    const prevCache = cacheGet(`ns_diary_${key}`) || [];
    try {
      const ref = collection(db, "users", uid, "diary", key, "meals");
      const snap = await getDocs(query(ref, orderBy("timestamp", "asc")));
      const meals = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const pendingLocalIds = new Set(
        readPending(uid, "meals")
          .filter((i) => i.dateKey === key)
          .map((i) => i.localId),
      );
      const unsynced = prevCache.filter((m) => pendingLocalIds.has(m.id));
      const merged = [...meals];
      for (const m of unsynced) {
        if (!merged.some((x) => x.id === m.id)) merged.push(m);
      }
      merged.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
      cacheSet(`ns_diary_${key}`, merged);
      return merged;
    } catch (e) {
      console.warn("Firestore diary load failed:", e);
      return cacheGet(`ns_diary_${key}`) || [];
    }
  },

  addMeal: async (uid, meal) => {
    const key = todayKey();
    const time = new Date().toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const entry = { ...meal, time, timestamp: Date.now() };
    const docPayload = { ...entry };

    let pendingLocalId = null;
    if (uid && db) {
      try {
        const ref = collection(db, "users", uid, "diary", key, "meals");
        const docRef = await addDoc(ref, docPayload);
        entry.id = docRef.id;
      } catch (e) {
        console.warn("Firestore add failed, using local only:", e);
        pendingLocalId = Date.now().toString();
        enqueuePending(uid, "meals", {
          dateKey: key,
          localId: pendingLocalId,
          payload: docPayload,
        });
      }
    }

    if (!entry.id) entry.id = pendingLocalId || Date.now().toString();

    const current = cacheGet(`ns_diary_${key}`) || [];
    cacheSet(`ns_diary_${key}`, [...current, entry]);
    return entry;
  },

  removeMeal: async (uid, mealId) => {
    const key = todayKey();
    const isPendingLocal = uid
      ? readPending(uid, "meals").some((i) => i.localId === mealId)
      : false;
    const looksLocal = /^\d+$/.test(String(mealId));

    if (uid) {
      dropPendingWhere(uid, "meals", (i) => i.localId === mealId);
    }

    if (uid && db && !isPendingLocal && !looksLocal) {
      try {
        await deleteDoc(doc(db, "users", uid, "diary", key, "meals", mealId));
      } catch (e) {
        console.warn("Firestore delete failed:", e);
        enqueuePending(uid, "meals", {
          op: "delete",
          dateKey: key,
          id: mealId,
        });
      }
    }

    const current = (cacheGet(`ns_diary_${key}`) || []).filter(
      (m) => m.id !== mealId,
    );
    cacheSet(`ns_diary_${key}`, current);
    return current;
  },

  getEatenToday: () =>
    (cacheGet(`ns_diary_${todayKey()}`) || []).map((m) => m.name),

  // ── User session ─────────────────────────────────────────
  getUser: () => cacheGet("ns_user"),
  setUser: (u) => cacheSet("ns_user", u),
  clearUser: () => {
    localStorage.removeItem("ns_user");
    localStorage.removeItem("ns_profile");
    localStorage.removeItem("ns_session_token");
    Object.keys(localStorage)
      .filter(
        (key) =>
          key.startsWith("ns_diary_") ||
          key.startsWith("ns_events_") ||
          key.startsWith("ns_goals_") ||
          key.startsWith("ns_assessment_") ||
          key.startsWith("ns_setting_") ||
          key.startsWith("ns_pending_"),
      )
      .forEach((key) => localStorage.removeItem(key));
  },
};
