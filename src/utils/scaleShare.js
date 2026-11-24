import { SCALES } from './scales';

const NOTE_OFFSETS = {
  C: 0,
  'C#': 1,
  DB: 1,
  D: 2,
  'D#': 3,
  EB: 3,
  E: 4,
  F: 5,
  'F#': 6,
  GB: 6,
  G: 7,
  'G#': 8,
  AB: 8,
  A: 9,
  'A#': 10,
  BB: 10,
  B: 11
};

const PRESET_SLUGS = {
  'hokema-b9': 'b9_am',
  'b9': 'b9_am',
  'b9-am': 'b9_am',
  'hokema-b5': 'hokema_b5',
  'b5': 'hokema_b5',
  'hokema-b7': 'hokema_b7',
  'b7': 'hokema_b7',
  'hokema-b11': 'hokema_b11',
  'b11': 'hokema_b11',
  'hokema-b15': 'hokema_b15',
  'b15': 'hokema_b15',
  'hokema-b17': 'hokema_b17',
  'b17': 'hokema_b17',
  'hokema-b17-mini': 'hokema_b17_mini',
  'hokema-twin': 'hokema_twin',
  'sansula-basic': 'sansula_basic',
  'sansula-melody': 'sansula_melody',
  'standard-17': 'generic_17_c',
  'generic-17-c': 'generic_17_c',
  'custom': 'custom'
};

export function parseNoteToMidi(rawNote) {
  const cleaned = String(rawNote || '').trim();
  const match = cleaned.match(/^([A-Ga-g])([#bB]?)(-?\d)$/);
  if (!match) return null;
  const letter = match[1].toUpperCase();
  const accidental = match[2] === 'b' || match[2] === 'B' ? 'B' : match[2];
  const octave = parseInt(match[3], 10);
  const offset = NOTE_OFFSETS[`${letter}${accidental}`];
  if (offset === undefined || Number.isNaN(octave)) return null;
  const midi = (octave + 1) * 12 + offset;
  const displayNote = `${letter}${match[2] === 'B' ? 'b' : match[2]}${octave}`;
  return { midi, note: displayNote };
}

export function resolvePresetSlug(slug) {
  const norm = String(slug || '').trim().toLowerCase();
  if (!norm) return null;
  if (PRESET_SLUGS[norm]) return PRESET_SLUGS[norm];
  const underscore = norm.replace(/-/g, '_');
  if (SCALES[underscore]) return underscore;
  if (SCALES[norm]) return norm;
  return null;
}

export function getPresetSlug(scaleId) {
  if (scaleId === 'b9_am') return 'hokema-b9';
  return String(scaleId || 'hokema-b9').replace(/_/g, '-');
}

export function applyScaleFromUrl(tunerStoreApi) {
  if (typeof window === 'undefined' || !window.location?.search) return;
  const params = new URLSearchParams(window.location.search);
  const scaleParam = params.get('scale');
  const nameParam = params.get('name');
  const presetParam = params.get('preset');

  if (scaleParam) {
    const parsedNotes = scaleParam
      .split(',')
      .map((token, idx) => {
        const parsed = parseNoteToMidi(token);
        if (!parsed) return null;
        return {
          id: `shared_${parsed.midi}_${idx}`,
          note: parsed.note,
          midi: parsed.midi
        };
      })
      .filter(Boolean);

    if (parsedNotes.length > 0) {
      const state = tunerStoreApi.getState();
      state.setCustomNotes(parsedNotes);
      if (nameParam && nameParam.trim()) {
        const cleanName = nameParam.trim();
        const existing = (state.savedInstruments || []).find(
          (inst) => inst.label.toLowerCase() === cleanName.toLowerCase()
        );
        if (existing) {
          state.setScale(existing.id);
        } else {
          const customId = `shared_${Date.now()}`;
          tunerStoreApi.setState((prev) => ({
            savedInstruments: [
              {
                id: customId,
                label: cleanName,
                category: 'My Instruments',
                notes: parsedNotes
              },
              ...(prev.savedInstruments || [])
            ],
            currentScaleId: customId
          }));
        }
      } else {
        state.setScale('custom');
      }
      return;
    }
  }

  if (presetParam) {
    const matchedId = resolvePresetSlug(presetParam);
    if (matchedId) {
      tunerStoreApi.getState().setScale(matchedId);
    }
  }
}

export function buildScaleShareUrl({ currentScaleId, activeScaleMeta, lanes }) {
  const base = 'https://anyhero.org/';
  if (SCALES[currentScaleId] && currentScaleId !== 'custom') {
    return `${base}?preset=${encodeURIComponent(getPresetSlug(currentScaleId))}`;
  }
  const notesList = (lanes || []).map((l) => l.note).filter(Boolean);
  if (notesList.length === 0) return base;
  const params = new URLSearchParams();
  params.set('scale', notesList.join(','));
  if (activeScaleMeta?.label && currentScaleId !== 'custom') {
    params.set('name', activeScaleMeta.label);
  }
  return `${base}?${params.toString()}`;
}
