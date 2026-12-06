import { analyzeNotesFit, extractRawMidisFromBuffer, fetchMidiBuffer } from './midiLoader';
import { IMPORTED_SONGS } from './importedCatalog';
import { BUILTIN_SONG_MIDIS } from './builtinSongMidis';

/**
 * Built-in Repertoire Catalog.
 * To add a new song:
 *   1. Drop your .mid file into /public/
 *   2. Add an entry below with tags (difficulty, style, recommended tuning family).
 *   3. Exact tuning fit & optimal key transposition are computed automatically per kalimba.
 */
export const BUILTIN_SONGS = [
  ...IMPORTED_SONGS.filter(song => song.releaseChannel !== 'queue'),
  {
    id: 'frere',
    label: 'Frère Jacques',
    hint: 'Gentle · Easy',
    url: '/songs/frere_jaques_kalimba.mid',
    tags: ['Easy', 'Folk', '17-Key', 'B-Series']
  },
  {
    id: 'tetris',
    label: 'Tetris Theme',
    hint: 'Rhythmic · Medium',
    url: '/songs/tetris_kalimba.mid',
    tags: ['Medium', 'Game', 'A Minor', 'B-Series']
  },
  {
    id: 'animal',
    label: 'Animal Crossing',
    hint: 'Pastoral · Medium',
    url: '/songs/animal_crossing_kalimba.mid',
    tags: ['Medium', 'Game', '17-Key']
  },
  {
    id: 'jurassic',
    label: 'Jurassic Park',
    hint: 'Harmonic · Double tine',
    url: '/songs/jurassic_park_kalimba_double.mid',
    tags: ['Medium', 'Film', '17-Key']
  },
  {
    id: 'telemann',
    label: 'Telemann — Harmonischer',
    hint: 'Baroque · Classical',
    url: '/songs/telemann_harmonischer_[ist_widerwaertigkeit.mid',
    tags: ['Classical', '17-Key', 'B-Series']
  },
  {
    id: 'bohemian',
    label: 'Bohemian Rhapsody',
    hint: 'Ballad · Hard',
    url: '/songs/Queen - Bohemian Rhapsody.mid',
    tags: ['Hard', 'Rock', '17-Key']
  },
  {
    id: 'pd-amazing-grace',
    label: 'Amazing Grace',
    hint: 'Folk · Traditional',
    url: '/songs/amazinggrace07.mid',
    tags: ['Easy', 'Folk', '17-Key']
  },
  {
    id: 'pd-joy-to-the-world',
    label: 'Joy to the World',
    hint: 'Carol · Traditional',
    url: '/songs/JoyToTheWorld.mid',
    tags: ['Easy', 'Folk', '17-Key']
  },
  {
    id: 'pd-wayfaring-stranger',
    label: 'Wayfaring Stranger',
    hint: 'Folk · Traditional',
    url: '/songs/wayfaring_stranger1-F96.mid',
    tags: ['Easy', 'Folk', '17-Key']
  },
  {
    id: 'pd-la-cucaracha',
    label: 'La Cucaracha',
    hint: 'Folk · Traditional',
    url: '/songs/lacucaracha2.mid',
    tags: ['Easy', 'Folk', '17-Key']
  },
  {
    id: 'pd-mary-lamb',
    label: 'Mary Had a Little Lamb',
    hint: 'Folk · Easy',
    url: '/songs/MaryLamb.mid',
    tags: ['Easy', 'Folk', '17-Key']
  },
  {
    id: 'pd-three-blind-mice',
    label: 'Three Blind Mice',
    hint: 'Folk · Easy',
    url: '/songs/three_blind_mice3-C120.mid',
    tags: ['Easy', 'Folk', '17-Key']
  },
  {
    id: 'pd-giuliani-papillon',
    label: 'Giuliani — Papillon Op. 50 No. 16',
    hint: 'Classical · 191 notes',
    url: '/songs/Giuliani_Papillon_Op50_No16.mid',
    tags: ['Classical', 'B-Series', '17-Key']
  },
  {
    id: 'pd-giuliani-allegretto',
    label: 'Giuliani — Allegretto in C',
    hint: 'Classical · 180 notes',
    url: '/songs/Giuliani_Allegretto_C.mid',
    tags: ['Classical', '17-Key']
  },
  {
    id: 'pd-carulli-prelude7',
    label: 'Carulli — Prelude No. 7',
    hint: 'Classical · 205 notes',
    url: '/songs/Carulli_Prelude7.mid',
    tags: ['Classical', '17-Key']
  },
  {
    id: 'pd-sor-op31-no6',
    label: 'Fernando Sor — Op. 31 No. 6',
    hint: 'Classical · 324 notes',
    url: '/songs/fsor-op31-no6.mid',
    tags: ['Classical', '17-Key']
  },
  {
    id: 'pd-sor-op35-no1',
    label: 'Fernando Sor — Op. 35 No. 1',
    hint: 'Classical · 174 notes',
    url: '/songs/fsor-op35-no1.mid',
    tags: ['Classical', '17-Key']
  },
  {
    id: 'pd-paganini-ghiribizzi',
    label: 'Paganini — Ghiribizzi No. 39',
    hint: 'Classical · 200 notes',
    url: '/songs/Paganini_Ghiribizzi_MS43_No39.mid',
    tags: ['Classical', '17-Key']
  },
  {
    id: 'pd-ferranti-piezas',
    label: 'Ferranti — Ocho Piezas Fáciles No. 3',
    hint: 'Classical · 203 notes',
    url: '/songs/Ferranti_Ocho_Piezas_Faciles_No3.mid',
    tags: ['Classical', '17-Key']
  },
  {
    id: 'pd-william-tell',
    label: 'Rossini — William Tell Overture',
    hint: 'Classical · 41 notes',
    url: '/songs/williamtelloverture.mid',
    tags: ['Easy', 'Classical', '17-Key']
  },
  {
    id: 'random',
    label: 'Random Jam',
    hint: 'Free Water · Instant',
    url: 'random',
    tags: ['Easy', 'All Tunings']
  }
].map(song => (
  song.midis || !BUILTIN_SONG_MIDIS[song.url]
    ? song
    : { ...song, midis: BUILTIN_SONG_MIDIS[song.url] }
));

