import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import useGameStore from '../../store/gameStore';

const LANE_COLORS_DARK = [
  '#4fa39b', // Celadon
  '#e0a526', // Ochre
  '#df644d', // Vermilion
  '#7b96c9', // Indigo
  '#a785b0', // Plum
  '#c78d6b', // Cedar
  '#5aa897'  // Sea
];

const LANE_COLORS_LIGHT = [
  '#2f7f79', // Celadon
  '#c98a18', // Ochre
  '#c4452d', // Vermilion
  '#1b2a49', // Indigo
  '#7a5c82', // Plum
  '#9a6320', // Walnut brass
  '#2c6e6a'  // Deep celadon
];

function Particle({ speed, dir, color }) {
  const mesh = useRef();
  const life = useRef(1.0);

  useFrame((state, delta) => {
    if (!mesh.current) return;
    life.current -= delta * 2.2;
    if (life.current <= 0) {
      mesh.current.visible = false;
      return;
    }
    mesh.current.position.x += dir[0] * speed * delta;
    mesh.current.position.y += dir[1] * speed * delta;
    mesh.current.position.z += dir[2] * speed * delta;
    mesh.current.scale.setScalar(life.current);
  });

  return (
    <mesh ref={mesh}>
      <boxGeometry args={[0.14, 0.14, 0.14]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} transparent />
    </mesh>
  );
}

function ExpandingRing({ color, delay = 0 }) {
  const mesh = useRef();
  const life = useRef(1.0 + delay);

  useFrame((state, delta) => {
    if (!mesh.current) return;
    life.current -= delta * 1.75;
    if (life.current > 1.0) {
      mesh.current.visible = false;
      return;
    }
    if (life.current <= 0) {
      mesh.current.visible = false;
      return;
    }
    mesh.current.visible = true;
    const scaleFactor = 0.85 + (1.0 - life.current) * 3.1;
    mesh.current.scale.set(scaleFactor, scaleFactor, 1.0);
    mesh.current.material.opacity = life.current * 0.95;
  });

  return (
    <mesh ref={mesh} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0.84]}>
      <ringGeometry args={[0.32, 0.5, 36]} />
      <meshBasicMaterial color={color} transparent opacity={0.95} depthWrite={false} />
    </mesh>
  );
}

function HitParticleBurst({ color }) {
  const [particles] = useState(() => {
    const arr = [];
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const dir = [
        Math.cos(angle) + (Math.random() - 0.5) * 0.25,
        Math.random() * 0.35 + 0.25,
        Math.sin(angle) + (Math.random() - 0.5) * 0.25
      ];
      const len = Math.sqrt(dir[0] ** 2 + dir[1] ** 2 + dir[2] ** 2);
      dir[0] /= len;
      dir[1] /= len;
      dir[2] /= len;

      arr.push({
        id: i,
        dir,
        speed: 3.4 + Math.random() * 2.6
      });
    }
    return arr;
  });

  return (
    <group>
      {particles.map(p => (
        <Particle key={p.id} dir={p.dir} speed={p.speed} color={color} />
      ))}
      <ExpandingRing color={color} delay={0} />
      <ExpandingRing color={color} delay={0.22} />
    </group>
  );
}

function NoteLabel({ text, color, fontSize, position, rotation }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 82px "JetBrains Mono", "SFMono-Regular", Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }, [text]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <mesh position={position} rotation={rotation} renderOrder={2}>
      <planeGeometry args={[fontSize * 2.15, fontSize * 1.08]} />
      <meshBasicMaterial
        map={texture}
        color={color}
        transparent
        side={THREE.DoubleSide}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

