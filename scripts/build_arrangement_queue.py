#!/usr/bin/env python3
"""
Build the melody/bass arrangement queue from the playability audit.

Filters `reports/midi_playability.csv` down to `needs-arrangement` charts,
deduplicates byte-identical copies (keeping the preferred name), and writes
`reports/arrangement_queue.csv` with a suggested reduction action and target
limits for each song.

Usage:
  python3 scripts/build_arrangement_queue.py
"""

import csv
import hashlib
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
SOURCE_CSV = REPO_ROOT / "reports" / "midi_playability.csv"
PUBLIC_MIDI_DIR = REPO_ROOT / "public" / "kalimba_pd_clean"
QUEUE_MIDI_DIR = REPO_ROOT / "midi_queue"
OUT_CSV = REPO_ROOT / "reports" / "arrangement_queue.csv"
OUT_JSON = REPO_ROOT / "reports" / "arrangement_queue_summary.json"

TARGET_MAX_NPS = 4.5
TARGET_MAX_TRAVEL = 7
TARGET_MAX_POLY = 2  # melody + optional root bass


def locate(name: str):
    """Find a queue source file in midi_queue/ or public/ (before/after a split)."""
    for folder in (QUEUE_MIDI_DIR, PUBLIC_MIDI_DIR):
        candidate = folder / name
        if candidate.is_file():
            return candidate
    return None


def preferred_name(files: list[str]) -> str:
    def key(name: str):
        is_duplicate = 1 if re.search(r"_\d+\.(mid|MID)$", name) else 0
        return (is_duplicate, len(name), name)

    # Prefer a file that actually exists after cleanup.
    existing = [f for f in files if locate(f)]
    pool = existing or files
    return sorted(pool, key=key)[0]


def suggested_actions(row: dict) -> list[str]:
    actions = []
    try:
        max_poly = int(float(row.get("maxPoly") or 0))
        nps = float(row.get("p95Nps") or 0)
        travel = float(row.get("p95Travel") or 0)
        chromatic = float(row.get("chromaticPct") or 0)
        fold = float(row.get("foldPct") or 0)
        collisions = float(row.get("collisionPct") or 0)
    except ValueError:
        return ["manual review"]

    if max_poly >= 3:
        actions.append(f"reduce {max_poly}-note chords to melody + root bass")
    if nps > TARGET_MAX_NPS:
        actions.append(f"thin density {nps:.1f} -> <= {TARGET_MAX_NPS} nps")
    if travel > TARGET_MAX_TRAVEL:
        actions.append(f"re-voice travel {travel:.1f} -> <= {TARGET_MAX_TRAVEL} tines")
    if fold > 10:
        actions.append(f"fix octave range ({fold:.0f}% folded)")
    if chromatic > 5:
        actions.append(f"choose key / transpose ({chromatic:.0f}% chromatic)")
    if collisions > 5:
        actions.append(f"resolve same-tine collisions ({collisions:.0f}%)")
    if not actions:
        actions.append("manual review")
    return actions


