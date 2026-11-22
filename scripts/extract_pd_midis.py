#!/usr/bin/env python3
"""
Filter a MIDI directory for Public Domain compositions (EU & US safe:
composers who died <= 1930 + traditional folk/carols/hymns), inspect raw
MIDI copyright/text meta-events, and copy matches into:
  - ./kalimba_pd_clean/   (PD composition, no copyright metadata detected)
  - ./kalimba_pd_review/  (PD composition, but contains sequencer/copyright text)
Also writes ./pd_audit_report.csv for verification.
"""

import argparse
import csv
import os
import re
import shutil
from pathlib import Path

CLEAN_DIR = Path("kalimba_pd_clean")
REVIEW_DIR = Path("kalimba_pd_review")
REPORT_CSV = Path("pd_audit_report.csv")

# 1. Hard exclusions: modern remixes, pop false positives, and still-copyrighted classical composers
EXCLUDE_RE = re.compile(
    r"("
    r"remix|rmx|bootleg|megamix|karaoteca|club.?mix|original.?mix|"
    r"\bdj[ _-]|trance|hardstyle|techno|dubstyle|euro|"
    r"roll.?over.?beethoven|cj.?mozart|public.?domain|rollerball|"
    r"hooked.?on.?classics|nescafe|advert_|rock.?you|metal|"
    r"brouwer|villa.?lobos|rodrigo|moreno.?torroba|castelnuovo|tedesco|"
    r"piazzol+a|pujol|duarte|segovia|reis_|barber|ginastera|"
    r"sainz.?de.?la.?maza|lauro_|machado_|garoto|ponce_|barrios|sagreras|llobet|"
    r"pernambuco|nazareth|ravel|gershwin|copland|stravinsky|prokofiev|shostakovich|"
    r"holst|elgar|bartok|schoenberg|rachmanin|puccini|faure|sibelius"
    r")",
    re.IGNORECASE,
)

# 2. Confirmed Public Domain composers (died <= 1930, safe in both EU and US)
PD_COMPOSERS_RE = re.compile(
    r"(?:^|[^a-z])("
    r"bach|bwv\d+|mozart|kv\d+|k\d{3}(?:[ _-]|$)|beethoven|beet\d+|lvb\d+|"
    r"chopin|chpn|chop\d+|vivaldi|rv\d{3}|handel|hwv\d+|haydn|"
    r"schubert|schub_|schumann|schum|brahms|tchaikovsk|mendel(?:ssohn)?|"
    r"liszt|liz_|debussy|satie|grieg|paganini|scarlatti|albeniz|alb_|"
    r"granados|gra_esp|purcell|pachelbel|pachebel|pachbel|bizet|rossini|"
    r"gounod|mussorgsk|muss_|clementi|kuhlau|burgmuller|burg_|byrd\d+|byrde|"
    r"alkan|reinecke|mahler|dukas|wagner|verdi|strauss|sousa|offenbach|"
    r"holborne|dowland|sanz_|visee|murcia|mudarra|weiss_|losy_|logy_|"
    r"tarrega|terrega|sor_|fsor|giuliani|carulli|aguado|carcassi|diabelli|"
    r"coste_|mertz_|legnani|ferranti|molino|molinaro|broca_|arcas_|"
    r"scott.?joplin|joplin|james.?scott|albinoni|corelli|telemann|couperin|"
    r"rameau|boccherini|czerny|hummel|dvorak|smetana|borodin|rimsky|"
    r"saint.?saens|el.?grillo|atalanta.?fugiens|seikilos"
    r")(?:[^a-z]|$)",
    re.IGNORECASE,
)

