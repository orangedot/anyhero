import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import useGameStore from '../store/gameStore';
import useTunerStore from '../store/tunerStore';
import { freqToMidi } from '../utils/math';
import { playKalimbaNote } from '../utils/kalimbaAudio';

// How forgiving is the game?
const PERFECT_WINDOW = 0.08; // 80ms
const GOOD_WINDOW = 0.15;    // 150ms

export function useGameLoop() {
  const activeFreqs = useGameStore((s) => s.activeFreqs || []);
  const demoMode = useGameStore((s) => s.demoMode);
  const { gameState, currentSong, songTime, actions } = useGameStore();
  const lanes = useTunerStore((s) => s.getActiveLanes());

  // Track the last clock time each MIDI note was active
  const lastDetectedRef = useRef({});

  useFrame((state, delta) => {
    if (gameState !== 'playing') return;

    // Clip large frame jumps (e.g. from tab backgrounding suspends)
    if (delta > 0.1) return;

    // 1. Advance Time
    actions.updateTime(delta);

    const currentTime = state.clock.getElapsedTime();
    const activeLanesMidis = new Set(lanes.map(l => l.midi));

    // Demo Mode: auto-play falling notes with audio + visual tine hits
    if (demoMode && currentSong?.notes) {
      const hitNotesSet = useGameStore.getState().hitNotes;
      for (let i = 0; i < currentSong.notes.length; i++) {
        const note = currentSong.notes[i];
        if (!hitNotesSet.has(note.id) && note.time <= songTime && note.time > songTime - 0.12) {
          playKalimbaNote(note.midi, Math.min(1.4, Math.max(0.55, note.duration || 0.7)));
          lastDetectedRef.current[note.midi] = currentTime;
          actions.registerHit(note.id, 'perfect');
        }
      }
    }

    // 2. Process current frame's mic frequencies
    if (!demoMode && activeFreqs && activeFreqs.length > 0) {
      activeFreqs.forEach(freq => {
        const midi = freqToMidi(freq);
        if (activeLanesMidis.has(midi)) {
          lastDetectedRef.current[midi] = currentTime;
        }
      });
    }

    // 3. Determine which notes are still in their "hold" window
    const NOTE_HOLD_TIME = 0.22; // 220ms hold window for visual stabilization
    const detectedMidis = [];

    Object.keys(lastDetectedRef.current).forEach(midiStr => {
      const midi = parseInt(midiStr, 10);
      const lastTime = lastDetectedRef.current[midi];
      if (currentTime - lastTime < NOTE_HOLD_TIME) {
        detectedMidis.push(midi);
      }
    });

    // 4. Update store state
    useGameStore.setState({
      playedMidis: detectedMidis,
      playedMidi: detectedMidis[0] || null
    });

    // 5. Hit Detection Logic for Live Mic Mode
    if (!demoMode && activeFreqs && activeFreqs.length > 0) {
      activeFreqs.forEach(freq => {
        const detectedMidi = freqToMidi(freq);
        if (activeLanesMidis.has(detectedMidi)) {
          const matchingLanes = lanes.filter(l => l.midi === detectedMidi);

          if (matchingLanes.length > 0 && currentSong && currentSong.notes) {
            const hitCandidate = currentSong.notes.find(note => {
              const isLaneMatch = matchingLanes.some(l => l.laneIndex === note.laneIndex);
              const timeDiff = Math.abs(note.time - songTime);
              const notHit = !useGameStore.getState().hitNotes.has(note.id);

              return isLaneMatch && timeDiff < GOOD_WINDOW && notHit;
            });

            if (hitCandidate) {
              const timeDiff = Math.abs(hitCandidate.time - songTime);
              const accuracy = timeDiff < PERFECT_WINDOW ? 'perfect' : 'good';
              actions.registerHit(hitCandidate.id, accuracy);
            }
          }
        }
      });
    }
  });
}
