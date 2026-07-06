import { useFrame } from '@react-three/fiber';
import useGameStore from '../store/gameStore';
import useTunerStore from '../store/tunerStore';
import { freqToMidi } from '../utils/math';

// How forgiving is the game?
const PERFECT_WINDOW = 0.08; // 80ms
const GOOD_WINDOW = 0.15;    // 150ms

import { useRef } from 'react';

export function useGameLoop() {
  const activeFreqs = useGameStore((s) => s.activeFreqs || []);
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

    // 2. Process current frame's frequencies
    if (activeFreqs && activeFreqs.length > 0) {
      activeFreqs.forEach(freq => {
        const midi = freqToMidi(freq);
        // Only accept notes that belong to the active scale lanes
        if (activeLanesMidis.has(midi)) {
          lastDetectedRef.current[midi] = currentTime;
        }
      });
    }

    // 3. Determine which notes are still in their "hold" window
    const NOTE_HOLD_TIME = 0.22; // 220ms hold window for visual stabilization
    const detectedMidis = [];

    Object.keys(lastDetectedRef.current).forEach(midiStr => {
      const midi = parseInt(midiStr);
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

    // 5. Hit Detection Logic (runs on raw instant frequencies to ensure frame-perfect accuracy)
    if (activeFreqs && activeFreqs.length > 0) {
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