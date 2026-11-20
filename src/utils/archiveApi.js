// Archive.org Public Domain MIDI Search & Resolution Utility

const FALLBACK_ARCHIVE_SONGS = [
  { id: 'arch-251GospelSongs', identifier: '251GospelSongs', title: '251 Gospel & Traditional Songs', artist: 'Archive.org MIDI Collection', url: null },
  { id: 'arch-sound_canvas_midi_collection', identifier: 'sound_canvas_midi_collection', title: 'Sound Canvas MIDI Collection', artist: 'Public Domain Archive', url: null },
  { id: 'arch-111201_202101', identifier: '111201_202101', title: 'Crystal Ball Circus', artist: 'Darrel Clark', url: null }
];

export async function searchArchiveMidis(query = '') {
  const trimmed = query.trim();
  const qExpr = trimmed
    ? `${encodeURIComponent(trimmed)}+AND+mediatype:audio+AND+format:%22MIDI%22`
    : `mediatype:audio+AND+format:%22MIDI%22+AND+(piano+OR+classical+OR+folk)`;

  try {
    const apiUrl = `https://archive.org/advancedsearch.php?q=${qExpr}&fl[]=identifier,title,creator,publicdate&sort[]=downloads+desc&rows=15&output=json`;
    const res = await fetch(apiUrl);
    if (!res.ok) throw new Error(`Archive API HTTP ${res.status}`);
    const data = await res.json();

    const docs = data?.response?.docs || [];
    if (docs.length === 0) {
      return FALLBACK_ARCHIVE_SONGS.filter(s =>
        !trimmed ||
        s.title.toLowerCase().includes(trimmed.toLowerCase()) ||
        s.artist.toLowerCase().includes(trimmed.toLowerCase())
      );
    }

    return docs.map(doc => ({
      id: `arch-${doc.identifier}`,
      identifier: doc.identifier,
      title: Array.isArray(doc.title) ? doc.title[0] : (doc.title || doc.identifier),
      artist: Array.isArray(doc.creator) ? doc.creator.join(', ') : (doc.creator || 'Public Domain Archive'),
      url: null // Resolved dynamically via metadata API on play click
    }));
  } catch (err) {
    console.warn('Archive.org search error, returning fallback library:', err);
    return FALLBACK_ARCHIVE_SONGS.filter(s =>
      !trimmed ||
      s.title.toLowerCase().includes(trimmed.toLowerCase()) ||
      s.artist.toLowerCase().includes(trimmed.toLowerCase())
    );
  }
}

// Dynamically resolve exact .mid filename from Archive.org metadata API
export async function getArchiveMidiUrl(item) {
  if (item.url) return item.url;

  const identifier = item.identifier || item.id?.replace('arch-', '');
  if (!identifier) throw new Error('Missing Archive identifier');

  try {
    const metaRes = await fetch(`https://archive.org/metadata/${encodeURIComponent(identifier)}/files`);
    if (metaRes.ok) {
      const data = await metaRes.json();
      const files = data?.result || [];

      const midiFile = files.find(f =>
        (f.name && (f.name.toLowerCase().endsWith('.mid') || f.name.toLowerCase().endsWith('.midi'))) ||
        (f.format && f.format.toLowerCase().includes('midi'))
      );

      if (midiFile && midiFile.name) {
        const encodedPath = midiFile.name
          .split('/')
          .map(seg => encodeURIComponent(seg))
          .join('/');
        return `https://archive.org/download/${encodeURIComponent(identifier)}/${encodedPath}`;
      }
    }
  } catch (err) {
    console.warn('Metadata file resolution failed, trying direct item URL fallback:', err);
  }

  return `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURIComponent(identifier)}.mid`;
}
