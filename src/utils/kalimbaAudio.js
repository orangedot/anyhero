import { midiToFreq } from './math';

let audioCtx = null;
let previewTimers = [];

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Warm acoustic kalimba tine pluck using Web Audio API (fundamental + metallic overtone).
 */
export function playKalimbaNote(midi, durationSec = 1.1) {
  const ctx = getAudioContext();
  if (!ctx || !Number.isFinite(midi)) return;

  const now = ctx.currentTime;
  const freq = midiToFreq(midi);

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.001, now);
  master.gain.linearRampToValueAtTime(0.24, now + 0.008);
  master.gain.exponentialRampToValueAtTime(0.0008, now + durationSec);
  master.connect(ctx.destination);

  const osc1 = ctx.createOscillator();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(freq, now);
  osc1.connect(master);
  osc1.start(now);
  osc1.stop(now + durationSec + 0.02);

  const overtoneGain = ctx.createGain();
  overtoneGain.gain.setValueAtTime(0.06, now);
  overtoneGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.14);
  overtoneGain.connect(ctx.destination);

  const osc2 = ctx.createOscillator();
  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(freq * 2, now);
  osc2.connect(overtoneGain);
  osc2.start(now);
  osc2.stop(now + 0.16);
}

export function stopSongPreview() {
  previewTimers.forEach(t => clearTimeout(t));
  previewTimers = [];
}

/**
 * Play a short acoustic preview (~8.5s) of mapped notes through the kalimba synth.
 */
export function playSongPreview(notes, { maxSeconds = 8.5, onEnd } = {}) {
  stopSongPreview();
  if (!notes || notes.length === 0) {
    if (onEnd) onEnd();
    return;
  }

  const sorted = [...notes].sort((a, b) => a.time - b.time);
  const startOffset = sorted[0].time;
  const excerpt = sorted.filter(n => n.time - startOffset <= maxSeconds);

  let lastMs = 0;
  excerpt.forEach((n) => {
    const delayMs = Math.max(0, Math.round((n.time - startOffset) * 1000));
    if (delayMs > lastMs) lastMs = delayMs;
    const t = setTimeout(() => {
      playKalimbaNote(n.midi, Math.min(1.2, Math.max(0.55, n.duration || 0.75)));
    }, delayMs);
    previewTimers.push(t);
  });

  const endTimer = setTimeout(() => {
    stopSongPreview();
    if (onEnd) onEnd();
  }, lastMs + 900);
  previewTimers.push(endTimer);
}
