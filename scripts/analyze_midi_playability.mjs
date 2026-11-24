#!/usr/bin/env node
/**
 * Kalimba Hero — MIDI playability analyzer
 * ---------------------------------------
 * Classifies a folder of Standard MIDI Files for a 17-key (C major) kalimba
 * rhythm game rather than by raw polyphony alone.
 *
 * Model assumptions (must stay in sync with the app):
 *   - Instrument: Hokema B17 / generic 17-key, C4..E6 (MIDI 60..88).
 *   - Tine order left→right (lane index 0..16):
 *       D6 B5 G5 E5 C5 A4 F4 D4 | C4 | E4 G4 B4 D5 F5 A5 C6 E6
 *   - Player has two thumbs; 2 simultaneous tines is idiomatic, 3 is a
 *     roll / thumb+index move, 4+ is not physically reachable inside the
 *     game's 150 ms hit window.
 *   - Mic detector exposes at most 3 spectral peaks at once (top-3), so a
 *     4+ note chord can never be heard as one event.
 *   - Same transposition + octave folding + nearest-tine mapping as
 *     src/utils/midiLoader.js, so metrics describe the chart the player
 *     actually sees.
 *
 * Usage:
 *   node scripts/analyze_midi_playability.mjs [--dir public/kalimba_pd_clean]
 *        [--out reports] [--limit N] [--quiet]
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import pkg from '@tonejs/midi';
import { SCALES } from '../src/utils/scales.js';

const { Midi } = pkg;

const WHITE_PCS = new Set([0, 2, 4, 5, 7, 9, 11]);
const PC_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const LANES = SCALES.hokema_b17.notes.map((n, laneIndex) => ({ ...n, laneIndex }));
const LANE_MIDIS = LANES.map(l => l.midi);
const MIN_MIDI = Math.min(...LANE_MIDIS); // 60
const MAX_MIDI = Math.max(...LANE_MIDIS); // 88
const CHORD_WINDOW = 0.04;   // 40 ms: intended simultaneity
const GAME_WINDOW = 0.15;    // 150 ms: "good" hit window in useGameLoop
const DUP_WINDOW = 0.02;     // 20 ms: duplicate-note collapse

const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const handOf = lane => (lane < 8 ? 'L' : lane > 8 ? 'R' : 'C');
const pct = (sorted, p) => {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)))];
};
const pc = m => ((Math.round(m) % 12) + 12) % 12;
const round = (x, d = 3) => Number.isFinite(x) ? Number(x.toFixed(d)) : 0;

function median(nums) {
  if (!nums.length) return 0;
  const s = [...nums].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

/** Same fallback ordering as analyzeNotesFit(): 0, +1, -1, +2, -2 ... */
const SHIFTS = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6];

function bestShift(notes) {
  let best = { shift: 0, score: -1 };
  for (const shift of SHIFTS) {
    let score = 0;
    for (const n of notes) if (WHITE_PCS.has(pc(n.midi + shift))) score++;
    if (score > best.score) best = { shift, score };
  }
  return best.shift;
}

/** Mirrors mapMidiToLane() in src/utils/midiLoader.js. */
function mapToLane(midi) {
  let folded = midi;
  while (folded < MIN_MIDI - 2 && folded + 12 <= MAX_MIDI + 4) folded += 12;
  while (folded > MAX_MIDI + 2 && folded - 12 >= MIN_MIDI - 4) folded -= 12;

  const target = pc(folded);
  let best = null;
  let bestDist = Infinity;
  for (const lane of LANES) {
    if (pc(lane.midi) === target) {
      const d = Math.abs(lane.midi - folded);
      if (d < bestDist) { bestDist = d; best = lane; }
    }
  }
  if (best) return { lane: best.laneIndex, folded, exact: true };

  let nearest = 0;
  let nd = Math.abs(LANE_MIDIS[0] - folded);
  for (let i = 1; i < LANES.length; i++) {
    const d = Math.abs(LANE_MIDIS[i] - folded);
    if (d < nd) { nd = d; nearest = i; }
  }
  return { lane: nearest, folded, exact: false };
}

function toSmfBuffer(buf) {
  // Some .mid files are RIFF/RMID containers with the SMF payload inside.
  // The app accepts them (readValidMidiBuffer) but @tonejs/midi cannot parse
  // the RIFF wrapper, so the chart fails to load. Unwrap here and flag it.
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF') {
    const idx = buf.indexOf('MThd', 12, 'ascii');
    if (idx < 0) throw new Error('RIFF container without MThd chunk');
    return { buffer: buf.subarray(idx), riff: true };
  }
  return { buffer: buf, riff: false };
}

