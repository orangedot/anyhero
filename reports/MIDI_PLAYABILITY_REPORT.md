# MIDI Playability Audit — `public/kalimba_pd_clean`

**Question:** is "2 simultaneous notes = Medium, 3+ = Hard" the right way to classify this
MIDI library for the Kalimba Hero player?

**Short answer:** the 3+ rule is right as a *hard signal*, but polyphony alone is not a
difficulty model. Two notes can be Easy (one per thumb, slow) or Hard (same-thumb wide double-stop at
speed), and a **single-line** piece can be Hard (9 notes/sec). More importantly, **4+ notes is
not "Hard" — it is physically unplayable** on a 17-key kalimba with two thumbs and a top-3
pitch detector.

The bigger finding is that this is not a kalimba repertoire. It is a general MIDI archive of
piano, orchestral, guitar and pop arrangements. **86.9% of the files fail a physical
playability gate** as currently charted, and **74.2% contain 4+ note chords**. Re-tagging will
not fix that; the files need a melody/bass reduction (or curation) first.

> **Current library (lean deploy):** `public/kalimba_pd_clean/` contains the **419 launch/beta
> charts** (2.7 MB deploy) and the catalog ships those 419 only. The **2,951 queue charts** remain
> in the local `midi_queue/` working folder for the arrangement pass and are **not deployed or
> playable in the app**. The default **All** view shows 440 songs including the 21 built-ins;
> Beta exposes the 388 adapted charts. Queue actions are in
> `reports/arrangement_queue.csv`. The attempted R2 hosting was abandoned and the bucket was
> deleted.
> The audit numbers in this report describe the **original 5,833-file corpus**; the analyzer
> already normalized duplicates/percussion, so the tiers are unchanged.

---

## 1. The instrument and the game impose hard limits

These are not subjective preferences — they are constraints in this codebase:

| Constraint | Value | Source |
|---|---|---|
| Tines | 17, C major, MIDI 60–88 (C4–E6) | `src/utils/scales.js` (`hokema_b17`, `generic_17_c`) |
| Physical layout | `D6 B5 G5 E5 C5 A4 F4 D4 · C4 · E4 G4 B4 D5 F5 A5 C6 E6` | lane index 0→16 = left→right |
| Hands | 2 thumbs | kalimba technique |
| Simultaneous pitch detection | **max 3 spectral peaks** | `src/hooks/usePitchDetector.js` (`peaks.slice(0, 3)`) |
| Hit window | **±150 ms** good, ±80 ms perfect | `src/hooks/useGameLoop.js` |
| Chart mapping | transpose −6..+6, fold octaves, snap to nearest tine | `src/utils/midiLoader.js` |
| Speed | 0.35×–1.3× | `src/components/dom/Menu.jsx` |

Consequences:

- **2 tines** = idiomatic (one per thumb).
- **3 tines** = a roll or thumb+index move; only just possible inside 150 ms, and the detector
  can see all three. This is **Hard-level technique**: a regular 3-note texture is Hard, while a
  single passing 3-note chord in an otherwise slow piece can still be Medium.
- **4+ tines** = at least one note cannot be plucked in time and cannot be heard as part of the
  chord (only 3 peaks). This is **not Hard — it is unplayable as charted**.
- A 2-note chord is *not* automatically Medium: two notes on the same side of the instrument,
  3+ tines apart, force one thumb to jump or double-stop wide. That is harder than a
  cross-centre pair played one-per-thumb.
- A monophonic line at 9 notes/sec is harder than a slow 2-note chord.

---

## 2. Scoring model

Six dimensions, weighted. Polyphony is a **gate/floor**, not the whole score.

