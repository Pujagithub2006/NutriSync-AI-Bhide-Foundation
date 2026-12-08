#!/usr/bin/env python3
"""
ingest.py — Ingest raw CSV/JSON event exports into the canonical
circadian-events schema with validation, dedup and provenance.

Canonical schema (one row per tracked event):
  participant_id, event_id, type, timestamp_ms, end_time_ms,
  date_key, timezone, source, collection_method, confirmed,
  details_json, created_at, updated_at, ingest_batch, raw_file

Usage:
  python pipeline/ingest.py dataset/raw/events.csv --out dataset/processed/events.parquet
  python pipeline/ingest.py events.json --out processed/events.csv
"""
import argparse
import csv
import json
import sys
from datetime import datetime, timezone

VALID_TYPES = {
    "sleep", "meal", "water", "exercise", "steps", "medication",
    "supplement", "light", "screen", "mood", "energy", "vitals", "note",
}
VALID_SOURCES = {"manual", "voice", "photo", "device", "ai", "import"}


def to_ms(value):
    """Accept epoch ms (int/float) or ISO-8601 string -> epoch ms or None."""
    if value in (None, ""):
        return None
    if isinstance(value, (int, float)):
        return int(value)
    if isinstance(value, str):
        try:
            return int(float(value))
        except ValueError:
            pass
        try:
            dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            return int(dt.timestamp() * 1000)
        except ValueError:
            return None
    return None


def read_rows(path):
    if path.endswith(".json") or path.endswith(".jsonl"):
        with open(path, encoding="utf-8") as f:
            if path.endswith(".jsonl"):
                for line in f:
                    line = line.strip()
                    if line:
                        yield json.loads(line)
            else:
                data = json.load(f)
                if isinstance(data, list):
                    yield from data
                elif isinstance(data, dict):
                    yield from data.get("events", [data])
    else:
        with open(path, newline="", encoding="utf-8-sig") as f:
            yield from csv.DictReader(f)


def normalize(row, batch_id, raw_file):
    """Normalize one raw row -> canonical dict, or None if invalid."""
    ts = to_ms(row.get("timestamp", row.get("timestamp_ms")))
    if ts is None:
        return None
    et = to_ms(row.get("end_time", row.get("endTime", row.get("end_time_ms"))))
    etype = (row.get("type") or "").strip().lower()
    if etype not in VALID_TYPES:
        return None
    source = (row.get("source") or "import").strip().lower()
    if source not in VALID_SOURCES:
        source = "import"

    details = row.get("details")
    if details is None:
        details = row.get("details_json", "{}")
    if isinstance(details, str):
        try:
            details = json.loads(details)
        except Exception:
            details = {}

    # Derive date_key in the event's local timezone if possible.
    date_key = row.get("date_key") or row.get("dateKey") or ""
    if not date_key:
        try:
            tz = row.get("timezone") or "UTC"
            date_key = datetime.fromtimestamp(ts / 1000, tz=timezone.utc).strftime("%Y-%m-%d")
        except Exception:
            date_key = ""

    return {
        "participant_id": row.get("participant_id") or row.get("participantId") or "unknown",
        "event_id": row.get("event_id") or row.get("eventId") or row.get("id") or "",
        "type": etype,
        "timestamp_ms": ts,
        "end_time_ms": et if et and et > ts else None,
        "date_key": date_key,
        "timezone": row.get("timezone") or "",
        "source": source,
        "collection_method": row.get("collection_method") or source,
        "confirmed": str(row.get("confirmed", "true")).lower() not in ("false", "0", "no"),
        "details_json": json.dumps(details, ensure_ascii=False),
        "created_at": to_ms(row.get("created_at")) or to_ms(row.get("createdAt")),
        "updated_at": to_ms(row.get("updated_at")) or to_ms(row.get("updatedAt")),
        "ingest_batch": batch_id,
        "raw_file": raw_file,
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input", help="CSV or JSON file to ingest")
    ap.add_argument("--out", required=True, help="Output CSV path")
    ap.add_argument("--batch", default=None, help="Batch id (default: filename)")
    args = ap.parse_args()

    import os
    batch = args.batch or os.path.splitext(os.path.basename(args.input))[0]
    os.makedirs(os.path.dirname(args.out) or ".", exist_ok=True)

    seen = set()
    total = kept = dupes = invalid = 0
    fields = [
        "participant_id", "event_id", "type", "timestamp_ms", "end_time_ms",
        "date_key", "timezone", "source", "collection_method", "confirmed",
        "details_json", "created_at", "updated_at", "ingest_batch", "raw_file",
    ]
    with open(args.out, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        for row in read_rows(args.input):
            total += 1
            rec = normalize(row, batch, args.input)
            if rec is None:
                invalid += 1
                continue
            key = (rec["participant_id"], rec["event_id"] or rec["timestamp_ms"], rec["type"])
            if key in seen:
                dupes += 1
                continue
            seen.add(key)
            w.writerow(rec)
            kept += 1

    print(f"Ingested {args.input}: total={total} kept={kept} duplicates={dupes} invalid={invalid} -> {args.out}")


if __name__ == "__main__":
    main()
