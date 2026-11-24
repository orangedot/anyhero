#!/usr/bin/env node
/**
 * Write launch/beta release manifests from the shipped catalog.
 * Useful for QA and for tracking what is actually exposed in the app.
 *
 * Usage: node scripts/build_release_manifests.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { IMPORTED_SONGS } from '../src/utils/importedCatalog.js';

const REPORT_DIR = path.resolve('reports');
const columns = [
  'file', 'label', 'releaseChannel', 'difficulty', 'difficultyScore',
  'maxPolyphony', 'playability', 'url'
];

function csvEscape(value) {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

fs.mkdirSync(REPORT_DIR, { recursive: true });

for (const channel of ['launch', 'beta']) {
  const songs = IMPORTED_SONGS.filter(song => song.releaseChannel === channel);
  const lines = [columns.join(',')];
  for (const song of songs) {
    const file = decodeURIComponent(song.url.split('/').pop());
    lines.push(columns.map(key => csvEscape(key === 'file' ? file : song[key])).join(','));
  }
  const out = path.join(REPORT_DIR, `${channel}_manifest.csv`);
  fs.writeFileSync(out, lines.join('\n') + '\n');
  console.log(`${channel}: ${songs.length} songs -> ${path.relative(process.cwd(), out)}`);
}