function readMidi(buf) {
  const { buffer, riff } = toSmfBuffer(buf);
  return { midi: new Midi(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)), riff };
}

function extract(midi) {
  const chart = [];
  const percussion = [];
  let tracksWithNotes = 0;

  midi.tracks.forEach((track, trackIndex) => {
    if (!track.notes.length) return;
    tracksWithNotes++;
    const isPerc = track.channel === 9;
    for (const n of track.notes) {
      const rec = {
        t: n.time,
        midi: n.midi,
        dur: n.duration,
        vel: n.velocity,
        ticks: n.ticks ?? 0,
        track: trackIndex,
        ch: track.channel
      };
      (isPerc ? percussion : chart).push(rec);
    }
  });

  return { chart, percussion, tracksWithNotes };
}

function dedupe(chart) {
  chart.sort((a, b) => a.t - b.t || a.midi - b.midi);
  const out = [];
  const seen = new Set();
  let duplicates = 0;
  for (const n of chart) {
    const key = `${n.midi}@${Math.round(n.t / DUP_WINDOW)}`;
    if (seen.has(key)) { duplicates++; continue; }
    seen.add(key);
    out.push(n);
  }
  return { notes: out, duplicates };
}

function naiveTier(rawChart, ppq) {
  // Emulates scripts/import_midi_folder.py: bucket = ppq/8 ticks, no dedupe,
  // no channel filter, 98th-percentile bucket size.
  if (!rawChart.length) return { tier: 'Easy', peak: 1 };
  const bucketSize = Math.max(1, Math.floor((ppq || 480) / 8));
  const buckets = new Map();
  for (const n of rawChart) {
    const b = Math.floor(n.ticks / bucketSize);
    if (!buckets.has(b)) buckets.set(b, new Set());
    buckets.get(b).add(n.midi);
  }
  const counts = [...buckets.values()].map(s => s.size).sort((a, b) => a - b);
  const peak = counts[Math.min(counts.length - 1, Math.floor(counts.length * 0.98))] || 1;
  return { tier: peak <= 1 ? 'Easy' : peak === 2 ? 'Medium' : 'Hard', peak };
}

function clusterEvents(notes) {
  const events = [];
  let i = 0;
  while (i < notes.length) {
    const start = notes[i].t;
    const lanes = new Set();
    const members = [];
    let j = i;
    while (j < notes.length && notes[j].t - start <= CHORD_WINDOW) {
      lanes.add(notes[j].lane);
      members.push(notes[j]);
      j++;
    }
    const laneArr = [...lanes].sort((a, b) => a - b);
    events.push({
      t: start,
      ticks: notes[i].ticks,
      lanes,
      laneArr,
      span: laneArr.length ? laneArr[laneArr.length - 1] - laneArr[0] : 0,
      members,
      noteCount: members.length
    });
    i = j;
  }
  return events;
}

function windowStats(times, windowSec) {
  // Sliding-window count over note onsets, sampled at every onset.
  let j = 0;
  const counts = [];
  for (let i = 0; i < times.length; i++) {
    if (j < i) j = i;
    while (j < times.length && times[j] - times[i] < windowSec) j++;
    counts.push(j - i);
  }
  const sorted = [...counts].sort((a, b) => a - b);
  return {
    peak: counts.length ? Math.max(...counts) : 0,
    p95: pct(sorted, 0.95)
  };
}

