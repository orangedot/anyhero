// Archive.org Public Domain MIDI Search & Resolution Utility

const CURATED_ARCHIVE_SONGS = [
  { id: 'arch-greensleeves', title: '🍃 Greensleeves (Traditional)', artist: 'Public Domain', identifier: 'GreensleevesMidi', url: 'https://archive.org/download/GreensleevesMidi/Greensleeves.mid' },
  { id: 'arch-canon', title: '🎻 Canon in D (Pachelbel)', artist: 'Johann Pachelbel', identifier: 'PachelbelCanonInDMidi', url: 'https://archive.org/download/PachelbelCanonInDMidi/Canon_in_D.mid' },
  { id: 'arch-moonlight', title: '🌙 Moonlight Sonata (Beethoven)', artist: 'L.V. Beethoven', identifier: 'MoonlightSonataMidi', url: 'https://archive.org/download/MoonlightSonataMidi/Moonlight_Sonata.mid' },
  { id: 'arch-claire', title: '✨ Clair de Lune (Debussy)', artist: 'Claude Debussy', identifier: 'ClairDeLuneDebussyMidi', url: 'https://archive.org/download/ClairDeLuneDebussyMidi/Clair_de_Lune.mid' },
  { id: 'arch-fur-elise', title: '🎹 Für Elise (Beethoven)', artist: 'L.V. Beethoven', identifier: 'FurEliseMidi', url: 'https://archive.org/download/FurEliseMidi/Fur_Elise.mid' }
];

export async function searchArchiveMidis(query = '') {
  if (!query || query.trim().length === 0) {
    return CURATED_ARCHIVE_SONGS;
  }

  try {
    const cleanQuery = encodeURIComponent(query.trim());
    const apiUrl = `https://archive.org/advancedsearch.php?q=${cleanQuery}+AND+mediatype:audio+AND+format:MIDI&fl[]=identifier,title,creator,publicdate&sort[]=downloads+desc&rows=15&output=json`;

    const res = await fetch(apiUrl);
    if (!res.ok) throw new Error(`Archive API HTTP ${res.status}`);
    const data = await res.json();

    const docs = data?.response?.docs || [];
    if (docs.length === 0) {
      return CURATED_ARCHIVE_SONGS.filter(s => 
        s.title.toLowerCase().includes(query.toLowerCase()) || 
        s.artist.toLowerCase().includes(query.toLowerCase())
      );
    }

    return docs.map(doc => ({
      id: `arch-${doc.identifier}`,
      identifier: doc.identifier,
      title: doc.title || doc.identifier,
      artist: doc.creator || 'Public Domain Archive',
      url: null // Resolved dynamically on play click
    }));
  } catch (err) {
    console.warn("Archive.org search error, returning curated library:", err);
    return CURATED_ARCHIVE_SONGS.filter(s => 
      s.title.toLowerCase().includes(query.toLowerCase())
    );
  }
}

// Dynamically resolve exact .mid filename from Archive.org metadata API
export async function getArchiveMidiUrl(item) {
  if (item.url) return item.url; // Already resolved curated URL

  const identifier = item.identifier || item.id?.replace('arch-', '');
  if (!identifier) throw new Error('Missing Archive identifier');

  try {
    const metaRes = await fetch(`https://archive.org/metadata/${identifier}/files`);
    if (metaRes.ok) {
      const data = await metaRes.json();
      const files = data?.result || [];
      
      // Find first .mid or .midi file in archive metadata
      const midiFile = files.find(f => 
        (f.name && (f.name.toLowerCase().endsWith('.mid') || f.name.toLowerCase().endsWith('.midi'))) ||
        (f.format && f.format.toLowerCase().includes('midi'))
      );

      if (midiFile && midiFile.name) {
        return `https://archive.org/download/${identifier}/${encodeURIComponent(midiFile.name)}`;
      }
    }
  } catch (err) {
    console.warn("Metadata file resolution failed, trying direct item URL fallback:", err);
  }

  // Fallback guess
  return `https://archive.org/download/${identifier}/${identifier}.mid`;
}