export function Lane({ noteName, midi, index, position, laneWidth = 1.5, isDark = true, isUpperTier }) {
  const playedMidis = useGameStore(s => s.playedMidis || []);
  const lastHit = useGameStore(s => s.lastHit);
  const isActive = playedMidis.includes(midi);

  const [bursts, setBursts] = useState([]);
  const prevActiveRef = useRef(false);
  const lastBurstMsRef = useRef(0);
  const palette = isDark ? LANE_COLORS_DARK : LANE_COLORS_LIGHT;
  const laneColor = palette[index % palette.length];
  const scaleRatio = laneWidth / 1.5;

  const spawnBurst = (id) => {
    const now = Date.now();
    if (now - lastBurstMsRef.current < 80) return;
    lastBurstMsRef.current = now;
    setBursts(prev => [...prev, { id, time: now }]);
    setTimeout(() => {
      setBursts(prev => prev.filter(b => b.id !== id));
    }, 950);
  };

  useEffect(() => {
    if (lastHit && lastHit.laneIndex === index && Date.now() - lastHit.time < 120) {
      spawnBurst(lastHit.id || `hit-${Date.now()}`);
    }
  }, [lastHit, index]);

  useEffect(() => {
    if (isActive && !prevActiveRef.current) {
      spawnBurst(`active-${index}-${Date.now()}`);
    }
    prevActiveRef.current = isActive;
  }, [isActive, index]);

  const isHitLit = isActive || bursts.length > 0;

  const idleFloorColor = isDark ? '#3a2c20' : '#d5c7ae';
  const dividerColor = isDark ? '#574231' : '#b7a68e';
  const padBgColor = isDark ? '#1e1712' : '#faf6ec';
  const ringIdleColor = isDark ? '#8a725c' : '#3a2a1e';
  const labelIdleColor = isDark ? '#f3ecdd' : '#221a14';
  const steelTineColor = isDark ? '#786d61' : '#c6bcb0';

  // Physical spring-steel tine length staggered slightly like real Hokema tines
  const staggerZ = (isUpperTier ?? index % 2 === 1) ? 1.16 : 1.32;

  return (
    <group position={position}>
      {/* Lane Guide Track */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -14]}>
        <planeGeometry args={[1.22 * scaleRatio, 56]} />
        <meshStandardMaterial
          color={isActive ? laneColor : idleFloorColor}
          emissive={isActive ? laneColor : '#000000'}
          emissiveIntensity={isActive ? 0.3 : 0}
          opacity={isActive ? 0.42 : isDark ? 0.34 : 0.42}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Hairline Lane Divider */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.66 * scaleRatio, 0.002, -14]}>
        <planeGeometry args={[0.025, 56]} />
        <meshBasicMaterial color={dividerColor} transparent opacity={isDark ? 0.35 : 0.45} />
      </mesh>

      {bursts.map(b => (
        <HitParticleBurst key={b.id} color={laneColor} />
      ))}

      {/* Sculpted Brushed Spring-Steel Kalimba Tine extending from Bridge */}
      <mesh position={[0, isActive ? 0.015 : 0.028, staggerZ * 0.42]}>
        <boxGeometry args={[0.38 * scaleRatio, 0.024, staggerZ]} />
        <meshStandardMaterial
          color={isActive ? laneColor : steelTineColor}
          roughness={0.3}
          metalness={0.72}
        />
      </mesh>

      {/* Tine Tip Disc Badge */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.044, 0.84]}>
        <circleGeometry args={[0.41 * scaleRatio, 32]} />
        <meshBasicMaterial color={isHitLit ? laneColor : padBgColor} />
      </mesh>

      {/* Engraved Tine Tip Ring Outline */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.047, 0.84]}>
        <ringGeometry args={[0.365 * scaleRatio, 0.41 * scaleRatio, 32]} />
        <meshBasicMaterial color={isHitLit ? '#ffffff' : ringIdleColor} />
      </mesh>

      {/* Note Name Label (canvas texture: no external font resolver) */}
      <NoteLabel
        text={noteName}
        color={isHitLit ? '#ffffff' : labelIdleColor}
        fontSize={0.24 * Math.max(0.75, scaleRatio)}
        position={[0, 0.052, 0.84]}
        rotation={[-Math.PI / 2, 0, 0]}
      />
    </group>
  );
}
