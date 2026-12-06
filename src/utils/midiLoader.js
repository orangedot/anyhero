import * as midiPkg from '@tonejs/midi';
import { v4 as uuidv4 } from 'uuid';

const Midi = midiPkg.Midi || midiPkg.default?.Midi;

const PITCH_CLASS_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const ACOUSTIC_COLORS = ['#4fa39b', '#e0a526', '#df644d', '#7b96c9', '#a785b0', '#c78d6b'];
const TRANSPOSITION_SHIFTS = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6];

function pitchClass(midi) {
  return ((Math.round(midi) % 12) + 12) % 12;
}

/**
 * Evaluate all 12 semitone transpositions (-6..+6) against the active kalimba's pitch classes.
 * Returns the optimal shift, exact fit percentage, missing pitch-class names, and fit badge label.
 */
export function analyzeNotesFit(rawMidis, lanes) {
  if (!rawMidis || rawMidis.length === 0 || !lanes || lanes.length === 0) {
    return {
      bestShift: 0,
      exactPct: 100,
      missingNotes: [],
      fitTier: 'exact',
      fitLabel: 'Exact fit'
    };
  }

  const lanePitchClasses = new Set(lanes.map(l => pitchClass(l.midi)));
  let bestShift = 0;
  let bestMatches = -1;
  let bestMissingSet = new Set();

  for (const shift of TRANSPOSITION_SHIFTS) {
    let matches = 0;
    const missing = new Set();
    for (let i = 0; i < rawMidis.length; i++) {
      const pc = pitchClass(rawMidis[i] + shift);
      if (lanePitchClasses.has(pc)) {
        matches++;
      } else {
        missing.add(pc);
      }
    }
    if (matches > bestMatches) {
      bestMatches = matches;
      bestShift = shift;
      bestMissingSet = missing;
    }
  }

  const exactPct = Math.round((bestMatches / rawMidis.length) * 100);
  const missingNotes = Array.from(bestMissingSet)
    .sort((a, b) => a - b)
    .map(pc => PITCH_CLASS_NAMES[pc]);

  let fitTier = 'adapted';
  let fitLabel = `Adapted · ${exactPct}%`;
  if (exactPct >= 95) {
    fitTier = 'exact';
    fitLabel = bestShift === 0
      ? 'Exact fit'
      : `Fits (${bestShift > 0 ? '+' : ''}${bestShift}st)`;
  } else if (exactPct >= 75) {
    fitTier = 'good';
    fitLabel = `${exactPct}% fit`;
  }

  return {
    bestShift,
    exactPct,
    missingNotes,
    fitTier,
    fitLabel
  };
}

/**
 * Map a single shifted MIDI pitch to the best available lane:
 * 1) Fold out-of-range notes by octaves (±12) into the instrument's physical range.
 * 2) Prefer exact pitch-class match (closest octave).
 * 3) Fall back to nearest semitone only when that pitch class is absent on the instrument.
 */
function mapMidiToLane(midi, lanes, minLaneMidi, maxLaneMidi) {
  let folded = midi;
  while (folded < minLaneMidi - 2 && folded + 12 <= maxLaneMidi + 4) folded += 12;
  while (folded > maxLaneMidi + 2 && folded - 12 >= minLaneMidi - 4) folded -= 12;

  const targetPc = pitchClass(folded);
  let bestExactLane = null;
  let bestExactDist = Infinity;

  for (let i = 0; i < lanes.length; i++) {
    if (pitchClass(lanes[i].midi) === targetPc) {
      const dist = Math.abs(lanes[i].midi - folded);
      if (dist < bestExactDist) {
        bestExactDist = dist;
        bestExactLane = lanes[i];
      }
    }
  }

  if (bestExactLane) return bestExactLane;

  let bestLane = lanes[0];
  let minDiff = Math.abs(lanes[0].midi - folded);
  for (let i = 1; i < lanes.length; i++) {
    const diff = Math.abs(lanes[i].midi - folded);
    if (diff < minDiff) {
      minDiff = diff;
      bestLane = lanes[i];
    }
  }
  return bestLane;
}

/**
 * Some .mid files are RIFF/RMID containers. The SMF payload starts at the
 * embedded MThd chunk; @tonejs/midi only understands the bare SMF.
 */
function toSmfBuffer(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const isRiff = bytes.length >= 12
    && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
  if (!isRiff) return arrayBuffer;
  for (let i = 12; i + 4 <= bytes.length; i++) {
    if (bytes[i] === 0x4d && bytes[i + 1] === 0x54 && bytes[i + 2] === 0x68 && bytes[i + 3] === 0x64) {
      return arrayBuffer.slice(i);
    }
  }
  return arrayBuffer;
}

/**
 * Collect the musical note stream: drop GM percussion (channel 9, which the app
 * cannot play as tines) and collapse duplicated (pitch, onset) events from
 * doubled tracks. Without this, one piano roll becomes two required plucks.
 */
function collectMusicalNotes(midi) {
  const seen = new Set();
  const notes = [];
  midi.tracks.forEach(track => {
    if (track.channel === 9) return;
    track.notes.forEach(note => {
      const key = `${note.midi}@${Math.round(note.time * 50)}`;
      if (seen.has(key)) return;
      seen.add(key);
      notes.push(note);
    });
  });
  return notes;
}

export function extractRawMidisFromBuffer(arrayBuffer) {
  const midi = new Midi(toSmfBuffer(arrayBuffer));
  return collectMusicalNotes(midi).map(note => note.midi);
}

