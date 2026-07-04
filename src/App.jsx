import React, { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import Scene from './components/canvas/Scene';
import Menu from './components/dom/Menu';
import Tuner from './components/dom/Tuner';
import HUD from './components/dom/HUD';
import useGameStore from './store/gameStore';
import { usePitchDetector } from './hooks/usePitchDetector';
import { useGameLoop } from './hooks/useGameLoop';

// 1. Move this OUTSIDE the App function
function GameController({ currentPitch }) {
  // This hook uses useFrame internally. 
  // Because GameController is rendered inside <Canvas>, this will now work.
  useGameLoop(currentPitch); 
  return null; 
}

export default function App() {
  const gameState = useGameStore(s => s.gameState);
  const [currentPitch, setCurrentPitch] = useState(0);

  // Global Listeners
  usePitchDetector((freq) => setCurrentPitch(freq));

  return (
    <div className="app-container">
      {/* 3D Layer */}
      <div className="canvas-layer">
        <Canvas camera={{ position: [0, 8, 10], fov: 50 }}>
          {/* MOVE THE LOOP HERE via a small controller component */}
          <GameController currentPitch={currentPitch} />
          <Scene />
        </Canvas>
      </div>

      {/* UI Layer */}
      <div className="ui-layer">
        {gameState === 'menu' && <Menu />}
        {gameState === 'tuning' && <Tuner />}
        {gameState === 'playing' && <HUD />}
        {gameState === 'summary' && (
             <div className="menu-overlay">
               <h1>Song Complete!</h1>
               <h2>Score: {useGameStore.getState().score}</h2>
               <button onClick={() => useGameStore.getState().actions.setGameState('menu')}>Back</button>
             </div>
        )}
      </div>
    </div>
  );
}