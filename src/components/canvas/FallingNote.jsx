import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import useGameStore from '../../store/gameStore';

const SPAWN_Z = -35;
const HIT_Z = 0;

export function FallingNote({ note, laneWidth }) {
  const mesh = useRef();
  const songTime = useGameStore(s => s.songTime);
  const isHit = useGameStore(s => s.hitNotes.has(note.id));
  const midiSpeed = useGameStore(s => s.midiSpeed);
  const scrollSpeed = useGameStore(s => s.scrollSpeed || 10);

  useFrame(() => {
    if (!mesh.current) return;
    if (isHit) {
        mesh.current.visible = false; // Hide immediately on hit
        return;
    }

    // Calculate Z based on Time (slides forward from negative Z to 0)
    const timeRemaining = (note.time - songTime) / midiSpeed;
    const z = HIT_Z - (timeRemaining * scrollSpeed);
    
    // Position flat on the track floor (y = 0.1)
    mesh.current.position.set(note.laneIndex * laneWidth, 0.1, z);
    
    // Cull if too far back or past the hit line
    mesh.current.visible = z > SPAWN_Z && z < 2;
  });

  if (isHit) return null; // Don't render if hit

  return (
    <mesh ref={mesh} position={[note.laneIndex * laneWidth, 0.04, SPAWN_Z]}>
      {/* Flat horizontal capsule bar representing the note gem */}
      <boxGeometry args={[1.25, 0.05, 0.45]} />
      <meshStandardMaterial 
        color={note.color || "#ffa502"} 
        emissive={note.color || "#ffa502"} 
        emissiveIntensity={1.8}
        roughness={0.1}
        metalness={0.6}
      />
    </mesh>
  );
}