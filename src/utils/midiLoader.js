import { Midi } from '@tonejs/midi';
import { v4 as uuidv4 } from 'uuid';

export function parseMidiArrayBuffer(arrayBuffer, lanes) {
  if (!lanes || lanes.length === 0) {
    return { notes: [], duration: 0 };
  }

  const midi = new Midi(arrayBuffer);
  const notes = [];
  let duration = 0;
  
  midi.tracks.forEach(track => {
    track.notes.forEach(note => {
      let bestLane = lanes[0];
      let minDiff = Math.abs(lanes[0].midi - note.midi);
      for (let i = 1; i < lanes.length; i++) {
        const diff = Math.abs(lanes[i].midi - note.midi);
        if (diff < minDiff) {
          minDiff = diff;
          bestLane = lanes[i];
        }
      }
      
      notes.push({
        id: uuidv4(),
        laneIndex: bestLane.laneIndex,
        midi: bestLane.midi,
        time: note.time + 2.0, // 2s buffer for countdown
        duration: note.duration,
        color: `hsl(${(bestLane.midi * 35) % 360}, 85%, 60%)`
      });
      
      if (note.time + note.duration > duration) {
        duration = note.time + note.duration;
      }
    });
  });
  
  notes.sort((a, b) => a.time - b.time);
  
  return { notes, duration: duration + 4 };
}

export async function loadMidiSong(url, lanes) {
  let response;

  // 1. If it's a local static file (starts with '/' or relative), fetch directly
  if (url.startsWith('/') || url.startsWith('./') || !url.startsWith('http')) {
    response = await fetch(url);
    if (!response.ok) throw new Error(`Local fetch failed: HTTP ${response.status}`);
  } else {
    // 2. For external URLs (e.g. Archive.org), try our Cloudflare Worker proxy first (/api/proxy-midi)
    try {
      const workerProxyUrl = `/api/proxy-midi?url=${encodeURIComponent(url)}`;
      response = await fetch(workerProxyUrl);
      if (!response.ok) throw new Error(`Worker proxy HTTP ${response.status}`);
    } catch (e) {
      console.warn("Worker proxy unavailable, trying fallback public CORS proxy...", e);
      // 3. Fallback to public CORS proxy
      try {
        const publicProxy = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
        response = await fetch(publicProxy);
        if (!response.ok) throw new Error(`Public proxy HTTP ${response.status}`);
      } catch (e2) {
        // 4. Direct fetch attempt as last resort
        response = await fetch(url);
      }
    }
  }

  if (!response || !response.ok) {
    throw new Error("Unable to download MIDI track.");
  }

  const arrayBuffer = await response.arrayBuffer();
  return parseMidiArrayBuffer(arrayBuffer, lanes);
}