function analyzeFile(filePath) {
  const buf = fs.readFileSync(filePath);
  const hash = crypto.createHash('sha1').update(buf).digest('hex');

  let midi;
  let riff = false;
  try {
    ({ midi, riff } = readMidi(buf));
  } catch (e) {
    return { error: e.message || 'unparseable MIDI', tier: 'Error', hash };
  }

  const ppq = midi.header.ppq || 480;
  const { chart, percussion, tracksWithNotes } = extract(midi);
  if (!chart.length) {
    return {
      error: 'no melodic notes', hash, tracks: tracksWithNotes,
      percussionNotes: percussion.length, totalNotes: 0, tier: 'Empty'
    };
  }

  const { notes: rawNotes, duplicates } = dedupe(chart);
  const shift = bestShift(rawNotes);
  const naive = naiveTier(chart, ppq);

  // Map to the chart the player sees.
  let chroma = 0;
  let folded = 0;
  let inexact = 0;
  for (const n of rawNotes) {
    const p = n.midi + shift;
    if (!WHITE_PCS.has(pc(p))) chroma++;
    if (p < MIN_MIDI || p > MAX_MIDI) folded++;
    const mapped = mapToLane(p);
    n.lane = mapped.lane;
    n.folded = mapped.folded;
    if (!mapped.exact) inexact++;
  }

  const events = clusterEvents(rawNotes);
  if (!events.length) {
    return { error: 'no events', hash, tier: 'Empty' };
  }

  // Polyphony (intended chords, 40 ms).
  const polyHist = new Map();
  let chordEvents = 0;
  let collisionEvents = 0;
  let maxPoly = 0;
  let awkwardChords = 0;
  for (const ev of events) {
    const p = ev.lanes.size;
    polyHist.set(p, (polyHist.get(p) || 0) + 1);
    if (p >= 2) chordEvents++;
    if (ev.noteCount > ev.lanes.size) collisionEvents++;
    if (p > maxPoly) maxPoly = p;

    // Two thumbs: a 2-note chord is free when it crosses the centre
    // (one tine per hand), but a wide same-hand double-stop is not.
    if (p === 2) {
      const [a, b] = ev.laneArr;
      const ha = handOf(a);
      const hb = handOf(b);
      if (ha === hb && ha !== 'C' && Math.abs(a - b) >= 3) awkwardChords++;
    }
    // Three notes on one side means one thumb must cover two tines while
    // the other hand is idle: a roll at best.
    if (p === 3) {
      const counts = { L: 0, R: 0, C: 0 };
      for (const l of ev.laneArr) counts[handOf(l)]++;
      if (counts.L >= 3 || counts.R >= 3) awkwardChords++;
    }
  }
  const p95Poly = pct([...polyHist.entries()].flatMap(([p, c]) => Array(c).fill(p)).sort((a, b) => a - b), 0.95);
  const share2 = (polyHist.get(2) || 0) / events.length;
  const share3 = (polyHist.get(3) || 0) / events.length;
  const share4 = (polyHist.get(4) || 0) / events.length + [...polyHist.entries()].filter(([p]) => p >= 5).reduce((s, [, c]) => s + c, 0) / events.length;
  const awkwardShare = awkwardChords / events.length;

  // 150 ms gameplay load: notes the player must pluck inside one hit window.
  let burst4 = 0;
  let burst3 = 0;
  for (let i = 0; i < rawNotes.length; i++) {
    const start = rawNotes[i].t;
    const lanes = new Set();
    let j = i;
    while (j < rawNotes.length && rawNotes[j].t - start <= GAME_WINDOW) {
      lanes.add(rawNotes[j].lane);
      j++;
    }
    if (lanes.size >= 4) burst4++;
    if (lanes.size === 3) burst3++;
  }
  const burst4Share = burst4 / rawNotes.length;

  // Density.
  const times = rawNotes.map(n => n.t);
  const w2 = windowStats(times, 2);
  const w1 = windowStats(times, 1);
  const p95Nps = w2.p95 / 2;
  const peakNps = w1.peak;

  // Movement between events, measured on the median tine of each chord.
  const medLane = events.map(ev => {
    const a = ev.laneArr;
    return a.length % 2 ? a[Math.floor(a.length / 2)] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2;
  });
  const travels = [];
  let leaps = 0;
  let crossCenter = 0;
  let sameLaneFast = 0;
  for (let i = 1; i < events.length; i++) {
    const d = Math.abs(medLane[i] - medLane[i - 1]);
    travels.push(d);
    if (d >= 5) leaps++;
    if ((medLane[i] < 8 && medLane[i - 1] > 8) || (medLane[i] > 8 && medLane[i - 1] < 8)) crossCenter++;
    if (d === 0 && events[i].lanes.size === 1 && events[i].t - events[i - 1].t < 0.12) sameLaneFast++;
  }
  const travelSorted = [...travels].sort((a, b) => a - b);
  const p95Travel = pct(travelSorted, 0.95);
  const leapShare = travels.length ? leaps / travels.length : 0;
  const crossShare = travels.length ? crossCenter / travels.length : 0;
  const sameLaneFastShare = events.length ? sameLaneFast / events.length : 0;

  // Rhythm: how far onsets sit from a 1/16 grid.
  let offGrid = 0;
  for (const ev of events) {
    const beat = ev.ticks / ppq;
    const frac = ((beat % 0.25) + 0.25) % 0.25;
    if (frac > 0.04 && frac < 0.21) offGrid++;
  }
  const offGridShare = events.length ? offGrid / events.length : 0;

  const bpm = midi.header.tempos.length
    ? median(midi.header.tempos.map(t => t.bpm))
    : 120;
  const activeDuration = Math.max(0.01, times[times.length - 1] - times[0]);
  const nps = rawNotes.length / activeDuration;

  const chromaticShare = chroma / rawNotes.length;
  const foldShare = folded / rawNotes.length;
  const collisionShare = collisionEvents / events.length;

  // ---- Scoring -----------------------------------------------------------
  // Polyphony is a physical constraint, speed/travel are motor load,
  // folding/collision is chart damage, rhythm/endurance are minor.
  const polyPeak = clamp((maxPoly - 1) / 3);
  const polyFreq = clamp((share2 * 0.6 + share3 * 1.6 + share4 * 2.5 + awkwardShare * 0.8) / 0.55);
  const polyScore = clamp(0.55 * polyPeak + 0.45 * polyFreq);
  const speedScore = clamp((p95Nps - 1.5) / 4.5);
  const travelScore = clamp((p95Travel - 2) / 6) * 0.8 + clamp(leapShare * 8) * 0.2;
  const damageScore = clamp((foldShare * 2 + collisionShare * 3) / 0.3);
  const rhythmScore = clamp((offGridShare - 0.15) / 0.5) * 0.5;
  const enduranceScore = clamp((activeDuration / 60 - 1) / 4) * 0.5 + clamp((rawNotes.length - 200) / 1000) * 0.5;

  const score = 100 * clamp(
    0.40 * polyScore +
    0.30 * speedScore +
    0.15 * travelScore +
    0.08 * damageScore +
    0.03 * rhythmScore +
    0.04 * enduranceScore
  );

  // Tier: hard constraints first (the user's intuition, made precise),
  // then calibrated score bands.
  let tier;
  let tierReason;
  if (maxPoly >= 4) { tier = 'Hard'; tierReason = `${maxPoly}-note chord`; }
  else if (share3 >= 0.02) { tier = 'Hard'; tierReason = '3-note chords >2% of onsets'; }
  else if (burst4Share >= 0.005) { tier = 'Hard'; tierReason = '4+ tines inside 150 ms'; }
  else if (p95Nps >= 4.5) { tier = 'Hard'; tierReason = `density ${p95Nps.toFixed(1)} nps (p95)`; }
  else if (p95Travel >= 7) { tier = 'Hard'; tierReason = `leaps ${p95Travel.toFixed(1)} tines (p95)`; }
  else if (score >= 70) { tier = 'Hard'; tierReason = `score ${score.toFixed(0)}`; }
  else if (maxPoly === 3) { tier = 'Medium'; tierReason = 'occasional 3-note chord'; }
  else if (share2 >= 0.12) { tier = 'Medium'; tierReason = 'regular 2-note harmony'; }
  else if (p95Nps >= 2.5) { tier = 'Medium'; tierReason = `density ${p95Nps.toFixed(1)} nps (p95)`; }
  else if (p95Travel >= 4) { tier = 'Medium'; tierReason = `leaps ${p95Travel.toFixed(1)} tines (p95)`; }
  else if (score >= 40) { tier = 'Medium'; tierReason = `score ${score.toFixed(0)}`; }
  else { tier = 'Easy'; tierReason = 'single line, low speed, small leaps'; }

  // Separate "hard but physically playable" from "cannot be played".
  let playability = 'playable';
  let playabilityReason = '';
  if (maxPoly >= 4) { playability = 'needs-arrangement'; playabilityReason = `${maxPoly}-note simultaneous chord`; }
  else if (collisionShare >= 0.10) { playability = 'needs-arrangement'; playabilityReason = `${(collisionShare * 100).toFixed(0)}% same-tine collisions`; }
  else if (peakNps >= 12) { playability = 'needs-arrangement'; playabilityReason = `${peakNps.toFixed(0)} notes in one second`; }
  else if (chromaticShare >= 0.05 || foldShare >= 0.10) { playability = 'approximate'; playabilityReason = 'key/range adaptation'; }
  else if (riff || percussion.length || duplicates) { playability = 'approximate'; playabilityReason = 'clean-up needed'; }

  const flags = [];
  if (awkwardShare >= 0.01) flags.push('awkward-hand');
  if (riff) flags.push('riff-wrapper');
  if (percussion.length) flags.push('percussion');
  if (duplicates) flags.push('duplicate-notes');
  if (collisionShare > 0.001) flags.push('lane-collision');
  if (maxPoly >= 4) flags.push('chord>3');
  if (burst4Share > 0.001) flags.push('burst>3');
  if (foldShare > 0.05) flags.push('octave-fold');
  if (chromaticShare > 0.05) flags.push('chromatic');
  if (tracksWithNotes > 2) flags.push('multi-track');
  if (activeDuration > 300) flags.push('long');

  return {
    hash,
    riff,
    tracks: tracksWithNotes,
    percussionNotes: percussion.length,
    duplicateNotes: duplicates,
    totalNotes: rawNotes.length,
    durationSec: round(activeDuration, 1),
    bpm: round(bpm, 1),
    shift,
    chromaticPct: round(chromaticShare * 100, 1),
    foldPct: round(foldShare * 100, 1),
    collisionPct: round(collisionShare * 100, 2),
    maxPoly,
    p95Poly,
    share2Pct: round(share2 * 100, 1),
    share3Pct: round(share3 * 100, 1),
    share4Pct: round(share4 * 100, 1),
    burst4Pct: round(burst4Share * 100, 2),
    p95Nps: round(p95Nps, 2),
    peakNps: round(peakNps, 1),
    nps: round(nps, 2),
    p95Travel: round(p95Travel, 2),
    leapPct: round(leapShare * 100, 1),
    crossPct: round(crossShare * 100, 1),
    sameLaneFastPct: round(sameLaneFastShare * 100, 1),
    offGridPct: round(offGridShare * 100, 1),
    awkwardPct: round(awkwardShare * 100, 1),
    score: round(score, 1),
    tier,
    tierReason,
    playability,
    playabilityReason,
    naiveTier: naive.tier,
    naivePeak: naive.peak,
    flags: flags.join('|')
  };
}

