import { midiToFreq } from './math';

let audioCtx = null;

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
 * Warm acoustic kalimba tine pluck using Web Audio API (fundamental + metallic 2nd/3rd harmonics).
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

  // Fundamental resonant body tone
  const osc1 = ctx.createOscillator();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(freq, now);
  osc1.connect(master);
  osc1.start(now);
  osc1.stop(now + durationSec + 0.02);

  // Quick metallic tine attack overtone (~2.8x subtle chime, fades fast)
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
