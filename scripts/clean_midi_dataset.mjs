#!/usr/bin/env node
/**
 * Clean the kalimba MIDI dataset.
 *
 * Phase 1 — duplicates: group files by SHA-1 and delete byte-identical copies,
 *           keeping the shortest / non-"_2" name.
 * Phase 2 — note cleanup: remove GM percussion (channel 9) and collapse
 *           duplicated (pitch, onset ±20 ms) events, then rewrite the SMF.
 *
 * Dry-run by default. Use --apply to delete duplicates, --clean to rewrite.
 *
 * Usage:
 *   node scripts/clean_midi_dataset.mjs                 # report only
 *   node scripts/clean_midi_dataset.mjs --apply         # delete duplicates
 *   node scripts/clean_midi_dataset.mjs --apply --clean # both
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import pkg from '@tonejs/midi';

const { Midi } = pkg;

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const dir = path.resolve(opt('--dir', 'public/kalimba_pd_clean'));
const reportDir = path.resolve(opt('--report', 'reports'));
const apply = args.includes('--apply');
const clean = args.includes('--clean');
const limit = Number(opt('--limit', '0')) || 0;

const DUP_WINDOW_SEC = 0.02;

function toSmfBuffer(buf) {
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF') {
    const idx = buf.indexOf('MThd', 12, 'ascii');
    if (idx >= 0) return buf.subarray(idx);
  }
  return buf;
}

function parseMidi(buf) {
  return new Midi(toSmfBuffer(buf).buffer.slice(
    toSmfBuffer(buf).byteOffset,
    toSmfBuffer(buf).byteOffset + toSmfBuffer(buf).byteLength
  ));
}

function preferredName(files) {
  return [...files].sort((a, b) => {
    const aDup = /_\d+\.(mid|MID)$/.test(a) ? 1 : 0;
    const bDup = /_\d+\.(mid|MID)$/.test(b) ? 1 : 0;
    if (aDup !== bDup) return aDup - bDup;
    if (a.length !== b.length) return a.length - b.length;
    return a.localeCompare(b);
  })[0];
}

function cleanBuffer(buf) {
  const midi = parseMidi(buf);
  const seen = new Set();
  let duplicateNotes = 0;
  let percussionNotes = 0;
  const keptTracks = [];

  for (const track of midi.tracks) {
    if (track.channel === 9) {
      percussionNotes += track.notes.length;
      continue;
    }
    const kept = [];
    for (const note of track.notes) {
      const key = `${note.midi}@${Math.round(note.time / DUP_WINDOW_SEC)}`;
      if (seen.has(key)) {
        duplicateNotes++;
        continue;
      }
      seen.add(key);
      kept.push(note);
    }
    track.notes = kept;
    if (kept.length) keptTracks.push(track);
  }

  midi.tracks = keptTracks;
  if (keptTracks.length === 0) throw new Error('no notes after cleanup');

  const bytes = midi.toArray();
  return {
    bytes: Buffer.from(bytes),
    notesBefore: seen.size + duplicateNotes + percussionNotes,
    notesAfter: seen.size,
    duplicateNotes,
    percussionNotes
  };
}

function main() {
  const files = fs.readdirSync(dir)
    .filter(f => /\.(mid|midi)$/i.test(f))
    .sort((a, b) => a.localeCompare(b));
  const selected = limit ? files.slice(0, limit) : files;

  const byHash = new Map();
  const meta = new Map();
  for (const file of selected) {
    const full = path.join(dir, file);
    const buf = fs.readFileSync(full);
    const hash = crypto.createHash('sha1').update(buf).digest('hex');
    meta.set(file, { size: buf.length, hash });
    if (!byHash.has(hash)) byHash.set(hash, []);
    byHash.get(hash).push(file);
  }

  const rows = [];
  const deleteQueue = [];
  const keepers = [];
  for (const [hash, group] of byHash) {
    const keeper = preferredName(group);
    keepers.push(keeper);
    for (const file of group) {
      if (file === keeper) {
        rows.push({
          action: 'keep',
          file,
          keptAs: keeper,
          sha1: hash,
          size: meta.get(file).size,
          notesBefore: '',
          notesAfter: '',
          duplicateNotesRemoved: '',
          percussionNotesRemoved: '',
          error: ''
        });
      } else {
        rows.push({
          action: apply ? 'delete-duplicate' : 'would-delete-duplicate',
          file,
          keptAs: keeper,
          sha1: hash,
          size: meta.get(file).size,
          notesBefore: '',
          notesAfter: '',
          duplicateNotesRemoved: '',
          percussionNotesRemoved: '',
          error: ''
        });
        deleteQueue.push(file);
      }
    }
  }

  if (apply) {
    for (const file of deleteQueue) {
      fs.unlinkSync(path.join(dir, file));
    }
  }

  const cleanSummary = {
    cleaned: 0,
    errors: 0,
    notesBefore: 0,
    notesAfter: 0,
    duplicateNotesRemoved: 0,
    percussionNotesRemoved: 0
  };

  if (clean) {
    for (const file of keepers) {
      if (!fs.existsSync(path.join(dir, file))) continue;
      const full = path.join(dir, file);
      try {
        const buf = fs.readFileSync(full);
        const result = cleanBuffer(buf);
        const tmp = `${full}.clean.tmp`;
        fs.writeFileSync(tmp, result.bytes);
        // Verify the rewritten file parses before replacing the original.
        const verify = parseMidi(fs.readFileSync(tmp));
        const verifyNotes = verify.tracks.reduce((s, t) => s + t.notes.length, 0);
        if (verifyNotes === 0) throw new Error('rewritten file has no notes');
        if (apply) {
          fs.renameSync(tmp, full);
        } else {
          fs.unlinkSync(tmp);
        }
        cleanSummary.cleaned++;
        cleanSummary.notesBefore += result.notesBefore;
        cleanSummary.notesAfter += result.notesAfter;
        cleanSummary.duplicateNotesRemoved += result.duplicateNotes;
        cleanSummary.percussionNotesRemoved += result.percussionNotes;
        rows.push({
          action: apply ? 'clean' : 'would-clean',
          file,
          keptAs: file,
          sha1: meta.get(file).hash,
          size: meta.get(file).size,
          notesBefore: result.notesBefore,
          notesAfter: result.notesAfter,
          duplicateNotesRemoved: result.duplicateNotes,
          percussionNotesRemoved: result.percussionNotes,
          error: ''
        });
      } catch (e) {
        cleanSummary.errors++;
        rows.push({
          action: 'error',
          file,
          keptAs: file,
          sha1: meta.get(file).hash,
          size: meta.get(file).size,
          notesBefore: '',
          notesAfter: '',
          duplicateNotesRemoved: '',
          percussionNotesRemoved: '',
          error: e.message || 'unparseable MIDI'
        });
      }
    }
  }

  fs.mkdirSync(reportDir, { recursive: true });
  const cols = [
    'action', 'file', 'keptAs', 'sha1', 'size', 'notesBefore', 'notesAfter',
    'duplicateNotesRemoved', 'percussionNotesRemoved', 'error'
  ];
  const csvEscape = v => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [cols.join(',')];
  for (const r of rows) lines.push(cols.map(c => csvEscape(r[c])).join(','));
  const manifest = path.join(reportDir, apply ? 'cleanup_manifest.csv' : 'cleanup_plan.csv');
  fs.writeFileSync(manifest, lines.join('\n') + '\n');

  const broken = rows.filter(r => r.action === 'error');
  if (broken.length) {
    const brokenLines = ['file,size,error'];
    for (const r of broken) brokenLines.push([r.file, r.size, r.error].map(csvEscape).join(','));
    fs.writeFileSync(path.join(reportDir, 'broken_midis.csv'), brokenLines.join('\n') + '\n');
  }

  const summary = {
    dir,
    dryRun: !apply,
    filesScanned: selected.length,
    uniqueFiles: byHash.size,
    duplicateFiles: deleteQueue.length,
    duplicatesDeleted: apply ? deleteQueue.length : 0,
    cleaned: cleanSummary.cleaned,
    cleanErrors: cleanSummary.errors,
    notesBefore: cleanSummary.notesBefore,
    notesAfter: cleanSummary.notesAfter,
    duplicateNotesRemoved: cleanSummary.duplicateNotesRemoved,
    percussionNotesRemoved: cleanSummary.percussionNotesRemoved,
    manifest
  };
  fs.writeFileSync(
    path.join(reportDir, apply ? 'cleanup_summary.json' : 'cleanup_plan_summary.json'),
    JSON.stringify(summary, null, 2)
  );
  console.log(JSON.stringify(summary, null, 2));
}

main();
