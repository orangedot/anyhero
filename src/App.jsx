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
function GameController() {
  // This hook uses useFrame internally. 
  // Because GameController is rendered inside <Canvas>, this will now work.
  useGameLoop(); 
  return null; 
}

export default function App() {
  const gameState = useGameStore(s => s.gameState);
  const setCurrentPitch = useGameStore(s => s.actions.setCurrentPitch);

  // Global Listeners
  usePitchDetector((freq, activeFreqs) => {
    setCurrentPitch(freq);
    useGameStore.setState({ activeFreqs: activeFreqs || [] });
  });

  return (
    <div className="app-container">
      {/* 3D Layer */}
      <div className="canvas-layer">
        <Canvas camera={{ position: [0, 8, 10], fov: 50 }}>
          {/* MOVE THE LOOP HERE via a small controller component */}
          <GameController />
          <Scene />
        </Canvas>
      </div>

      {/* UI Layer */}
      <div className="ui-layer">
        {gameState === 'menu' && <Menu />}
        {gameState === 'tuning' && <Tuner />}
        {gameState === 'playing' && <HUD />}
        {gameState === 'summary' && (
          <div className="summary-overlay-neon">
            {/* Happiness Confetti */}
            <div className="confetti-container">
              {Array.from({ length: 40 }).map((_, i) => (
                <div 
                  key={i} 
                  className="confetti-piece" 
                  style={{
                    left: `${Math.random() * 100}%`,
                    backgroundColor: ['#ff4757', '#54a0ff', '#2ed573', '#ffa502', '#ff6b81', '#1dd1a1'][i % 6],
                    animationDelay: `${Math.random() * 2}s`,
                    animationDuration: `${1.2 + Math.random() * 1.5}s`
                  }} 
                />
              ))}
            </div>

            <div className="results-card">
              <span className="results-title-glow">🎉 SONG COMPLETE!</span>
              
              {/* Star Rating based on Score */}
              <div className="stars-container">
                {Array.from({ length: 3 }).map((_, i) => {
                  const score = useGameStore.getState().score;
                  const stars = score >= 8000 ? 3 : score >= 4000 ? 2 : 1;
                  return (
                    <span 
                      key={i} 
                      className={`star-neon ${i < stars ? 'active' : 'inactive'}`}
                      style={{ animationDelay: `${0.2 + i * 0.25}s` }}
                    >
                      ⭐
                    </span>
                  );
                })}
              </div>

              <div className="results-score-box">
                <span className="results-score-label">FINAL SCORE</span>
                <span className="results-score-value">{useGameStore.getState().score.toLocaleString()}</span>
              </div>

              <div className="results-buttons-row">
                <button 
                  className="results-btn primary"
                  onClick={() => useGameStore.getState().actions.replaySong()}
                >
                  🔄 Replay
                </button>
                <button 
                  className="results-btn"
                  onClick={() => useGameStore.getState().actions.setGameState('menu')}
                >
                  🎵 Select Song
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}