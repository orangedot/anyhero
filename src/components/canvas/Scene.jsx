import React, { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import useTunerStore from '../../store/tunerStore';
import useGameStore from '../../store/gameStore';
import { Lane } from './Lane';
import { FallingNote } from './FallingNote';

const LANE_WIDTH = 1.5;

export default function Scene() {
  const lanes = useTunerStore(s => s.getActiveLanes());
  const currentSong = useGameStore(s => s.currentSong);
  const { camera } = useThree();

  useEffect(() => {
    // Position camera closer and angle it down to capture full vertical height
    camera.position.set(0, 5, 1);
    camera.lookAt(0, -1, -12);
  }, [camera]);
  
  // Center the camera on the lanes
  const totalWidth = lanes.length * LANE_WIDTH;
  const xOffset = -(totalWidth / 2) + (LANE_WIDTH / 2);

  return (
    <group position={[xOffset, -5.5, -12]}>
      <ambientLight intensity={0.08} />
      <directionalLight position={[5, 10, 5]} intensity={0.8} />
      <pointLight position={[0, 0, 5]} intensity={0.4} />

      {/* Lanes */}
      {lanes.map((lane, i) => (
        <Lane 
          key={lane.id + i} 
          index={i} 
          noteName={lane.note} 
          midi={lane.midi}
          position={[i * LANE_WIDTH, 0, 0]} 
        />
      ))}

      {/* Glowing Hit Threshold Line across all lanes */}
      <mesh position={[totalWidth / 2 - LANE_WIDTH / 2, 0.015, 0]}>
        <boxGeometry args={[totalWidth, 0.02, 0.08]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.7} />
      </mesh>

      {/* Notes */}
      {currentSong?.notes.map((note) => (
        <FallingNote 
          key={note.id} 
          note={note} 
          laneWidth={LANE_WIDTH} 
        />
      ))}
    </group>
  );
}