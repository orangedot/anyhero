import React, { useEffect, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import useTunerStore from '../../store/tunerStore';
import useGameStore from '../../store/gameStore';
import { Lane } from './Lane';
import { FallingNote } from './FallingNote';

const LANE_WIDTH = 1.5;

function PalmTree({ position, swayOffset, speed }) {
  const groupRef = useRef();
  const isPlaying = useGameStore(s => s.isPlaying);
  const bendDir = position[0] < 0 ? -1 : 1;

  useFrame((state, delta) => {
    if (!groupRef.current) return;

    // 1. Swaying animation (gentle wind)
    const time = state.clock.getElapsedTime();
    const swayX = Math.sin(time * 1.2 + swayOffset) * 0.03;
    const swayZ = Math.cos(time * 1.5 + swayOffset) * 0.02;
    groupRef.current.rotation.x = swayX;
    groupRef.current.rotation.z = swayZ;

    // 2. Scrolling highway effect (only when game is playing)
    if (isPlaying) {
      groupRef.current.position.z += speed * delta;
      // Seamless continuous wrap (5 trees spaced 12.5 units apart = 62.5 units total loop)
      if (groupRef.current.position.z > 5) {
        groupRef.current.position.z -= 62.5;
      }
    }
  });

  return (
    <group ref={groupRef} position={position}>
      {/* Curved Trunk segments bending outwards */}
      <group>
        {/* Segment 1 */}
        <mesh position={[0, 0.5, 0]} rotation={[0, 0, bendDir * 0.04]}>
          <cylinderGeometry args={[0.09, 0.12, 1.0, 5]} />
          <meshBasicMaterial color="#ff007f" />
        </mesh>
        {/* Segment 2 */}
        <mesh position={[bendDir * 0.05, 1.45, 0]} rotation={[0, 0, bendDir * 0.08]}>
          <cylinderGeometry args={[0.06, 0.09, 1.0, 5]} />
          <meshBasicMaterial color="#ff007f" />
        </mesh>
        {/* Segment 3 */}
        <mesh position={[bendDir * 0.16, 2.35, 0]} rotation={[0, 0, bendDir * 0.14]}>
          <cylinderGeometry args={[0.04, 0.06, 1.0, 5]} />
          <meshBasicMaterial color="#ff007f" />
        </mesh>
      </group>

      {/* Lush Leaves Crown */}
      <group position={[bendDir * 0.28, 2.85, 0]}>
        {Array.from({ length: 8 }).map((_, i) => {
          const angle = (i * Math.PI * 2) / 8;
          return (
            <mesh 
              key={i} 
              rotation={[0.15, angle, 0.3]} 
              position={[Math.sin(angle) * 0.5, -0.05, Math.cos(angle) * 0.5]}
            >
              <boxGeometry args={[1.0, 0.015, 0.2]} />
              <meshBasicMaterial color="#00ffcc" />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

export default function Scene() {
  const lanes = useTunerStore(s => s.getActiveLanes());
  const currentSong = useGameStore(s => s.currentSong);
  const scrollSpeed = useGameStore(s => s.scrollSpeed || 10);
  const { camera } = useThree();

  useEffect(() => {
    // Position camera closer and angle it down to capture full vertical height
    camera.position.set(0, 5, 1);
    camera.lookAt(0, -1, -12);
  }, [camera]);
  
  // Center the camera on the lanes
  const totalWidth = lanes.length * LANE_WIDTH;
  const xOffset = -(totalWidth / 2) + (LANE_WIDTH / 2);

  // Setup staggered scrolling palm trees on both sides
  const numTrees = 5;
  const leftTrees = Array.from({ length: numTrees }).map((_, i) => ({
    id: `left-${i}`,
    position: [-2.2, 0, 5 - i * 12.5],
    swayOffset: i * 0.5
  }));
  const rightTrees = Array.from({ length: numTrees }).map((_, i) => ({
    id: `right-${i}`,
    position: [totalWidth - 1.5 + 2.2, 0, 5 - i * 12.5],
    swayOffset: i * 0.5 + Math.PI
  }));

  return (
    <group position={[xOffset, -5.5, -12]}>
      <ambientLight intensity={0.08} />
      <directionalLight position={[5, 10, 5]} intensity={0.8} />
      <pointLight position={[0, 0, 5]} intensity={0.4} />

      {/* Sliced Synthwave Sunset Sun */}
      <group position={[totalWidth / 2 - LANE_WIDTH / 2, 2.5, -45]}>
        {/* The Glowing Sun Circle */}
        <mesh>
          <circleGeometry args={[5.5, 32]} />
          <meshBasicMaterial color="#ffa502" />
        </mesh>
        
        {/* Horizontal Slice Overlays creating transparent stripes */}
        {Array.from({ length: 5 }).map((_, i) => (
          <mesh key={i} position={[0, -2.6 + i * 1.2, 0.01]}>
            <boxGeometry args={[12, 0.16 + i * 0.08, 0.01]} />
            <meshBasicMaterial color="#0b0914" />
          </mesh>
        ))}
      </group>

      {/* Swaying Synthwave Palm Trees */}
      {leftTrees.map(t => (
        <PalmTree 
          key={t.id} 
          position={t.position} 
          swayOffset={t.swayOffset} 
          speed={scrollSpeed} 
        />
      ))}
      {rightTrees.map(t => (
        <PalmTree 
          key={t.id} 
          position={t.position} 
          swayOffset={t.swayOffset} 
          speed={scrollSpeed} 
        />
      ))}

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