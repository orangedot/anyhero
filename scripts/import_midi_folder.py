#!/usr/bin/env python3
"""
Scan a MIDI folder inside public/ (e.g. public/kalimba_pd_clean), inspect each
MIDI's polyphony (max simultaneous notes) to classify difficulty (Easy / Medium / Hard),
and register them into src/utils/importedCatalog.js.

Usage:
  python3 scripts/import_midi_folder.py public/kalimba_pd_clean
  python3 scripts/import_midi_folder.py public/kalimba_pd_clean --tag Classical
"""

import argparse
import json
import re
import struct
from collections import defaultdict
from pathlib import Path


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

    _, _, ntrks, division = struct.unpack(">IHHH", data[:14])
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


def main():
    parser = argparse.ArgumentParser(description="Import a public/ MIDI folder into Kalimba Hero.")
    parser.add_argument("folder", help="Path to folder inside public/, e.g. public/kalimba_pd_clean")
    parser.add_argument("--tag", default="Public Domain", help="Default tag to attach to imported songs")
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

    seen_ids: set[str] = set()
    entries = []
    counts_by_diff = {"Easy": 0, "Medium": 0, "Hard": 0}

    for f in midi_files:
        diff, max_poly, unique_midis = analyze_midi_difficulty(f)
        counts_by_diff[diff] += 1
        url = "/" + (rel_from_public / f.name).as_posix()
        poly_label = "1-note" if max_poly <= 1 else "2-note" if max_poly == 2 else f"{max_poly}-note chords"
        entries.append({
            "id": make_id(url, seen_ids),
            "label": clean_title(f.name),
            "hint": f"{args.tag} · {diff}",
            "difficulty": diff,
            "maxPolyphony": max_poly,
            "midis": unique_midis,
            "url": url,
            "tags": [args.tag, diff, poly_label],
        })

    out_file = repo_root / "src" / "utils" / "importedCatalog.js"
    out_file.write_text(
        "// Auto-generated by scripts/import_midi_folder.py\n"
        f"// Source: {args.folder} ({len(entries)} files: "
        f"{counts_by_diff['Easy']} Easy, {counts_by_diff['Medium']} Medium, {counts_by_diff['Hard']} Hard)\n"
        f"export const IMPORTED_SONGS = {json.dumps(entries, indent=2, ensure_ascii=False)};\n",
        encoding="utf-8",
    )
    print(
        f"Imported {len(entries)} MIDI files into {out_file} "
        f"(Easy: {counts_by_diff['Easy']}, Medium: {counts_by_diff['Medium']}, Hard: {counts_by_diff['Hard']})"
    )


if __name__ == "__main__":
    main()
