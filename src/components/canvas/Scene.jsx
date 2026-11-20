import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useThree, useFrame } from '@react-three/fiber';
import useTunerStore from '../../store/tunerStore';
import useGameStore from '../../store/gameStore';
import { useTheme } from '../../utils/theme';
import { getThreeDeckTextures } from '../../utils/proceduralMaterials';
import { Lane } from './Lane';
import { FallingNote } from './FallingNote';

const BASE_LANE_WIDTH = 1.5;

export default function Scene() {
  const lanes = useTunerStore(s => s.getActiveLanes());
  const currentSong = useGameStore(s => s.currentSong);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const { camera, size } = useThree();

  const { paperTexture, walnutTexture } = useMemo(() => getThreeDeckTextures(), []);

  const laneCount = Math.max(lanes.length, 1);
  const dynamicLaneWidth = laneCount > 9 ? Math.max(0.85, 13.5 / laneCount) : BASE_LANE_WIDTH;
  const totalWidth = laneCount * dynamicLaneWidth;
  const xOffset = -(totalWidth / 2) + dynamicLaneWidth / 2;

  // Aspect-aware camera distance so all 5-17 lanes stay within viewport width on portrait phones & 2K screens
  const aspect = size.width / Math.max(size.height, 1);
  const vFovRad = ((camera.fov || 50) * Math.PI) / 180;
  const hTan = Math.tan(vFovRad / 2) * aspect;
  const halfSpan = Math.max(totalWidth / 2, 1.5);
  const requiredDist = halfSpan / Math.max(hTan * 0.86, 0.08) + 1.4;
  const dist = Math.max(15.5, requiredDist);

  const camY = -5.5 + dist * 0.6;
  const camZ = -12 + dist * 0.8;

  useEffect(() => {
    camera.position.set(0, camY, camZ);
    camera.lookAt(0, -3.5, -18);
    camera.updateMatrixWorld();
  }, [camera, camY, camZ]);

  useFrame(() => {
    if (!import.meta.env?.DEV || typeof window === 'undefined') return;
    const leftEdge = new THREE.Vector3(-halfSpan + dynamicLaneWidth * 0.15, -5.48, -11.2).project(camera);
    const rightEdge = new THREE.Vector3(halfSpan - dynamicLaneWidth * 0.15, -5.48, -11.2).project(camera);
    window.__kalimbaSceneBounds = {
      leftX: leftEdge.x,
      rightX: rightEdge.x,
      laneCount,
      aspect
    };
  });

  // High-contrast Suminagashi separation between outer tray water/void, soundboard deck, and walnut/brass rails
  const bgColor = isDark ? '#120e0b' : '#f3ecdd';
  const boardColor = isDark ? '#2c2118' : '#e6dac4';
  const bridgeWoodColor = isDark ? '#3e2d20' : '#3a2a1e';
  const bridgeBrassColor = isDark ? '#e0a526' : '#c98a18';
  const railColor = isDark ? '#4a3525' : '#3a2a1e';
  const railInlayColor = isDark ? '#d9a45b' : '#b8862d';
  const centerX = totalWidth / 2 - dynamicLaneWidth / 2;
  const leftRailX = -dynamicLaneWidth / 2 - 0.56;
  const rightRailX = totalWidth - dynamicLaneWidth / 2 + 0.56;

  const fogNear = Math.max(32, dist * 1.55);
  const fogFar = Math.max(80, dist * 3.05);

  return (
    <>
      <color attach="background" args={[bgColor]} />
      <fog attach="fog" args={[bgColor, fogNear, fogFar]} />

      <group position={[xOffset, -5.5, -12]}>
        <ambientLight intensity={isDark ? 0.65 : 0.82} />
        <directionalLight position={[6, 15, 10]} intensity={isDark ? 1.15 : 1.05} color="#fff7eb" />
        <pointLight position={[centerX, 5, -2]} intensity={isDark ? 0.75 : 0.35} color="#e0a526" />

        {/* Warm Acoustic Kalimba Soundboard Deck with Procedural Grain */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[centerX, -0.025, -16]}>
          <planeGeometry args={[totalWidth + 1.44, 58]} />
          <meshStandardMaterial
            color={boardColor}
            map={isDark ? walnutTexture : paperTexture}
            roughness={isDark ? 0.76 : 0.86}
            metalness={0.06}
          />
        </mesh>

        {/* Acoustic Rosette Soundhole & Marquetry Rings in Soundboard Center */}
        <group position={[centerX, -0.015, -6.4]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh>
            <circleGeometry args={[1.65, 48]} />
            <meshBasicMaterial color={isDark ? '#0e0a07' : '#261b13'} />
          </mesh>
          <mesh position={[0, 0, 0.002]}>
            <ringGeometry args={[1.66, 1.78, 48]} />
            <meshBasicMaterial color={bridgeBrassColor} />
          </mesh>
          <mesh position={[0, 0, 0.002]}>
            <ringGeometry args={[1.92, 2.0, 48]} />
            <meshBasicMaterial color={isDark ? '#4fa39b' : '#2f7f79'} transparent opacity={0.65} />
          </mesh>
          <mesh position={[0, 0, 0.002]}>
            <ringGeometry args={[2.22, 2.27, 48]} />
            <meshBasicMaterial color={bridgeBrassColor} transparent opacity={0.42} />
          </mesh>
        </group>

        {/* Left & Right Wooden Side Rails with Brass Edge Inlay for High Contrast */}
        <mesh position={[leftRailX, 0.05, -16]}>
          <boxGeometry args={[0.36, 0.15, 58]} />
          <meshStandardMaterial color={railColor} roughness={0.65} metalness={0.1} />
        </mesh>
        <mesh position={[leftRailX + 0.14, 0.128, -16]}>
          <boxGeometry args={[0.06, 0.02, 58]} />
          <meshStandardMaterial
            color={railInlayColor}
            emissive={railInlayColor}
            emissiveIntensity={isDark ? 0.35 : 0.1}
            roughness={0.3}
            metalness={0.75}
          />
        </mesh>

        <mesh position={[rightRailX, 0.05, -16]}>
          <boxGeometry args={[0.36, 0.15, 58]} />
          <meshStandardMaterial color={railColor} roughness={0.65} metalness={0.1} />
        </mesh>
        <mesh position={[rightRailX - 0.14, 0.128, -16]}>
          <boxGeometry args={[0.06, 0.02, 58]} />
          <meshStandardMaterial
            color={railInlayColor}
            emissive={railInlayColor}
            emissiveIntensity={isDark ? 0.35 : 0.1}
            roughness={0.3}
            metalness={0.75}
          />
        </mesh>

        {/* Lanes & Sculpted Spring-Steel Tines */}
        {lanes.map((lane, i) => (
          <Lane
            key={lane.id + i}
            index={i}
            noteName={lane.note}
            midi={lane.midi}
            isUpperTier={lane.isUpperTier}
            laneWidth={dynamicLaneWidth}
            isDark={isDark}
            position={[i * dynamicLaneWidth, 0, 0]}
          />
        ))}

        {/* Walnut Saddle Block & Brushed-Brass Acoustic Hit Bridge */}
        <mesh position={[centerX, 0.018, -0.08]}>
          <boxGeometry args={[totalWidth + 0.65, 0.05, 0.28]} />
          <meshStandardMaterial color={bridgeWoodColor} roughness={0.72} />
        </mesh>
        <mesh position={[centerX, 0.05, -0.04]}>
          <boxGeometry args={[totalWidth + 0.55, 0.032, 0.09]} />
          <meshStandardMaterial
            color={bridgeBrassColor}
            emissive={bridgeBrassColor}
            emissiveIntensity={isDark ? 0.25 : 0.08}
            roughness={0.28}
            metalness={0.78}
          />
        </mesh>

        {/* Falling Note Gems */}
        {currentSong?.notes.map(note => (
          <FallingNote key={note.id} note={note} laneWidth={dynamicLaneWidth} isDark={isDark} />
        ))}
      </group>
    </>
  );
}
