import React, { useState, useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import useGameStore from '../../store/gameStore';

const LANE_COLORS = [
  '#ff4757', // Red
  '#54a0ff', // Blue
  '#2ed573', // Green
  '#ffa502', // Orange
  '#9b59b6', // Purple
  '#ff6b81', // Pink
  '#1dd1a1'  // Teal
];

function Particle({ speed, dir, color }) {
  const mesh = useRef();
  const life = useRef(1.0);
  
  useFrame((state, delta) => {
    if (!mesh.current) return;
    life.current -= delta * 2.2; // decay in ~0.45s
    if (life.current <= 0) {
      mesh.current.visible = false;
      return;
    }
    // Move particles outward in 3D
    mesh.current.position.x += dir[0] * speed * delta;
    mesh.current.position.y += dir[1] * speed * delta;
    mesh.current.position.z += dir[2] * speed * delta;
    // Shrink
    mesh.current.scale.setScalar(life.current);
  });

  return (
    <mesh ref={mesh}>
      <boxGeometry args={[0.18, 0.18, 0.18]} />
      <meshStandardMaterial 
        color={color} 
        emissive={color} 
        emissiveIntensity={2.0}
        transparent 
      />
    </mesh>
  );
}

function ExpandingRing({ color }) {
  const mesh = useRef();
  const life = useRef(1.0);
  
  useFrame((state, delta) => {
    if (!mesh.current) return;
    life.current -= delta * 2.0;
    if (life.current <= 0) {
      mesh.current.visible = false;
      return;
    }
    const scaleFactor = 1.0 + (1.0 - life.current) * 3.5;
    mesh.current.scale.set(scaleFactor, scaleFactor, 1.0);
    mesh.current.material.opacity = life.current;
  });

  return (
    <mesh ref={mesh} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
      <ringGeometry args={[0.58, 0.68, 32]} />
      <meshBasicMaterial color={color} transparent opacity={1.0} depthWrite={false} />
    </mesh>
  );
}

function HitParticleBurst({ color }) {
  const [particles] = useState(() => {
    const arr = [];
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      // Shoot in flat circle, slightly upward in Y
      const dir = [
        Math.cos(angle) + (Math.random() - 0.5) * 0.25,
        Math.random() * 0.4 + 0.3, // upward velocity
        Math.sin(angle) + (Math.random() - 0.5) * 0.25
      ];
      const len = Math.sqrt(dir[0]**2 + dir[1]**2 + dir[2]**2);
      dir[0] /= len;
      dir[1] /= len;
      dir[2] /= len;

      arr.push({
        id: i,
        dir,
        speed: 4.5 + Math.random() * 4.0
      });
    }
    return arr;
  });

  return (
    <group>
      {particles.map(p => (
        <Particle 
          key={p.id} 
          dir={p.dir} 
          speed={p.speed} 
          color={color} 
        />
      ))}
      <ExpandingRing color={color} />
    </group>
  );
}

export function Lane({ noteName, midi, index, position }) {
  const playedMidis = useGameStore(s => s.playedMidis || []);
  const lastHit = useGameStore(s => s.lastHit);
  const isActive = playedMidis.includes(midi);

  const [bursts, setBursts] = useState([]);
  const laneColor = LANE_COLORS[index % LANE_COLORS.length];

  useEffect(() => {
    if (lastHit && lastHit.laneIndex === index && Date.now() - lastHit.time < 100) {
      const id = lastHit.id;
      setBursts(prev => [...prev, { id, time: Date.now() }]);
      
      const timer = setTimeout(() => {
        setBursts(prev => prev.filter(b => b.id !== id));
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [lastHit, index]);

  return (
    <group position={position}>
      {/* Lane Floor Track */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -10]}>
        <planeGeometry args={[1.3, 60]} />
        <meshStandardMaterial 
          color={isActive ? laneColor : "#171427"} 
          emissive={isActive ? laneColor : "#000000"}
          emissiveIntensity={isActive ? 0.35 : 0}
          opacity={isActive ? 0.25 : 0.12} 
          transparent 
          depthWrite={false}
        />
      </mesh>

      {/* Particle Bursts */}
      {bursts.map(b => (
        <HitParticleBurst key={b.id} color={laneColor} />
      ))}

      {/* 3D Key Circle Pad flat on the lane floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0.8]}>
        <circleGeometry args={[0.42, 32]} />
        <meshBasicMaterial 
          color={isActive ? laneColor : "#0b0914"} 
          transparent
          opacity={0.9}
        />
      </mesh>

      {/* Outer Ring Outline */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0.8]}>
        <ringGeometry args={[0.40, 0.42, 32]} />
        <meshBasicMaterial 
          color={isActive ? "#ffffff" : "#3e3d48"} 
        />
      </mesh>

      {/* Note Name Text */}
      <Text 
        position={[0, 0.016, 0.8]} 
        rotation={[-Math.PI / 2, 0, 0]} 
        fontSize={0.24} 
        color={isActive ? "#ffffff" : "#8f8e9c"} 
        anchorX="center" 
        anchorY="middle"
        fontWeight="bold"
      >
        {noteName}
      </Text>
    </group>
  );
}