| Dimension | Metric | Easy | Medium | Hard | Weight |
|---|---|---|---|---|---|
| Simultaneity | max distinct tines in a 40 ms onset cluster; % of 2/3/4+ clusters | 0–1 | 2 (if comfortable) | 3 (if regular) | **40%** |
| Density | p95 notes in any 2 s window ÷ 2 (nps at 1×) | < 2.5 | 2.5–4.5 | > 4.5 | **30%** |
| Travel | p95 absolute lane delta between events; leap share ≥ 5 tines | < 4 | 4–7 | > 7 | **15%** |
| Chart damage | % octave-folded notes + same-tine collisions | < 5% | 5–15% | > 15% | **8%** |
| Rhythm | % onsets off the 1/16 grid | < 15% | 15–40% | > 40% | **3%** |
| Endurance | active minutes + unique notes | < 2 min | 2–6 min | > 6 min | **4%** |

**Tier rules (in order):**

1. `maxPoly ≥ 4` → **Hard + needs arrangement**
2. 3-note chords on ≥2% of onsets → **Hard**
3. 4+ tines inside a 150 ms window on ≥0.5% of notes → **Hard**
4. p95 density ≥ 4.5 nps → **Hard**
5. p95 travel ≥ 7 tines → **Hard**
6. score ≥ 70 → **Hard**
7. occasional 3-note chord, or ≥12% 2-note harmony, or p95 density ≥ 2.5, or travel ≥ 4, or
   score ≥ 40 → **Medium**
8. otherwise **Easy**

**Playability gate (orthogonal to difficulty):**

- `needs-arrangement` — 4+ simultaneous tines, ≥10% same-tine collisions, or ≥12 notes/sec peak.
- `approximate` — needs key/range adaptation (≥5% chromatic after transpose, ≥10% octave fold)
  or clean-up (percussion, duplicate notes, RIFF wrapper).
- `playable` — passes the physical gate without adaptation.

The score is a heuristic calibrated to the limits above, not a learned model. It is deliberately
conservative: a chart that contains one 4-note chord is treated as requiring arrangement,
because that chord cannot be performed as written.

---

## 3. Method

For every `.mid` file:

1. Parse with `@tonejs/midi`; unwrap RIFF/RMID containers.
2. Drop channel 9 (percussion) from the musical chart.
3. Collapse duplicate `(pitch, onset ±20 ms)` events — 16.6% of all note events are duplicates.
4. Find the best −6..+6 transposition into C major (same tie-break as `analyzeNotesFit`).
5. Fold octaves into 60–88 and map to the nearest tine (same as `mapMidiToLane`).
6. Cluster intended simultaneities at 40 ms; also check the 150 ms gameplay window.
7. Compute density (sliding 2 s), tine travel, hand conflicts, fold/chromatic rate, grid
   alignment, endurance.
8. Score → tier, then apply the physical playability gate.
9. Group byte-identical files by SHA-1 for a content-level view.

40 ms is used for "intended chord" (human chord spread), while 150 ms is the game's actual
forgiveness window. A 16th-note run at 150 BPM has ~100 ms between notes, so it must **not** be
counted as a chord — hence the separate metrics.

---

## 4. Results

### 4.1 Corpus health (pre-clean audit)

| Metric | Value |
|---|---|
| `.mid` files | **5,833** |
| Unique MIDI content (SHA-1) | **3,434** (3,394 parsed) |
| Byte-identical extra copies | **2,399** (41.1%) — mostly `_2`/`_3` files |
| Parsed successfully | 5,773 |
| Unparseable / invalid | **60** |
| Files with >2 tracks | 3,002 (52.0%) |
| Files with percussion (ch. 9) | **585** (10.1%) |
| Files with duplicate notes | **3,587** (62.1%) |
| Duplicate note events | **1,846,773 / 11,152,998** (16.6%) |
| RIFF/RMID wrappers | 16 |
| Median active duration | 154.8 s |
| Median unique notes | 1,133 |

### 4.2 Difficulty distribution (pre-clean audit, 5,773 valid files)

| Tier | Files | Unique content |
|---|---|---|
| Easy | **3** | 1 |
| Medium | **34** | 21 |
| Hard | **5,736** | 3,372 |