export const CATALOG_FILTER_TAGS = [
  'All',
  'Fits My Kalimba',
  'Easy',
  'Classical',
  'Folk',
  'Game',
  'A Minor',
  '17-Key',
  'Beta'
];

// Cache raw MIDI note lists per URL so switching kalimbas recalculates fit instantaneously
const rawMidiCache = new Map();

export function getSyncSongFitForLanes(song, lanes) {
  if (!song || !lanes || lanes.length === 0) return null;
  if (song.url === 'random') {
    return { bestShift: 0, exactPct: 100, missingNotes: [], fitTier: 'exact', fitLabel: 'Exact fit' };
  }
  if (Array.isArray(song.midis) && song.midis.length > 0) {
    return analyzeNotesFit(song.midis, lanes);
  }
  const cached = rawMidiCache.get(song.url);
  if (cached) {
    return analyzeNotesFit(cached, lanes);
  }
  return null;
}

export async function getSongFitForLanes(song, lanes) {
  if (!song || !lanes || lanes.length === 0) return null;
  const syncFit = getSyncSongFitForLanes(song, lanes);
  if (syncFit) return syncFit;

  let rawMidis = rawMidiCache.get(song.url);
  if (!rawMidis) {
    try {
      const buf = await fetchMidiBuffer(song.url);
      rawMidis = extractRawMidisFromBuffer(buf);
      rawMidiCache.set(song.url, rawMidis);
    } catch {
      return null;
    }
  }
  return analyzeNotesFit(rawMidis, lanes);
}
