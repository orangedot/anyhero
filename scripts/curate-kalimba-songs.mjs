import fs from 'node:fs';
import path from 'node:path';
import { SCALES } from '../src/utils/scales.js';
import { extractRawMidisFromBuffer, analyzeNotesFit } from '../src/utils/midiLoader.js';

const MIDI_ROOT = path.resolve('public/MIDI');
const REPORT_PATH = path.join(MIDI_ROOT, 'pd_audit_report.csv');
const OUT_DIR = path.resolve('public/songs');

function parseCsvLine(line) {
  const cols = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      cols.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur);
  return cols;
}

function humanizeTitle(filename) {
  return filename
    .replace(/\.(mid|midi)$/i, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);
}

function inferTags(filename, b9Fit, b17Fit) {
  const lower = filename.toLowerCase();
  const tags = [];
  if (/(greensleeves|silent|auld|danny|scarborough|amazing|twinkle|jingle|cucaracha|shenandoah)/.test(lower)) {
    tags.push('Folk');
  } else {
    tags.push('Classical');
  }
  if (b9Fit.exactPct >= 90) tags.push('B-Series');
  if (b17Fit.exactPct >= 95) tags.push('17-Key');
  return tags;
}

const b9Lanes = SCALES.b9_am.notes.map((n, i) => ({ ...n, laneIndex: i }));
const b11Lanes = SCALES.hokema_b11.notes.map((n, i) => ({ ...n, laneIndex: i }));
const b17Lanes = SCALES.hokema_b17.notes.map((n, i) => ({ ...n, laneIndex: i }));

const lines = fs.readFileSync(REPORT_PATH, 'utf8').split(/\r?\n/).slice(1);
const candidates = [];

for (const line of lines) {
  if (!line.trim()) continue;
  const [relPath, , bucket] = parseCsvLine(line);
  if (bucket !== 'clean' || !relPath) continue;
  const fullPath = path.resolve(MIDI_ROOT, relPath);
  if (!fs.existsSync(fullPath)) continue;

  try {
    const buf = fs.readFileSync(fullPath);
    if (buf.length < 40 || buf.length > 45000) continue; // skip tiny stubs or huge orchestral scores
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    const rawMidis = extractRawMidisFromBuffer(ab);
    if (rawMidis.length < 24 || rawMidis.length > 420) continue;

    const b9 = analyzeNotesFit(rawMidis, b9Lanes);
    const b11 = analyzeNotesFit(rawMidis, b11Lanes);
    const b17 = analyzeNotesFit(rawMidis, b17Lanes);

    const bestOverall = Math.max(b9.exactPct, b11.exactPct, b17.exactPct);
    if (bestOverall < 92) continue;

    const fname = path.basename(fullPath);
    const score = b9.exactPct * 1.2 + b11.exactPct + b17.exactPct - Math.abs(rawMidis.length - 120) * 0.05;
    candidates.push({
      fullPath,
      fname,
      title: humanizeTitle(fname),
      notesCount: rawMidis.length,
      b9,
      b11,
      b17,
      score,
      tags: inferTags(fname, b9, b17)
    });
  } catch {
    // skip unparseable MIDI
  }
}

candidates.sort((a, b) => b.score - a.score);

fs.mkdirSync(OUT_DIR, { recursive: true });
const seenTitles = new Set();
const picked = [];

for (const c of candidates) {
  const key = c.title.toLowerCase().slice(0, 14);
  if (seenTitles.has(key)) continue;
  seenTitles.add(key);

  const safeName = c.fname.replace(/[^a-zA-Z0-9._-]/g, '_');
  fs.copyFileSync(c.fullPath, path.join(OUT_DIR, safeName));
  picked.push({
    id: `pd-${safeName.replace(/\.(mid|midi)$/i, '').toLowerCase().slice(0, 24)}`,
    label: c.title,
    hint: `${c.tags[0]} · ${c.notesCount} notes`,
    url: `/songs/${safeName}`,
    tags: c.tags
  });

  if (picked.length >= 24) break;
}

console.log(`Selected ${picked.length} kalimba-playable PD songs from ${candidates.length} high-fit candidates:`);
console.log(JSON.stringify(picked, null, 2));
