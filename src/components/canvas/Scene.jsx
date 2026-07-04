import React from 'react';
import useTunerStore from '../../store/tunerStore';
import useGameStore from '../../store/gameStore';
import { Lane } from './Lane';
import { FallingNote } from './FallingNote';

const LANE_WIDTH = 1.5;

export default function Scene() {
  const lanes = useTunerStore(s => s.getActiveLanes());
  const currentSong = useGameStore(s => s.currentSong);
  
  // Center the camera on the lanes
  const totalWidth = lanes.length * LANE_WIDTH;
  const xOffset = -(totalWidth / 2) + (LANE_WIDTH / 2);

  return (
    <group position={[xOffset, -3, -12]}>
      <ambientLight intensity={0.2} />
      <directionalLight position={[5, 10, 5]} intensity={1} />
      <pointLight position={[0, 0, 5]} intensity={0.5} />

      {/* Lanes */}
      {lanes.map((lane, i) => (
        <Lane 
          key={lane.id + i} 
          index={i} 
          noteName={lane.note} 
          position={[i * LANE_WIDTH, 0, 0]} 
        />
      ))}

      {/* Notes */}
      {currentSong?.notes.map((note) => (
        <FallingNote 
          key={note.id} 
          note={note} 
          laneWidth={LANE_WIDTH} 
        />
      ))}
      
      {/* Background Grid */}
      <gridHelper args={[100, 100, 0x111111, 0x050505]} position={[totalWidth/2, -0.1, 0]} />
    </group>
  );
}