#!/usr/bin/env python3
"""
Import a MIDI folder inside public/ (e.g. public/kalimba_pd_clean) into
src/utils/importedCatalog.js.

Difficulty and playability come from scripts/analyze_midi_playability.mjs
(reports/midi_playability.csv) when available. That model accounts for
simultaneity, note density, tine travel, hand conflicts, range folding and
endurance instead of polyphony alone. The importer falls back to its
lightweight polyphony scan if no report exists.

Usage:
  node scripts/analyze_midi_playability.mjs --out reports
  python3 scripts/import_midi_folder.py public/kalimba_pd_clean
  python3 scripts/import_midi_folder.py public/kalimba_pd_clean --tag Classical
  python3 scripts/import_midi_folder.py public/kalimba_pd_clean --dedupe
"""

import argparse
import csv
import hashlib
import json
import re
import struct
from collections import defaultdict
from pathlib import Path
from urllib.parse import quote


def clean_title(filename: str) -> str:
    stem = Path(filename).stem
    stem = re.sub(r"[_]+", " ", stem)
    stem = re.sub(r"\s+", " ", stem).strip()
    return stem


def make_id(rel_url: str, seen: set[str]) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", rel_url.lower()).strip("-")
    candidate = base[:48] or "midi"
    idx = 2
    while candidate in seen:
        candidate = f"{base[:44]}-{idx}"
        idx += 1
    seen.add(candidate)
    return candidate


def _read_vlq(data: bytes, pos: int) -> tuple[int, int]:
    val = 0
    while pos < len(data):
        b = data[pos]
        pos += 1
        val = (val << 7) | (b & 0x7F)
        if not (b & 0x80):
            break
    return val, pos


