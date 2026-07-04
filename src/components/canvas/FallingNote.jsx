import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import useGameStore from '../../store/gameStore';

const SPAWN_Y = 25;
const HIT_Y = 0;
const SPEED_MULTIPLIER = 10; // Visual speed

export function FallingNote({ note, laneWidth }) {
  const mesh = useRef();
  const songTime = useGameStore(s => s.songTime);
  const isHit = useGameStore(s => s.hitNotes.has(note.id));
  const midiSpeed = useGameStore(s => s.midiSpeed);

  useFrame(() => {
    if (!mesh.current) return;
    if (isHit) {
        mesh.current.visible = false; // Hide immediately on hit
        return;
    }

    // Calculate Y based on Time
    // timeRemaining = note.time - songTime
    // Y = HIT_Y + (timeRemaining * SPEED)
    const timeRemaining = (note.time - songTime) / midiSpeed;
    const y = HIT_Y + (timeRemaining * SPEED_MULTIPLIER);
    
    mesh.current.position.y = y;
    
    // Cull if too high or too low
    mesh.current.visible = y < SPAWN_Y && y > -5;
    
    // Spin
    mesh.current.rotation.x += 0.02;
  });

  if (isHit) return null; // Don't render if hit

  return (
    <mesh ref={mesh} position={[note.laneIndex * laneWidth, SPAWN_Y, 0]}>
      <boxGeometry args={[1, 0.5, 0.5]} />
      <meshStandardMaterial color={note.color || "#eebb00"} emissive={note.color || "#eebb00"} emissiveIntensity={0.6} />
    </mesh>
  );
}