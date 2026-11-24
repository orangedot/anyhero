import React, { useState, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import Scene from './Scene';
import { useGameLoop } from '../../hooks/useGameLoop';

function GameController() {
  useGameLoop();
  return null;
}

export default function StageCanvas() {
  const [isHidden, setIsHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );

  useEffect(() => {
    const onVisibilityChange = () => setIsHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  return (
    <Canvas camera={{ position: [0, 8, 10], fov: 50 }} frameloop={isHidden ? 'never' : 'always'}>
      <GameController />
      <Scene />
    </Canvas>
  );
}