| Playability | Files | Unique content |
|---|---|---|
| `playable` | **48** | 31 |
| `approximate` | 707 | 390 |
| `needs-arrangement` | **5,018 (86.9%)** | 2,973 |

**Polyphony histogram (max distinct tines in a 40 ms cluster):**

| Max tines | Files | Share | Meaning |
|---|---|---|---|
| 1 | 101 | 1.7% | monophonic |
| 2 | 304 | 5.3% | two-thumb texture |
| 3 | 1,086 | 18.8% | rollable; Hard if regular |
| 4 | 1,872 | 32.4% | **unplayable** |
| 5–8 | 2,243 | 38.9% | **unplayable** |
| 9–12 | 167 | 2.9% | **unplayable** |

- Median p95 density: **11.5 nps**; p90: **25 nps**.
- Median octave-fold rate: **38.9%**; 97.9% of files fold >10% of their notes.
- 75.5% of files have >5% chromatic notes after the best transpose.
- 70.1% of files contain awkward same-hand chords.
- 96.8% of files have at least one same-tine collision.

This is the profile of full piano/orchestral arrangements, not kalimba charts.

### 4.3 Naive polyphony rule vs. this model (pre-clean audit)

`scripts/import_midi_folder.py` uses the peak number of simultaneous notes (98th percentile,
bucketed by ticks, no dedupe, no percussion filter, no density/travel):

| Naive ↓ / Expert → | Easy | Medium | Hard |
|---|---|---|---|
| Easy | 3 | 22 | **136** |
| Medium | 0 | 12 | **581** |
| Hard | 0 | 0 | 5,019 |

The naive rule calls **136** files Easy that are actually Hard, because it ignores speed and
travel. Examples:

| File | Naive | Expert | Why |
|---|---|---|---|
| `amazinggrace.mid` | Easy | **Hard** | monophonic, but 180 BPM 8ths = 6 nps |
| `twinkle_twinkle_little_star5-C120.mid` | Easy | **Medium** | 4 nps |
| `Aguado_Lesson_No2.mid` | Easy | **Hard** | 9 nps single line |
| `_FURELIS.MID` | Medium | **Hard** | 7 nps, 2-note texture |
| `004_Mozart_Turkish.mid` | Hard | **Hard** | two identical piano tracks (599 duplicate notes), 5-note chords |
| `15SCARBOROUGHFAIR.mid` | Hard | **Hard** | 10 tracks, 8-note chords, 25 nps |
| `017_bach_brandenburg.mid` | Hard | **Hard** | 9 sounding tracks, 8,343 notes, 34 nps, 65.9% collisions |

The reverse error matters too: a slow 2-note chord is not Medium by default. `Amazing Grace`
(mono) is Hard, while a slow two-note folk harmony can be Medium — polyphony is not the axis.

### 4.4 What is actually playable (pre-clean audit)

Only **48 files / 31 unique songs** pass the physical gate cleanly. The full list is in
`reports/playable_shortlist.csv` (pre-cleanup; the 48 matching files collapse to the 31 launch
charts); the Easy/Medium subset is:

