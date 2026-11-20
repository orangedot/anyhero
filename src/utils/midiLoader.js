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

async function readValidMidiBuffer(response) {
  if (!response || !response.ok) return null;
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/html') || contentType.includes('application/json')) {
    return null;
  }
  const buffer = await response.arrayBuffer();
  if (!buffer || buffer.byteLength < 14) return null;
  const bytes = new Uint8Array(buffer, 0, 4);
  // Standard MIDI files start with ASCII "MThd" (0x4D 0x54 0x68 0x64) or RIFF RMID ("RIFF")
  const isMThd = bytes[0] === 0x4d && bytes[1] === 0x54 && bytes[2] === 0x68 && bytes[3] === 0x64;
  const isRiff = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
  return isMThd || isRiff ? buffer : null;
}

export async function loadMidiSong(url, lanes) {
  let arrayBuffer = null;

  // 1. If it's a local static file (starts with '/' or relative), fetch directly
  if (url.startsWith('/') || url.startsWith('./') || !url.startsWith('http')) {
    const response = await fetch(url);
    arrayBuffer = await readValidMidiBuffer(response);
    if (!arrayBuffer) throw new Error(`Local MIDI invalid or unavailable (${response.status})`);
  } else {
    // 2. For external URLs (e.g. Archive.org), try our Cloudflare Worker proxy first (/api/proxy-midi)
    try {
      const workerProxyUrl = `/api/proxy-midi?url=${encodeURIComponent(url)}`;
      arrayBuffer = await readValidMidiBuffer(await fetch(workerProxyUrl));
    } catch (e) {
      console.warn('Worker proxy unavailable:', e);
    }

    // 3. Fallback to public CORS proxy
    if (!arrayBuffer) {
      try {
        const publicProxy = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
        arrayBuffer = await readValidMidiBuffer(await fetch(publicProxy));
      } catch (e2) {
        console.warn('Public proxy unavailable:', e2);
      }
    }

    // 4. Direct fetch attempt as last resort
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

  return parseMidiArrayBuffer(arrayBuffer, lanes);
}