function main() {
  const args = process.argv.slice(2);
  const opt = (name, fallback) => {
    const i = args.indexOf(name);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
  };
  const dir = path.resolve(opt('--dir', 'public/kalimba_pd_clean'));
  const outDir = path.resolve(opt('--out', 'reports'));
  const limit = Number(opt('--limit', '0')) || 0;
  const quiet = args.includes('--quiet');

  const files = fs.readdirSync(dir)
    .filter(f => /\.(mid|midi)$/i.test(f))
    .sort((a, b) => a.localeCompare(b));
  const selected = limit ? files.slice(0, limit) : files;

  fs.mkdirSync(outDir, { recursive: true });
  const rows = [];
  const errors = [];
  const started = performance.now();

  selected.forEach((file, idx) => {
    let result;
    try {
      result = analyzeFile(path.join(dir, file));
    } catch (e) {
      result = { error: e.message, tier: 'Error' };
    }
    if (result.error) errors.push({ file, error: result.error });
    rows.push({ file, ...result });
    if (!quiet && (idx + 1) % 250 === 0) {
      process.stderr.write(`  ${idx + 1}/${selected.length} (${((performance.now() - started) / 1000).toFixed(0)}s)\n`);
    }
  });

  // CSV
  const cols = [
    'file', 'tier', 'score', 'tierReason', 'maxPoly', 'p95Poly', 'share2Pct', 'share3Pct',
    'share4Pct', 'burst4Pct', 'p95Nps', 'peakNps', 'nps', 'p95Travel', 'leapPct', 'crossPct',
    'sameLaneFastPct', 'awkwardPct', 'p95Poly', 'chromaticPct', 'foldPct', 'collisionPct', 'offGridPct',
    'totalNotes', 'durationSec', 'bpm', 'tracks', 'percussionNotes', 'duplicateNotes',
    'shift', 'naiveTier', 'naivePeak', 'playability', 'playabilityReason', 'flags', 'hash'
  ];
  const uniqCols = [...new Set(cols)];
  const csvEscape = v => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [uniqCols.join(',')];
  for (const r of rows) lines.push(uniqCols.map(c => csvEscape(r[c])).join(','));
  const csvPath = path.join(outDir, 'midi_playability.csv');
  fs.writeFileSync(csvPath, lines.join('\n') + '\n');

  // Summary
  const byTier = { Easy: 0, Medium: 0, Hard: 0, Empty: 0, Error: 0 };
  const byNaive = { Easy: 0, Medium: 0, Hard: 0 };
  const crosstab = {};
  const flagCounts = {};
  const byPlayability = {};
  const scores = [];
  const valid = rows.filter(r => !r.error && r.tier !== 'Empty');
  for (const r of rows) {
    byTier[r.tier] = (byTier[r.tier] || 0) + 1;
    if (r.naiveTier) byNaive[r.naiveTier] = (byNaive[r.naiveTier] || 0) + 1;
    if (r.error || r.tier === 'Empty') continue;
    scores.push(r.score);
    byPlayability[r.playability] = (byPlayability[r.playability] || 0) + 1;
    const key = `${r.naiveTier}->${r.tier}`;
    crosstab[key] = (crosstab[key] || 0) + 1;
    for (const f of (r.flags || '').split('|').filter(Boolean)) {
      flagCounts[f] = (flagCounts[f] || 0) + 1;
    }
  }

  // Content-level view: the corpus contains many byte-identical copies
  // (mostly the "_2" files), which would otherwise double-count.
  const byHash = new Map();
  for (const r of valid) {
    if (!byHash.has(r.hash)) byHash.set(r.hash, r);
  }
  const unique = [...byHash.values()];
  const uniqueTiers = { Easy: 0, Medium: 0, Hard: 0 };
  const uniquePlayability = {};
  for (const r of unique) {
    uniqueTiers[r.tier] = (uniqueTiers[r.tier] || 0) + 1;
    uniquePlayability[r.playability] = (uniquePlayability[r.playability] || 0) + 1;
  }
  scores.sort((a, b) => a - b);

  const rank = (key, dir = -1) => [...valid].sort((a, b) => dir * (a[key] - b[key]));
  const summary = {
    generatedAt: new Date().toISOString(),
    dir,
    files: selected.length,
    analyzed: valid.length,
    errors: errors.length,
    durationSeconds: Math.round((performance.now() - started) / 1000),
    tiers: byTier,
    naiveTiers: byNaive,
    crosstab,
    playability: byPlayability,
    uniqueFiles: unique.length,
    duplicateCopies: valid.length - unique.length,
    uniqueTiers,
    uniquePlayability,
    flags: flagCounts,
    scorePercentiles: {
      p10: pct(scores, 0.10), p25: pct(scores, 0.25), p50: pct(scores, 0.50),
      p75: pct(scores, 0.75), p90: pct(scores, 0.90), p99: pct(scores, 0.99)
    },
    hardest: rank('score').slice(0, 25).map(r => ({
      file: r.file, tier: r.tier, score: r.score, maxPoly: r.maxPoly,
      p95Nps: r.p95Nps, p95Travel: r.p95Travel, chromaticPct: r.chromaticPct,
      foldPct: r.foldPct, flags: r.flags, reason: r.tierReason
    })),
    playableCandidates: [...valid]
      .filter(r => r.playability !== 'needs-arrangement')
      .sort((a, b) => a.score - b.score)
      .slice(0, 40)
      .map(r => ({
        file: r.file, tier: r.tier, score: r.score, maxPoly: r.maxPoly,
        p95Nps: r.p95Nps, p95Travel: r.p95Travel, playability: r.playability,
        reason: r.tierReason
      })),
    easiest: rank('score', 1).slice(0, 25).map(r => ({
      file: r.file, tier: r.tier, score: r.score, maxPoly: r.maxPoly,
      p95Nps: r.p95Nps, p95Travel: r.p95Travel, flags: r.flags
    })),
    errors: errors.slice(0, 50)
  };
  fs.writeFileSync(path.join(outDir, 'midi_playability_summary.json'), JSON.stringify(summary, null, 2));

  console.log(JSON.stringify({
    files: rows.length,
    tiers: byTier,
    naiveTiers: byNaive,
    crosstab,
    playability: byPlayability,
    uniqueFiles: unique.length,
    duplicateCopies: valid.length - unique.length,
    uniqueTiers,
    uniquePlayability,
    flags: flagCounts,
    scorePercentiles: summary.scorePercentiles,
    seconds: summary.durationSeconds,
    csv: path.relative(process.cwd(), csvPath),
    summary: 'reports/midi_playability_summary.json'
  }, null, 2));
}

main();