| Tier | File | Max poly | p95 nps | p95 travel |
|---|---|---|---|---|
| Easy | `MaryLamb.mid` | 1 | 1.5 | 2 |
| Medium | `amazing_grace2-G90.mid` | 1 | 2 | 6 |
| Medium | `lacucaracha1.mid` | 1 | 4 | 3 |
| Medium | `nationalanthemoflebanaon.mid` | 1 | 4 | 4 |
| Medium | `nationalanthemofgreece.mid` | 1 | 3.5 | 6 |
| Medium | `Jinglebells (6).mid` | 1 | 3 | 4 |
| Medium | `twinkle_twinkle_little_star5-C120.mid` | 1 | 4 | 4 |
| Medium | `Silent_Night (4).mid` | 1 | 2 | 5 |
| Medium | `O_Come_All_Ye_Faithful (2).mid` | 1 | 3 | 6 |
| Medium | `GRENSLVS.MID` | 1 | 2.5 | 5 |
| Medium | `when_the_saints_go_marchin_in2-C130.mid` | 1 | 3 | 4 |
| Medium | `Aguado_Valse.mid` | 2 | 3.5 | 4 |
| Medium | `fsor-op35-no1.mid` | 2 | 3 | 3.5 |
| Medium | `Bach_Cello_Suite_No5_BWV1011_4Sarabande.mid` | 2 | 2 | 5 |
| Medium | `Bach_Suite_no3_BWV995_Sarabande.mid` | 2 | 3 | 5 |
| Medium | `Carulli_Prelude4.mid` | 1 | 4 | 6 |
| Medium | `Carcassi_Etude_No3_Op60.mid` | 1 | 4 | 6 |
| Medium | `Tarrega_Etude_sur_une_gigue_de_Bach.mid` | 2 | 3.5 | 6 |
| Medium | `vivaldi-.mid` | 2 | 4 | 5 |
| Medium | `Giuliani_Etudes_Op1_Pt3_No1.mid` | 3 | 4 | 5 |
| Medium | `Mahler_Gustav_-_Symphony_#2_(Tenor2).mid` | 1 | 1.5 | 6 |

`scarborough_fair2-C90.mid` is Medium by difficulty but fails the gate (59% octave fold,
14% collisions) — an example of "easy tune, damaged chart".

---

## 5. Engineering issues found (and fixed)

These affected gameplay more than any tag:

1. **Percussion was charted as melody.** `parseMidiArrayBuffer()` iterated every track, including
   channel 9. 585 files include drums; e.g. `05LACUCA.MID` has 2,942 drum notes that became
   falling tines. Fixed: percussion tracks are skipped.
2. **Duplicate notes required double plucks.** 3,587 files contain exact duplicate
   `(time, pitch)` events; `004_Mozart_Turkish.mid` duplicated all 599 notes. The app registers
   one hit per pluck, so the duplicate was an automatic miss. Fixed: duplicates within ~20 ms
   are collapsed at parse time.
3. **RIFF/RMID files failed to load.** 16 files are valid RIFF containers. `readValidMidiBuffer()`
   accepted `RIFF`, but `new Midi()` could not parse the wrapper and threw. Fixed: the loader
   unwraps the `MThd` chunk before parsing.
4. **60 files are unparseable.** 9 are not MIDI at all (Windows `vti_encoding` metadata or
   other data); the other 51 have an `MThd` header but are malformed/truncated. The catalog
   import now skips them (`--skip-broken`); they should not be surfaced as songs.
5. **The importer crashed, so the catalog was stale.** `analyze_midi_difficulty()` unpacked
   `>IHHH` (10 bytes) from `data[:14]`, which raises `struct.error` on every valid file. The
   committed catalog therefore still had all 5,833 entries as `"Public Domain · Medium"`, with
   no `difficulty` field; `getSongDifficulty()` returned **Medium for every imported song** and
   the difficulty filter did nothing. Fixed. The importer now reads
   `reports/midi_playability.csv`, and the catalog has been regenerated (see below).
6. **2,423 duplicate copies** were inflating the library (2,399 before cleaning, plus 24 that
   became byte-identical after metadata stripping). Both passes are recorded in
   `reports/cleanup_manifest_pass1.csv` and `reports/cleanup_manifest.csv`.
7. **Transposition was computed over duplicated/drum notes.** `analyzeNotesFit()` counted every
   raw note occurrence, so doubled tracks and drums could skew the best shift. Fixed: the loader
   computes fit over the deduped, non-percussion note list.

Also worth knowing: `registerMiss` exists in `gameStore.js` but is never called, so missed notes
do not break combo or health. Difficulty currently affects score/completion, not survival.

### What changed in this pass

