import React from 'react';
import { Text } from '@react-three/drei';

export function Lane({ noteName, position }) {
  return (
    <group position={position}>
      {/* Lane Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -10]}>
        <planeGeometry args={[1.2, 60]} />
        <meshStandardMaterial color="#222" opacity={0.8} transparent />
      </mesh>
      
      {/* Lane Hit Marker (The Strings/Tine) */}
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[0.6, 0.6, 0.1, 32]} />
        <meshStandardMaterial color="#444" metalness={0.8} roughness={0.2} />
      </mesh>

      {/* Label */}
      <Text 
        position={[0, 0.5, 1]} 
        fontSize={0.6} 
        color="white" 
        anchorX="center" 
        anchorY="middle"
      >
        {noteName}
      </Text>
    </group>
  );
}