#!/usr/bin/env python3
"""
export_firestore.py — Export circadian tracking events from Firestore
to raw CSV/JSONL for the dataset pipeline.

Requires:
  pip install firebase-admin pandas
  GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json

Usage:
  python pipeline/export_firestore.py --output dataset/raw/events.csv

Produces one row per event document under users/{uid}/events.
The uid is hashed (SHA-256, truncated) to a pseudonymous participant id —
never export raw uids or emails into research datasets.
"""
import argparse
import hashlib
import json
import os
import sys
from datetime import datetime, timezone

try:
    import firebase_admin
    from firebase_admin import credentials, firestore
except ImportError:
    sys.exit("firebase-admin not installed. Run: pip install firebase-admin")


def participant_id(uid: str) -> str:
    return "p_" + hashlib.sha256(uid.encode()).hexdigest()[:16]


def ms_to_iso(ms):
    if ms is None:
        return ""
    try:
        return datetime.fromtimestamp(float(ms) / 1000, tz=timezone.utc).isoformat()
    except Exception:
        return ""


def export_events(db, out_csv):
    import csv

    fields = [
        "participant_id", "event_id", "type", "timestamp", "timestamp_iso",
        "end_time", "end_time_iso", "date_key", "timezone", "source",
        "confirmed", "details_json", "created_at", "updated_at",
    ]
    count = 0
    users = db.collection("users").stream()
    with open(out_csv, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        for user in users:
            uid = user.id
            pid = participant_id(uid)
            events = user.reference.collection("events").stream()
            for ev in events:
                d = ev.to_dict() or {}
                ts = d.get("timestamp")
                et = d.get("endTime")
                w.writerow({
                    "participant_id": pid,
                    "event_id": ev.id,
                    "type": d.get("type", ""),
                    "timestamp": ts if ts is not None else "",
                    "timestamp_iso": ms_to_iso(ts),
                    "end_time": et if et is not None else "",
                    "end_time_iso": ms_to_iso(et),
                    "date_key": d.get("dateKey", ""),
                    "timezone": d.get("timezone", ""),
                    "source": d.get("source", ""),
                    "confirmed": d.get("confirmed", True),
                    "details_json": json.dumps(d.get("details", {}), ensure_ascii=False),
                    "created_at": ms_to_iso(d.get("createdAt")),
                    "updated_at": ms_to_iso(d.get("updatedAt")),
                })
                count += 1
    print(f"Exported {count} events -> {out_csv}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--output", default="dataset/raw/events.csv")
    ap.add_argument("--project", default=os.environ.get("GOOGLE_CLOUD_PROJECT", ""))
    args = ap.parse_args()

    os.makedirs(os.path.dirname(args.output) or ".", exist_ok=True)
    if not firebase_admin._apps:
        cred = credentials.ApplicationDefault()
        firebase_admin.initialize_app(cred, {"projectId": args.project} if args.project else None)
    db = firestore.client()
    export_events(db, args.output)


if __name__ == "__main__":
    main()
