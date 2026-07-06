import { Midi } from '@tonejs/midi';
import { v4 as uuidv4 } from 'uuid';

export async function loadMidiSong(url, lanes) {
  if (!lanes || lanes.length === 0) {
    return { notes: [], duration: 0 };
  }

  const response = await fetch(url);
  const arrayBuffer = await response.arrayBuffer();
  const midi = new Midi(arrayBuffer);
  
  const notes = [];
  let duration = 0;
  
  midi.tracks.forEach(track => {
    track.notes.forEach(note => {
      // Find matching lane based on note.midi
      // If the note doesn't match any lane directly, map it to the closest lane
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
