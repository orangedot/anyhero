import React from 'react';
import useGameStore from '../../store/gameStore';
import useTunerStore from '../../store/tunerStore';
import { v4 as uuidv4 } from 'uuid';

export default function Menu() {
  const setGameState = useGameStore(s => s.actions.setGameState);
  const startGame = useGameStore(s => s.actions.startGame);
  const lanes = useTunerStore(s => s.getActiveLanes());

  // --- Random Song Generator ---
  const playRandom = () => {
    const notes = [];
    let time = 2.0; // Start at 2s
    const count = 50; // 50 notes
    
    for (let i = 0; i < count; i++) {
      // Pick random lane
      const lane = lanes[Math.floor(Math.random() * lanes.length)];
      notes.push({
        id: uuidv4(),
        laneIndex: lane.laneIndex,
        midi: lane.midi,
        time: time,
        duration: 0.5,
        color: `hsl(${Math.random() * 360}, 80%, 60%)`
      });
      // Increment time (rhythmic)
      time += Math.random() > 0.7 ? 0.5 : 0.25; 
    }
    
    startGame({ notes, duration: time + 2 });
  };

  return (
    <div className="menu-overlay">
      <h1>KALIMBA HERO 2026</h1>
      <div className="menu-grid">
        <button onClick={() => setGameState('tuning')}>🛠 Tuning / Setup</button>
        <button className="primary" onClick={playRandom}>🎲 Random Jam (Instant)</button>
        <button onClick={() => alert("Drag MIDI file logic here")}>📂 Load MIDI</button>
      </div>
      <div className="footer">
        Active Scale: {useTunerStore(s => s.currentScaleId)}
      </div>
    </div>
  );
}