- `scripts/clean_midi_dataset.mjs` — new cleanup pass. Deleted **2,399** byte-identical
  copies, then a second dedupe pass removed **24** more files that became identical after
  metadata stripping. Cleaned **3,394** files by removing **1,081,811** duplicate note events
  and **376,709** percussion hits; left 40 unique unparseable files in place (excluded from
  the catalog). Manifests: `reports/cleanup_manifest_pass1.csv` and
  `reports/cleanup_manifest.csv`.
- `src/utils/midiLoader.js` — drops channel 9, collapses duplicate `(pitch, onset)` events,
  unwraps RIFF/RMID containers before `@tonejs/midi`, and computes fit over the cleaned notes.
  This keeps user-uploaded MIDIs safe even if they have not gone through the folder cleaner.
- `scripts/import_midi_folder.py` — fixed the header unpack; consumes the playability CSV;
  supports `--dedupe`, `--skip-broken`, `--exclude-queue`, `--metrics`, `--out`; writes
  `difficulty`, `difficultyScore`, `maxPolyphony`, `playability`, `releaseChannel`.
- `src/utils/importedCatalog.js` — regenerated as **419 entries** (31 launch, 388 beta;
  1 Easy, 20 Medium, 398 Hard). Queue charts are excluded from the shipped catalog.
- `src/components/dom/Menu.jsx` — the difficulty filter is now
  **All / Fits My Kalimba / Easy / Medium / Hard / Beta**; beta charts carry a `Beta` tag and
  the queue has its own filter. Verified in-browser: **440** in All (419 launch/beta + 21
  built-in), 18 Easy, 23 Medium, 399 Hard, **388 Beta**, **2,951 Queue**.
- `src/styles/components.css` — difficulty pills wrap instead of overflowing.
- `scripts/build_arrangement_queue.py` — writes **2,951 unique** queue rows with suggested
  actions and the target limits (≤4.5 nps, ≤7 tines, ≤2 notes per onset).
- `scripts/split_midi_dataset.py` — restored; moves the 2,951 queue charts out of `public/`
  into `midi_queue/` after the catalog/queue lists are built.
- R2 experiment removed: the `MIDI_QUEUE` binding, Worker queue route, local queue middleware,
  upload script, and bucket `kalimba-hero-midi` were all deleted. The app is 419 charts only.
- `scripts/build_release_manifests.mjs` — writes `reports/launch_manifest.csv` (31) and
  `reports/beta_manifest.csv` (388). The 40 unparseable files are listed in
  `reports/broken_midis.csv`.
- `npm run build` passes (bundle 1.41 MB, 371 kB gzip); `dist/` is **4.3 MB** including the 419
  MIDIs, and the 56 MB queue is not deployed. Live Cloudflare deploy verified with no 404s.

---

## 6. Recommendations

### Classification policy

1. Keep **3+ = Hard** for structural/repeated 3-note harmony. A single passing 3-note chord can
   stay Medium; never Easy.
2. Treat **4+ simultaneous tines** as `needs-arrangement`, not merely Hard. Do not advertise
   these as playable Hard charts.
3. Do **not** make 2 notes an automatic Medium. A 2-note chord is Medium only when it is
   comfortable (cross-centre or adjacent) and the surrounding density/travel is moderate.
4. Tag the chart at 1× speed (the default); the 0.35×/0.55× modes make many Hard songs learnable.
5. Store four fields per song: `difficulty` (Easy/Medium/Hard), `difficultyScore` (0–100),
   `maxPolyphony`, `playability` (`playable` / `approximate` / `needs-arrangement`).

### Library policy (implemented)

- **Launch set:** the 31 unique `playable` songs. These are the only charts that work as-is on
  a 17-key kalimba.
- **Beta set:** the 388 unique `approximate` songs, tagged **Beta** — playable but with
  key/range compromises.
- **Arrangement queue:** the 2,951 unique `needs-arrangement` songs. They live in the local
  `midi_queue/` folder — not deployed, not in the app — and are listed in
  `reports/arrangement_queue.csv`, sorted by quick wins.