def analyze_midi_difficulty(path: Path) -> tuple[str, int, list[int]]:
    """
    Lightweight SMF parser: returns (difficulty, max_simultaneous_notes, sorted_unique_midis).
    - Easy:   max 1 simultaneous note (single-line melody, beginner friendly)
    - Medium: max 2 simultaneous notes (double-tine harmony)
    - Hard:   3+ simultaneous notes (chords)
    """
    try:
        data = path.read_bytes()
    except OSError:
        return "Medium", 2, []

    if len(data) < 14 or data[:4] != b"MThd":
        return "Medium", 2, []

    _, ntrks, division = struct.unpack(">HHH", data[8:14])
    tpq = division if (division & 0x8000) == 0 and division > 0 else 480
    # Group note-ons that fall within ~1/16th beat (or 25ms-ish) as simultaneous
    chord_bucket = max(1, tpq // 8)

    pos = 14
    onsets_by_bucket: dict[int, set[int]] = defaultdict(set)
    unique_midis: set[int] = set()

    for _ in range(ntrks):
        if pos + 8 > len(data) or data[pos : pos + 4] != b"MTrk":
            break
        trk_len = struct.unpack(">I", data[pos + 4 : pos + 8])[0]
        trk_end = min(len(data), pos + 8 + trk_len)
        pos += 8

        tick = 0
        running_status = 0
        while pos < trk_end:
            delta, pos = _read_vlq(data, pos)
            tick += delta
            if pos >= trk_end:
                break

            status = data[pos]
            if status & 0x80:
                pos += 1
                if status < 0xF0:
                    running_status = status
            else:
                status = running_status

            if status == 0xFF:
                if pos >= trk_end:
                    break
                pos += 1  # meta type
                mlen, pos = _read_vlq(data, pos)
                pos += mlen
            elif status in (0xF0, 0xF7):
                slen, pos = _read_vlq(data, pos)
                pos += slen
            elif 0x80 <= status <= 0xEF:
                ev_type = status & 0xF0
                ch = status & 0x0F
                d1 = data[pos] if pos < trk_end else 0
                pos += 1
                if ev_type not in (0xC0, 0xD0):
                    d2 = data[pos] if pos < trk_end else 0
                    pos += 1
                    # Note On with velocity > 0, ignoring GM drum channel 9
                    if ev_type == 0x90 and d2 > 0 and ch != 9:
                        onsets_by_bucket[tick // chord_bucket].add(d1)
                        unique_midis.add(d1)
            else:
                break

    sorted_midis = sorted(unique_midis)
    if not onsets_by_bucket:
        return "Easy", 1, sorted_midis

    # Use 98th percentile bucket size to avoid one stray grace-note artifact
    counts = sorted(len(notes) for notes in onsets_by_bucket.values())
    peak = counts[min(len(counts) - 1, int(len(counts) * 0.98))]
    if peak <= 1:
        return "Easy", 1, sorted_midis
    if peak == 2:
        return "Medium", 2, sorted_midis
    return "Hard", peak, sorted_midis


def load_metrics(path: Path) -> dict[str, dict]:
    """Read reports/midi_playability.csv produced by the JS analyzer."""
    if not path.is_file():
        return {}
    with path.open(newline="", encoding="utf-8") as fh:
        return {row["file"]: row for row in csv.DictReader(fh)}


def safe_polyphony_scan(path: Path) -> tuple[str, int, list[int]]:
    """Fallback for when the playability report is missing or stale."""
    try:
        return analyze_midi_difficulty(path)
    except Exception:
        return "Medium", 1, []


def main():
    parser = argparse.ArgumentParser(description="Import a public/ MIDI folder into Kalimba Hero.")
    parser.add_argument("folder", help="Path to folder inside public/, e.g. public/kalimba_pd_clean")
    parser.add_argument("--tag", default="Public Domain", help="Default tag to attach to imported songs")
    parser.add_argument(
        "--metrics",
        default="reports/midi_playability.csv",
        help="Playability report from scripts/analyze_midi_playability.mjs (set '' to disable)",
    )
    parser.add_argument("--dedupe", action="store_true", help="Skip byte-identical MIDI files")
    parser.add_argument("--skip-broken", action="store_true", help="Skip files that fail MIDI parsing")
    parser.add_argument(
        "--exclude-queue",
        action="store_true",
        help="Do not include needs-arrangement charts in the shipped catalog",
    )
    parser.add_argument(
        "--queue-route",
        default="/api/midi-queue",
        help="Worker route that streams queue MIDIs from R2",
    )
    parser.add_argument(
        "--queue-dir",
        default="midi_queue",
        help="Local queue source directory (uploaded to R2; set '' to disable)",
    )
    parser.add_argument(
        "--out",
        default="src/utils/importedCatalog.js",
        help="Output catalog path, relative to the repository root",
    )
    args = parser.parse_args()

    repo_root = Path(__file__).resolve().parent.parent
    public_dir = repo_root / "public"
    target_dir = (repo_root / args.folder).resolve()

    if not target_dir.is_dir():
        raise SystemExit(f"Folder not found: {target_dir}")

    try:
        rel_from_public = target_dir.relative_to(public_dir.resolve())
    except ValueError:
        raise SystemExit(f"Folder must be inside {public_dir} so Vite can serve it.")

    midi_files = sorted(
        [p for p in target_dir.iterdir() if p.is_file() and p.suffix.lower() == ".mid"],
        key=lambda p: p.name.lower(),
    )
    queue_dir = (repo_root / args.queue_dir).resolve() if args.queue_dir else None
    queue_files = sorted(
        [p for p in queue_dir.iterdir() if p.is_file() and p.suffix.lower() == ".mid"],
        key=lambda p: p.name.lower(),
    ) if queue_dir and queue_dir.is_dir() else []
    sources = [(p, False) for p in midi_files] + [(p, True) for p in queue_files]

    metrics = load_metrics(repo_root / args.metrics) if args.metrics else {}
    if metrics:
        print(f"Using playability metrics: {args.metrics} ({len(metrics)} rows)")
    else:
        print("No playability report found; falling back to the polyphony heuristic.")

    seen_ids: set[str] = set()
    seen_hashes: set[str] = set()
    entries = []
    counts_by_diff = {"Easy": 0, "Medium": 0, "Hard": 0}
    counts_by_playability: dict[str, int] = defaultdict(int)
    counts_by_channel: dict[str, int] = defaultdict(int)
    skipped_duplicates = 0
    skipped_broken = 0
    skipped_queue = 0

    for f, is_queue in sources:
        if args.dedupe:
            digest = hashlib.sha1(f.read_bytes()).hexdigest()
            if digest in seen_hashes:
                skipped_duplicates += 1
                continue
            seen_hashes.add(digest)

        fallback_diff, fallback_poly, unique_midis = safe_polyphony_scan(f)
        row = metrics.get(f.name)

        if row and row.get("tier") == "Error":
            if args.skip_broken:
                skipped_broken += 1
                continue
            diff = "Hard"
            max_poly = 0
            score = 0.0
            playability = "broken"
            reason = "unparseable MIDI"
        elif row and row.get("tier") in {"Easy", "Medium", "Hard"}:
            diff = row["tier"]
            max_poly = int(float(row.get("maxPoly") or fallback_poly))
            score = float(row.get("score") or 0)
            playability = row.get("playability") or "unknown"
            reason = row.get("tierReason") or ""
        else:
            diff = fallback_diff
            max_poly = fallback_poly
            score = 0.0
            playability = "unknown"
            reason = "polyphony fallback"

        channel = {
            "playable": "launch",
            "approximate": "beta",
            "needs-arrangement": "queue",
        }.get(playability, "queue")

        if channel == "queue" and args.exclude_queue:
            skipped_queue += 1
            continue

        counts_by_diff[diff] += 1
        counts_by_playability[playability] += 1
        counts_by_channel[channel] += 1

        local_url = "/" + (rel_from_public / f.name).as_posix()
        url = (
            f"{args.queue_route.rstrip('/')}/{quote(f.name, safe='')}"
            if is_queue and args.queue_route
            else local_url
        )
        poly_label = (
            "1-note" if max_poly <= 1
            else "2-note" if max_poly == 2
            else f"{max_poly}-note chords"
        )

        if channel == "beta":
            hint = f"{args.tag} · Beta · {diff}"
            tags = [args.tag, "Beta", diff, poly_label]
        elif channel == "queue":
            hint = f"{args.tag} · Queue · {diff}"
            tags = [args.tag, "Queue", diff, poly_label]
        else:
            hint = f"{args.tag} · {diff}"
            tags = [args.tag, diff, poly_label]

        entries.append({
            "id": make_id(url, seen_ids),
            "label": clean_title(f.name),
            "hint": hint,
            "difficulty": diff,
            "difficultyScore": round(score, 1),
            "maxPolyphony": max_poly,
            "playability": playability,
            "releaseChannel": channel,
            "difficultyReason": reason,
            "midis": unique_midis,
            "url": url,
            "tags": tags,
        })

    out_file = repo_root / args.out
    out_file.parent.mkdir(parents=True, exist_ok=True)
    play_bits = ", ".join(
        f"{count} {name}" for name, count in sorted(counts_by_playability.items())
    )
    channel_bits = ", ".join(
        f"{count} {name}" for name, count in sorted(counts_by_channel.items())
    )
    payload = json.dumps(entries, indent=2, ensure_ascii=False)
    # Keep per-song midis arrays on one line; otherwise the catalog grows by
    # ~200k lines that are pure formatting.
    payload = re.sub(
        r"\[\s*\n\s*([0-9][0-9,\s]*?)\s*\n\s*\]",
        lambda m: "[" + re.sub(r"\s+", " ", m.group(1)).strip() + "]",
        payload,
    )
    out_file.write_text(
        "// Auto-generated by scripts/import_midi_folder.py\n"
        f"// Source: {args.folder}"
        + (f" + {args.queue_dir}" if args.queue_dir else "")
        + f" ({len(entries)} files: "
        f"{counts_by_diff['Easy']} Easy, {counts_by_diff['Medium']} Medium, {counts_by_diff['Hard']} Hard; "
        f"{play_bits}; {channel_bits})\n"
        f"export const IMPORTED_SONGS = {payload};\n",
        encoding="utf-8",
    )
    print(
        f"Imported {len(entries)} MIDI files into {out_file} "
        f"(Easy: {counts_by_diff['Easy']}, Medium: {counts_by_diff['Medium']}, Hard: {counts_by_diff['Hard']}; "
        f"{play_bits}; {channel_bits})"
        + (f"; skipped {skipped_duplicates} duplicates" if skipped_duplicates else "")
        + (f"; skipped {skipped_broken} broken files" if skipped_broken else "")
        + (f"; skipped {skipped_queue} queue files" if skipped_queue else "")
    )


if __name__ == "__main__":
    main()
