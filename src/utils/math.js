export const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const freqToMidi = (f) => Math.round(69 + 12 * Math.log2(f / 440));

// Calculate cents difference between two frequencies
export const getCentsDiff = (targetFreq, actualFreq) => {
  return 1200 * Math.log2(actualFreq / targetFreq);
};

// Check if a timestamp is within a hit window
// windowMs: tolerance in ms (e.g., 100ms)
export const isHit = (targetTime, currentTime, windowMs = 100) => {
  const diff = Math.abs(targetTime - currentTime) * 1000; // convert s to ms
  return diff <= windowMs;
};

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const midiToNoteName = (midi) => {
  if (midi < 0 || isNaN(midi)) return '-';
  const noteIndex = midi % 12;
  const octave = Math.floor(midi / 12) - 1;
  return NOTE_NAMES[noteIndex] + octave;
};