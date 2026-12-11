// ─── pendingSync.js ──────────────────────────────────────────
// Local outbox for Firestore writes that failed (offline, permission,
// transient network). Records stay in localStorage until they sync.

import { db } from "../firebase";
import { doc, setDoc } from "firebase/firestore";

const KINDS = ["profile", "settings", "assessments", "goals", "events", "meals"];

function key(uid, kind) {
  return `ns_pending_${kind}_${uid}`;
}

export function readPending(uid, kind) {
  if (!uid) return [];
  try {
    return JSON.parse(localStorage.getItem(key(uid, kind))) || [];
  } catch {
    return [];
  }
}

function writePending(uid, kind, items) {
  try {
    if (items.length) {
      localStorage.setItem(key(uid, kind), JSON.stringify(items));
    } else {
      localStorage.removeItem(key(uid, kind));
    }
  } catch {}
}

export function enqueuePending(uid, kind, item) {
  if (!uid || !db) return null;
  const items = readPending(uid, kind);
  const pendingId = `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  items.push({ ...item, pendingId });
  writePending(uid, kind, items);
  return pendingId;
}

export function removePending(uid, kind, pendingId) {
  writePending(
    uid,
    kind,
    readPending(uid, kind).filter((i) => i.pendingId !== pendingId),
  );
}

export function updatePending(uid, kind, pendingId, patch) {
  const items = readPending(uid, kind);
  const item = items.find((i) => i.pendingId === pendingId);
  if (item) {
    Object.assign(item, patch);
    writePending(uid, kind, items);
  }
}

export function dropPendingWhere(uid, kind, predicate) {
  writePending(
    uid,
    kind,
    readPending(uid, kind).filter((i) => !predicate(i)),
  );
}

export function hasPending(uid, kind) {
  return readPending(uid, kind).length > 0;
}

export function pendingCount(uid, kind) {
  return readPending(uid, kind).length;
}

export function totalPending(uid) {
  if (!uid) return 0;
  return KINDS.reduce((n, k) => n + pendingCount(uid, k), 0);
}

export function clearPendingForUser(uid) {
  if (!uid) return;
  KINDS.forEach((k) => localStorage.removeItem(key(uid, k)));
}

/**
 * Flush simple document writes (profile/settings/assessments).
 * Items look like: { path: ["data", "profile"], payload: {...}, merge?: bool }
 */
export async function flushSimplePending(uid, kind) {
  if (!uid || !db) return 0;
  const items = readPending(uid, kind);
  if (!items.length) return 0;

  let flushed = 0;
  for (const item of items) {
    try {
      const ref = doc(db, "users", uid, ...(item.path || []));
      if (item.merge) await setDoc(ref, item.payload, { merge: true });
      else await setDoc(ref, item.payload);
      removePending(uid, kind, item.pendingId);
      flushed += 1;
    } catch (e) {
      // Stop on first failure — likely still offline.
      break;
    }
  }
  return flushed;
}
