/**
 * Shared playback-speed presets for the menu, HUD and pause sheet.
 *
 * `midiSpeed` scales song time after the countdown. `value` scales the
 * falling-note travel so the visual speed matches the audio.
 */
export const SPEEDS = [
  { value: 5, midiSpeed: 0.35, label: '0.35×', hint: 'Learn' },
  { value: 7, midiSpeed: 0.55, label: '0.55×', hint: 'Slow' },
  { value: 10, midiSpeed: 1, label: '1×', hint: 'Normal' },
  { value: 14, midiSpeed: 1.15, label: '1.15×', hint: 'Fast' },
  { value: 18, midiSpeed: 1.3, label: '1.3×', hint: 'Pro' }
];

export function speedPreset(midiSpeed) {
  return SPEEDS.reduce((nearest, preset) => (
    Math.abs(preset.midiSpeed - midiSpeed) < Math.abs(nearest.midiSpeed - midiSpeed)
      ? preset
      : nearest
  ), SPEEDS[2]);
}

export function speedLabel(midiSpeed) {
  return speedPreset(midiSpeed).label;
}