Queue composition (2,951 unique charts, multiple actions per chart): 2,867 need chord
reduction, 2,929 need density thinning, 2,918 need octave-range repair, 2,260 have same-tine
collisions, 2,258 are chromatic/out-of-key, and 1,273 need re-voicing for tine travel.

- **Reduce before tagging.** A real kalimba arrangement should have:
  - one melody voice + optional root bass (1–2 notes per onset),
  - ≤4.5 notes/sec at 1×,
  - ≤7 tines of p95 travel,
  - no 4+ note chords,
  - notes inside C4–E6, or an explicit key/octave choice.
  A skyline/lead-track extraction is a good first pass; a human or rule-based arrangement pass
  is still needed for ornaments and repeated notes.

### Concrete next steps

1. Smoke-test the launch charts end-to-end with the microphone (the cleaned loader was tested
   at the parse level; the UI filter counts were verified in a browser).
2. Build the melody/bass reduction pass for `reports/arrangement_queue.csv`; start with the
   first 20 rows (lowest score = least damaged charts).
3. Re-audit arranged MIDIs and promote passing results from **queue** → **beta** → **launch**.
4. Re-run the pipeline whenever the folder or rules change:
   `npm run clean:midi && npm run analyze:midi && npm run queue:midi && npm run import:midi`

---

## 7. Reproduce

```bash
# Dataset preparation
npm run clean:midi    # dedupe + strip duplicate notes/percussion
npm run analyze:midi  # full audit -> reports/midi_playability.csv
npm run queue:midi    # 2,951-row reduction queue (public paths)
npm run split:midi    # move queue -> midi_queue/
npm run queue:midi    # refresh queue paths to midi_queue/
npm run import:midi   # 419-entry launch/beta catalog
npm run manifest:midi # launch_manifest.csv + beta_manifest.csv

# Deploy (requires `wrangler login`)
npm run deploy        # build + wrangler deploy (4.3 MB dist)
```

The shipped `reports/midi_playability.csv` is the frozen audit of the original 5,833-file
corpus. Re-running `npm run analyze:midi` now audits only the 419 local launch/beta files; the
queue audit lives in `reports/arrangement_queue.csv`.

- ~40 s for 5,833 files, no extra dependencies (uses the repo's `@tonejs/midi`).
- Outputs:
  - `reports/midi_playability.csv` — one row per file, all metrics, tier, playability, flags.
  - `reports/midi_playability_summary.json` — distributions, cross-tab, hardest/easiest,
    playable candidates.
  - `reports/playable_shortlist.csv` — unique, content-deduplicated playable candidates.
- Use `--limit N` for a quick sample, `--dir` for another folder.

### Caveats

- The 40 ms chord window and weights are heuristic; they should be validated against human
  playtests and win rates.
- The analysis describes the chart **as mapped**, not a musically ideal arrangement.
- The audit CSV predates the cleanup pass. Re-running `npm run analyze:midi` on the consolidated
  folder produces the same tiers but fresh hashes and zero duplicate/percussion counts.
- The 40 unparseable files were deleted by the user; `reports/broken_midis.csv` is retained as
  a historical list.
- Deploy requires `wrangler login` (or `CLOUDFLARE_API_TOKEN`).
- The old URL `/kalimba_pd_clean/15SCARBOROUGHFAIR_2.mid` now 404s because that duplicate was
  removed. The kept chart is in the local queue, not deployed.
- Percussion and duplicate notes are removed for the clean-chart metrics, by the folder
  cleaner, and by the loader; without those fixes the real chart is worse (quantified above).
- Note duration, velocity, and sustain are ignored — a kalimba pluck decays, so long MIDI notes
  do not make a chart easier.
- "Unplayable" assumes two thumbs and the game's top-3 detector. A different controller or a
  redesigned detector could change the 4+ limit.