# 3. Well-known PD classical titles, ragtime, hymns & traditional folk/carols
PD_TITLES_RE = re.compile(
    r"("
    r"fur.?elise|furelis|moonlight.?sonata|waldstein|pathetique|appass_|"
    r"eine.?kleine|rondo.?alla.?turca|turkish.?march|canon.?in.?d|canond|canonind|"
    r"jesu.?joy|jesujoy|wtc[i12]|well.?tempered|goldberg|nutcracker|"
    r"swan.?lake|lake.?of.?the.?swans|waltz.?of.?the.?flowers|1812.?overture|"
    r"clair.?de.?lune|clairde|gymnop|gnossien|ogive.?no|"
    r"hungarian.?dance|hungdanc|blue.?danube|bludanub|william.?tell|willtell|wiltell|"
    r"hall.?of.?the.?mountain|hallofmk|mtking|morning.?mood|solvejg|peer.?gynt|"
    r"ave.?maria|avemaria|ode.?to.?joy|odetojoy|an.?die.?freude|bridal.?chorus|"
    r"maple.?leaf.?rag|mapleaf|the.?entertainer|entertnr|easy.?winners|easywinners|"
    r"peacherine|agitation.?rag|buffalo.?rag|frogs.?legs.?rag|reflection.?rag|"
    r"american.?beauty.?rag|bethena|"
    r"greensleeves|greenslev|grenslvs|greenleves|amazing.?grace|amazgrce|"
    r"auld.?lang.?syne|silent.?night|silenite|silentni|jingle.?bells|jngl?bell|"
    r"o.?christmas.?tree|ochristmastree|tannenb|twinkle|oh.?suzanna|ohsuzanna|"
    r"danny.?boy|dannyboy|scarborough|when.?the.?saints|whensaints|"
    r"battle.?hymn|battlehymn|star.?spangled|hark.?the.?herald|hark[23]|"
    r"joy.?to.?the.?world|joytoworld|joyworld|joythwrl|away.?in.?a.?manger|"
    r"we.?wish.?you|wewish|deck.?the.?halls|deckhall|first.?noel|god.?rest|godrest|"
    r"coventry.?carol|coventry03|o.?come.?all|oh.?come.?all|ocome|adeste|"
    r"in.?dulci.?jubilo|la.?cucaracha|lacuca|cielito.?lindo|funiculi|"
    r"house.?of.?the.?rising.?sun|red.?river.?valley|redriver|shenandoah|"
    r"wayfaring.?stranger|my.?old.?kentucky.?home|yankee.?doodle|yankdood|"
    r"mary.?had.?a.?little.?lamb|marylamb|row.?row.?row|rowyourbo|mulberry.?bush|"
    r"eensy.?wensy|humpty.?dumpty|three.?blind.?mice|threemice|old.?mcdon|oldmcdon|"
    r"goosey.?goosey|la.?paloma|barbara.?allen|john.?barleycorn|irish.?washerwoman|"
    r"morrisons.?jig|rule.?britannia|rulebrit|huron.?carol|wassail|cossack.?dance|"
    r"hatikva|national.?anthem|when.?johnny.?comes.?marching|stars.?and.?stripes"
    r")",
    re.IGNORECASE,
)

# Copyright/credit indicators inside MIDI headers or filenames
COPYRIGHT_TEXT_RE = re.compile(
    r"(©|\(c\)|copyright|all rights reserved|sequenced by|seq\.? by|arranged by|"
    r"arr\.? by|transcribed by|midi by|classical archives|kunst der fuge|"
    r"karaoke|yamaha|roland|passport designs)",
    re.IGNORECASE,
)
FILENAME_CREDIT_RE = re.compile(r"\([A-Z][a-z]+(?:\s+[A-Z]\.?)?\s+[A-Z][a-z]+\)")


def read_vlq(data: bytes, pos: int) -> tuple[int, int]:
    val = 0
    for _ in range(4):
        if pos >= len(data):
            return 0, pos
        b = data[pos]
        pos += 1
        val = (val << 7) | (b & 0x7F)
        if not (b & 0x80):
            break
    return val, pos


