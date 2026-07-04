import { useFrame } from '@react-three/fiber';
import useGameStore from '../store/gameStore';
import useTunerStore from '../store/tunerStore';
import { freqToMidi } from '../utils/math';

// How forgiving is the game?
const PERFECT_WINDOW = 0.08; // 80ms
const GOOD_WINDOW = 0.15;    // 150ms

export function useGameLoop(currentPitch) {
  const { gameState, currentSong, songTime, actions } = useGameStore();
  const lanes = useTunerStore((s) => s.getActiveLanes());
  
  useFrame((state, delta) => {
    if (gameState !== 'playing') return;

    // 1. Advance Time
    actions.updateTime(delta);

    // 2. Hit Detection Logic
    if (currentPitch && currentPitch > 50) {
      const detectedMidi = freqToMidi(currentPitch);
      
      // Find possible lanes matching this pitch
      // We look for ANY lane that matches the note, because standard scales repeat notes (e.g. A4)
      const matchingLanes = lanes.filter(l => l.midi === detectedMidi);

      if (matchingLanes.length > 0) {
        // Look for un-hit notes in these lanes near the current time
        if (currentSong && currentSong.notes) {
          const hitCandidate = currentSong.notes.find(note => {
             // Does this note match one of our lanes?
             const isLaneMatch = matchingLanes.some(l => l.laneIndex === note.laneIndex);
             // Is it close in time?
             const timeDiff = Math.abs(note.time - songTime);
             // Is it already hit?
             const notHit = !useGameStore.getState().hitNotes.has(note.id);
             
             return isLaneMatch && timeDiff < GOOD_WINDOW && notHit;
          });

          if (hitCandidate) {
            const timeDiff = Math.abs(hitCandidate.time - songTime);
            const accuracy = timeDiff < PERFECT_WINDOW ? 'perfect' : 'good';
            actions.registerHit(hitCandidate.id, accuracy);
            // Optional: Trigger Sound Effect here via global event or store
          }
        }
      }
    }
    
    // 3. Miss Detection (Cleanup)
    // Runs periodically to fail notes that passed
    // (Simulated here for brevity, usually check notes < songTime - WINDOW)
  });
}