export function parseMidiArrayBuffer(arrayBuffer, lanes, { autoTranspose = true } = {}) {
  if (!lanes || lanes.length === 0) {
    return { notes: [], duration: 0, fit: analyzeNotesFit([], []) };
  }

  const midi = new Midi(toSmfBuffer(arrayBuffer));
  const musicalNotes = collectMusicalNotes(midi);
  const rawMidis = musicalNotes.map(note => note.midi);

  const fit = analyzeNotesFit(rawMidis, lanes);
  const shift = autoTranspose ? fit.bestShift : 0;

  const laneMidis = lanes.map(l => l.midi);
  const minLaneMidi = Math.min(...laneMidis);
  const maxLaneMidi = Math.max(...laneMidis);

  const notes = [];
  let lastNoteTime = 0;
  const NOTE_LEAD_IN = 0.35; // small visual lead after the 3-2-1 countdown
  const NOTE_TAIL = 1.0;     // let the final note fall/hit, then finish

  musicalNotes.forEach(note => {
    const bestLane = mapMidiToLane(note.midi + shift, lanes, minLaneMidi, maxLaneMidi);

    notes.push({
      id: uuidv4(),
      laneIndex: bestLane.laneIndex,
      midi: bestLane.midi,
      time: note.time + NOTE_LEAD_IN,
      duration: note.duration,
      color: ACOUSTIC_COLORS[bestLane.laneIndex % ACOUSTIC_COLORS.length]
    });

    if (note.time > lastNoteTime) lastNoteTime = note.time;
  });

  notes.sort((a, b) => a.time - b.time);

  return { notes, duration: lastNoteTime + NOTE_LEAD_IN + NOTE_TAIL, fit };
}

export async function readValidMidiBuffer(response) {
  if (!response || !response.ok) return null;
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/html') || contentType.includes('application/json')) {
    return null;
  }
  const buffer = await response.arrayBuffer();
  if (!buffer || buffer.byteLength < 14) return null;
  const bytes = new Uint8Array(buffer, 0, 4);
  const isMThd = bytes[0] === 0x4d && bytes[1] === 0x54 && bytes[2] === 0x68 && bytes[3] === 0x64;
  const isRiff = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
  return isMThd || isRiff ? buffer : null;
}

const MIDI_CACHE_NAME = 'anyhero-midi-v1';
const midiBufferCache = new Map();
const inFlightMidiFetches = new Map();

function normalizeMidiRequestUrl(url) {
  if (!url || url.startsWith('http')) return url;
  try {
    return encodeURI(decodeURI(url));
  } catch {
    return encodeURI(url);
  }
}

async function readCachedMidiBuffer(cacheKey) {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(MIDI_CACHE_NAME);
    const match = await cache.match(cacheKey);
    if (!match) return null;
    return await readValidMidiBuffer(match);
  } catch {
    return null;
  }
}

async function writeCachedMidiBuffer(cacheKey, arrayBuffer) {
  if (typeof caches === 'undefined' || !arrayBuffer) return;
  try {
    const cache = await caches.open(MIDI_CACHE_NAME);
    const res = new Response(arrayBuffer.slice(0), {
      status: 200,
      headers: { 'Content-Type': 'audio/midi' }
    });
    await cache.put(cacheKey, res);
  } catch {
    return;
  }
}

async function downloadMidiBuffer(url) {
  let arrayBuffer = null;

  if (url.startsWith('/') || url.startsWith('./') || !url.startsWith('http')) {
    const requestUrl = normalizeMidiRequestUrl(url);
    const response = await fetch(requestUrl);
    arrayBuffer = await readValidMidiBuffer(response);
    if (!arrayBuffer) throw new Error(`Local MIDI invalid or unavailable (${response.status})`);
  } else {
    try {
      const workerProxyUrl = `/api/proxy-midi?url=${encodeURIComponent(url)}`;
      arrayBuffer = await readValidMidiBuffer(await fetch(workerProxyUrl));
    } catch (e) {
      console.warn('Worker proxy unavailable:', e);
    }

    if (!arrayBuffer) {
      try {
        const publicProxy = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
        arrayBuffer = await readValidMidiBuffer(await fetch(publicProxy));
      } catch (e2) {
        console.warn('Public proxy unavailable:', e2);
      }
    }

    if (!arrayBuffer) {
      try {
        arrayBuffer = await readValidMidiBuffer(await fetch(url));
      } catch (e3) {
        console.warn('Direct fetch unavailable:', e3);
      }
    }
  }

  if (!arrayBuffer) {
    throw new Error('Unable to download a valid MIDI track.');
  }
  return arrayBuffer;
}

export async function fetchMidiBuffer(url) {
  const cacheKey = normalizeMidiRequestUrl(url);
  const memHit = midiBufferCache.get(cacheKey);
  if (memHit) return memHit.slice(0);

  if (inFlightMidiFetches.has(cacheKey)) {
    const buf = await inFlightMidiFetches.get(cacheKey);
    return buf.slice(0);
  }

  const task = (async () => {
    const diskHit = await readCachedMidiBuffer(cacheKey);
    if (diskHit) {
      midiBufferCache.set(cacheKey, diskHit);
      return diskHit;
    }
    const fresh = await downloadMidiBuffer(url);
    midiBufferCache.set(cacheKey, fresh);
    await writeCachedMidiBuffer(cacheKey, fresh);
    return fresh;
  })();

  inFlightMidiFetches.set(cacheKey, task);
  try {
    const buf = await task;
    return buf.slice(0);
  } finally {
    inFlightMidiFetches.delete(cacheKey);
  }
}

export async function loadMidiSong(url, lanes, options = {}) {
  const arrayBuffer = await fetchMidiBuffer(url);
  return parseMidiArrayBuffer(arrayBuffer, lanes, options);
}