def extract_midi_metadata(filepath: Path) -> list[str]:
    """Extract MIDI Copyright (0xFF 0x02) and Text (0xFF 0x01) meta-events."""
    findings = []
    try:
        data = filepath.read_bytes()
    except OSError:
        return findings

    pos = 0
    length = len(data)
    while True:
        idx = data.find(b"MTrk", pos)
        if idx == -1 or idx + 8 > length:
            break
        chunk_len = int.from_bytes(data[idx + 4 : idx + 8], "big")
        chunk_start = idx + 8
        chunk_end = min(chunk_start + chunk_len, length)
        p = chunk_start
        while p < chunk_end - 2:
            if data[p] == 0xFF and data[p + 1] in (0x01, 0x02):
                meta_type = "COPYRIGHT" if data[p + 1] == 0x02 else "TEXT"
                text_len, text_start = read_vlq(data, p + 2)
                text_end = text_start + text_len
                if 0 < text_len <= 512 and text_end <= chunk_end:
                    raw = data[text_start:text_end]
                    text = raw.decode("latin-1", errors="ignore").strip()
                    text = re.sub(r"[\x00-\x1f]+", " ", text).strip()
                    if text:
                        findings.append(f"{meta_type}: {text}")
                    p = text_end
                    continue
            p += 1
        pos = chunk_end
    return findings


def main() -> None:
    parser = argparse.ArgumentParser(description="Extract PD MIDI files for Kalimba Hero")
    parser.add_argument("--dry-run", action="store_true", help="Report matches without copying files")
    args = parser.parse_args()

    if not args.dry_run:
        CLEAN_DIR.mkdir(exist_ok=True)
        REVIEW_DIR.mkdir(exist_ok=True)

    rows = []
    clean_count = 0
    review_count = 0
    scanned = 0

    for root, dirs, files in os.walk("."):
        dirs[:] = [d for d in dirs if d not in (CLEAN_DIR.name, REVIEW_DIR.name)]
        for fname in sorted(files):
            if not fname.lower().endswith((".mid", ".midi")):
                continue
            scanned += 1
            src = Path(root) / fname

            if EXCLUDE_RE.search(fname):
                continue

            match_reason = None
            if PD_COMPOSERS_RE.search(fname):
                match_reason = "PD_COMPOSER"
            elif PD_TITLES_RE.search(fname):
                match_reason = "PD_TITLE_OR_TRAD"

            if not match_reason:
                continue

            meta = extract_midi_metadata(src)
            meta_joined = " | ".join(meta)
            has_copyright_event = any(m.startswith("COPYRIGHT:") for m in meta)
            has_copyright_text = bool(COPYRIGHT_TEXT_RE.search(meta_joined))
            has_filename_credit = bool(FILENAME_CREDIT_RE.search(fname))

            if has_copyright_event or has_copyright_text or has_filename_credit:
                dest_dir = REVIEW_DIR
                bucket = "review"
                review_count += 1
            else:
                dest_dir = CLEAN_DIR
                bucket = "clean"
                clean_count += 1

            if not args.dry_run:
                dest = dest_dir / fname
                if dest.exists():
                    stem, suffix = dest.stem, dest.suffix
                    i = 2
                    while (dest_dir / f"{stem}_{i}{suffix}").exists():
                        i += 1
                    dest = dest_dir / f"{stem}_{i}{suffix}"
                shutil.copy2(src, dest)

            rows.append([str(src), match_reason, bucket, meta_joined[:300]])

    with REPORT_CSV.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["source_path", "match_reason", "bucket", "midi_header_metadata"])
        writer.writerows(rows)

    mode = "DRY RUN" if args.dry_run else "COPIED"
    print(f"[{mode}] Scanned {scanned} MIDI files.")
    print(f"  Clean PD (no copyright metadata): {clean_count} -> {CLEAN_DIR}/")
    print(f"  PD needing review (has credits):  {review_count} -> {REVIEW_DIR}/")
    print(f"  Full audit log written to:        {REPORT_CSV}")


if __name__ == "__main__":
    main()