def main() -> None:
    if not SOURCE_CSV.is_file():
        raise SystemExit(f"Missing {SOURCE_CSV}; run npm run analyze:midi first.")

    rows = [
        row for row in csv.DictReader(SOURCE_CSV.open(encoding="utf-8"))
        if row.get("tier") in {"Easy", "Medium", "Hard"}
        and row.get("playability") == "needs-arrangement"
    ]

    groups: dict[str, list[dict]] = defaultdict(list)
    for row in rows:
        groups[row["hash"]].append(row)

    queue = []
    skipped_missing = 0
    for hash_value, group in groups.items():
        file_name = preferred_name([r["file"] for r in group])
        full_path = locate(file_name)
        if not full_path or not full_path.is_file():
            skipped_missing += 1
            continue
        row = next((r for r in group if r["file"] == file_name), group[0])
        queue.append({
            "file": file_name,
            "path": str(full_path.relative_to(REPO_ROOT)),
            "sha1": hashlib.sha1(full_path.read_bytes()).hexdigest() if full_path.is_file() else hash_value,
            "copies": sum(1 for r in group if locate(r["file"])),
            "tier": row["tier"],
            "score": row["score"],
            "maxPoly": row["maxPoly"],
            "p95Nps": row["p95Nps"],
            "p95Travel": row["p95Travel"],
            "chromaticPct": row["chromaticPct"],
            "foldPct": row["foldPct"],
            "collisionPct": row["collisionPct"],
            "durationSec": row["durationSec"],
            "totalNotes": row["totalNotes"],
            "reason": row.get("tierReason", ""),
            # duplicate notes, percussion and RIFF wrappers were removed by the
            # dataset cleaner, so they are no longer queue concerns.
            "flags": "|".join(
                flag for flag in row.get("flags", "").split("|")
                if flag and flag not in {"duplicate-notes", "percussion", "riff-wrapper"}
            ),
            "suggestedAction": "; ".join(suggested_actions(row)),
            "targetMaxNps": TARGET_MAX_NPS,
            "targetMaxTravel": TARGET_MAX_TRAVEL,
            "targetMaxPoly": TARGET_MAX_POLY,
        })

    # Quick wins first: lower score = fewer simultaneous/dense problems.
    queue.sort(key=lambda r: (float(r["score"] or 0), r["file"].lower()))
    for index, row in enumerate(queue, start=1):
        row["queueRank"] = index

    columns = [
        "queueRank", "file", "path", "tier", "score", "maxPoly", "p95Nps",
        "p95Travel", "chromaticPct", "foldPct", "collisionPct", "durationSec",
        "totalNotes", "suggestedAction", "targetMaxNps", "targetMaxTravel",
        "targetMaxPoly", "reason", "flags", "copies", "sha1",
    ]
    OUT_CSV.parent.mkdir(parents=True, exist_ok=True)
    with OUT_CSV.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=columns)
        writer.writeheader()
        writer.writerows(queue)

    action_counts: Counter[str] = Counter()
    for row in queue:
        for action in row["suggestedAction"].split("; "):
            if action.startswith("reduce") and "chords" in action:
                action_counts["reduce chords to melody + root bass"] += 1
            elif action.startswith("thin density"):
                action_counts["thin density to <= 4.5 nps"] += 1
            elif action.startswith("re-voice travel"):
                action_counts["re-voice travel to <= 7 tines"] += 1
            elif action.startswith("fix octave"):
                action_counts["fix octave range"] += 1
            elif action.startswith("choose key"):
                action_counts["choose key / transpose"] += 1
            elif action.startswith("resolve same-tine"):
                action_counts["resolve same-tine collisions"] += 1
            else:
                action_counts["manual review"] += 1

    summary = {
        "source": str(SOURCE_CSV.relative_to(REPO_ROOT)),
        "queue": str(OUT_CSV.relative_to(REPO_ROOT)),
        "files": len(rows),
        "uniqueSongs": len(queue),
        "skippedMissing": skipped_missing,
        "targets": {
            "maxNps": TARGET_MAX_NPS,
            "maxTravelTines": TARGET_MAX_TRAVEL,
            "maxPolyphony": TARGET_MAX_POLY,
        },
        "actionCounts": dict(action_counts.most_common()),
        "next": [
            "Extract melody (highest sustained voice) per file",
            "Optionally add root bass on chord changes (1 note per onset max)",
            "Re-audit the arranged MIDIs with npm run analyze:midi",
            "Promote results from the queue into beta/launch",
        ],
        "first20": queue[:20],
    }
    OUT_JSON.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps({
        "uniqueSongs": summary["uniqueSongs"],
        "actionCounts": summary["actionCounts"],
        "csv": str(OUT_CSV.relative_to(REPO_ROOT)),
        "summary": str(OUT_JSON.relative_to(REPO_ROOT)),
    }, indent=2))


if __name__ == "__main__":
    main()
