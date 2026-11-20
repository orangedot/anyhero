import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import useGameStore from '../../store/gameStore';

const SPAWN_Z = -38;
const HIT_Z = 0;

export function FallingNote({ note, laneWidth, isDark = true }) {
  const mesh = useRef();
  const songTime = useGameStore(s => s.songTime);
  const isHit = useGameStore(s => s.hitNotes.has(note.id));
  const midiSpeed = useGameStore(s => s.midiSpeed);
  const scrollSpeed = useGameStore(s => s.scrollSpeed || 10);

  useFrame(() => {
    if (!mesh.current) return;
    if (isHit) {
      mesh.current.visible = false;
      return;
    }

    const timeRemaining = (note.time - songTime) / midiSpeed;
    const z = HIT_Z - timeRemaining * scrollSpeed;

    mesh.current.position.set(note.laneIndex * laneWidth, 0.08, z);
    mesh.current.visible = z > SPAWN_Z && z < 2;
  });

  if (isHit) return null;

  const gemWidth = Math.min(1.22, laneWidth * 0.82);

  return (
    <mesh ref={mesh} position={[note.laneIndex * laneWidth, 0.08, SPAWN_Z]}>
      <boxGeometry args={[gemWidth, 0.07, 0.44]} />
      <meshStandardMaterial
        color={note.color || '#d9a45b'}
        emissive={note.color || '#d9a45b'}
        emissiveIntensity={isDark ? 0.65 : 0.25}
        roughness={0.25}
        metalness={0.35}
      />
    </mesh>
  );
}
