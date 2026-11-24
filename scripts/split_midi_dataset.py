#!/usr/bin/env python3
"""
Move the arrangement queue out of the deployed web root.

`public/kalimba_pd_clean` should only contain launch/beta charts. Queue files go
to `midi_queue/`, which is uploaded to R2 and streamed by the Worker at
`/api/midi-queue/*`. (Broken files are skipped if the historical list is stale.)

Dry-run by default; pass --apply to move.

Usage:
  python3 scripts/split_midi_dataset.py
  python3 scripts/split_midi_dataset.py --apply
"""

import argparse
import csv
import json
import shutil
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = REPO_ROOT / "public" / "kalimba_pd_clean"
QUEUE_DIR = REPO_ROOT / "midi_queue"
REPORT_DIR = REPO_ROOT / "reports"


def load_names(path: Path) -> list[str]:
    if not path.is_file():
        return []
    with path.open(newline="", encoding="utf-8") as fh:
        return [row["file"] for row in csv.DictReader(fh) if row.get("file")]


def move_set(names: list[str], destination: Path, apply: bool) -> dict:
    destination.mkdir(exist_ok=True)
    moved = already = missing = 0
    for name in names:
        source = PUBLIC_DIR / name
        target = destination / name
        if source.is_file():
            if apply:
                shutil.move(str(source), str(target))
            moved += 1
        elif target.is_file():
            already += 1
        else:
            missing += 1
    return {"requested": len(names), "moved": moved, "alreadyThere": already, "missing": missing}


def count_midis(folder: Path) -> int:
    if not folder.is_dir():
        return 0
    return sum(1 for f in folder.iterdir() if f.is_file() and f.suffix.lower() in {".mid", ".midi"})


def main() -> None:
    parser = argparse.ArgumentParser(description="Move queue MIDIs out of public/.")
    parser.add_argument("--apply", action="store_true", help="Actually move files (dry-run by default)")
    args = parser.parse_args()

    result = move_set(load_names(REPORT_DIR / "arrangement_queue.csv"), QUEUE_DIR, args.apply)
    summary = {
        "dryRun": not args.apply,
        "queue": result,
        "publicRemaining": count_midis(PUBLIC_DIR),
        "queueTotal": count_midis(QUEUE_DIR),
    }
    (REPORT_DIR / "split_summary.json").write_text(json.dumps(summary, indent=2))
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
