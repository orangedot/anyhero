import React, { useState, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import Scene from './components/canvas/Scene';
import Menu from './components/dom/Menu';
import Tuner from './components/dom/Tuner';
import HUD from './components/dom/HUD';
import useGameStore from './store/gameStore';
import { usePitchDetector } from './hooks/usePitchDetector';
import { useGameLoop } from './hooks/useGameLoop';

function GameController() {
  useGameLoop(); 
  return null; 
}

function SongSummaryOverlay() {
  const score = useGameStore(s => s.score);
  const [displayedScore, setDisplayedScore] = useState(0);

  useEffect(() => {
    let start = 0;
    const end = score;
    if (end === 0) return;
    const duration = 1200; // Count-up speed (1.2s total)
    const stepTime = Math.max(Math.floor(duration / (end / 100 || 1)), 16);
    
    const timer = setInterval(() => {
      start += Math.ceil(end / 40);
      if (start >= end) {
        setDisplayedScore(end);
        clearInterval(timer);
      } else {
        setDisplayedScore(start);
      }
    }, stepTime);

    return () => clearInterval(timer);
  }, [score]);

  // Determine Grade details
  let grade = 'C';
  let comment = 'PLUCK ON! 🎋';
  let colorClass = 'grade-c';
  let stars = 1;

  if (score >= 10000) {
    grade = 'S';
    comment = 'SYNTH GOD! 👑';
    colorClass = 'grade-s';
    stars = 3;
  } else if (score >= 7000) {
    grade = 'A';
    comment = 'GRID RUNNER! ⚡';
    colorClass = 'grade-a';
    stars = 3;
  } else if (score >= 4000) {
    grade = 'B';
    comment = 'CHILL VIBER! 🌴';
    colorClass = 'grade-b';
    stars = 2;
  } else {
    grade = 'C';
    comment = 'PLUCK ON! 🎋';
    colorClass = 'grade-c';
    stars = 1;
  }

  return (
    <div className="summary-overlay-neon">
      {/* Happiness Confetti */}
      <div className="confetti-container">
        {Array.from({ length: 45 }).map((_, i) => (
          <div 
            key={i} 
            className="confetti-piece" 
            style={{
              left: `${Math.random() * 100}%`,
              backgroundColor: ['#ff007f', '#00ffcc', '#ffa502', '#54a0ff', '#2ed573'][i % 5],
              animationDelay: `${Math.random() * 2}s`,
              animationDuration: `${1.2 + Math.random() * 1.5}s`
            }} 
          />
        ))}
      </div>

      <div className="results-arcade-terminal">
        {/* Terminal Header Decoration */}
        <div className="terminal-header-line">
          <span className="terminal-scanner-dot" />
          <span className="terminal-label">SYSTEM_COMPILATION_COMPLETE</span>
        </div>

        {/* Grade & Comments row */}
        <div className="results-rank-row">
          <div className="rank-container">
            <span className="rank-label">RATING</span>
            <span className={`rank-value-neon ${colorClass}`}>{grade}</span>
          </div>
          <div className="rank-comment-box">
            <span className="comment-sub">PERFORMANCE</span>
            <span className="comment-main">{comment}</span>
          </div>
        </div>

        {/* Vector SVG Neon Stars */}
        <div className="retro-stars-box">
          {Array.from({ length: 3 }).map((_, i) => {
            const isActive = i < stars;
            return (
              <svg 
                key={i}
                className={`retro-svg-star ${isActive ? 'active' : 'inactive'}`}
                viewBox="0 0 24 24"
                style={{ animationDelay: `${0.3 + i * 0.2}s` }}
              >
                <path d="M12 .587l3.668 7.431 8.2 1.191-5.934 5.787 1.4 8.168L12 18.896l-7.334 3.857 1.4-8.168L.132 9.209l8.2-1.191L12 .587z"/>
              </svg>
            );
          })}
        </div>

        {/* Score Readout Display */}
        <div className="terminal-score-readout">
          <span className="terminal-score-title">SCORE_RECORDED</span>
          <span className="terminal-score-number">{displayedScore.toLocaleString()}</span>
        </div>

        {/* Cyberpunk Interactive Buttons */}
        <div className="terminal-buttons-layout">
          <button 
            className="cyber-btn replay"
            onClick={() => useGameStore.getState().actions.replaySong()}
          >
            <span className="btn-tag">//01</span>
            <span className="btn-text">REPLAY</span>
          </button>
          <button 
            className="cyber-btn select"
            onClick={() => useGameStore.getState().actions.setGameState('menu')}
          >
            <span className="btn-tag">//02</span>
            <span className="btn-text">CHOOSE SONG</span>
          </button>
        </div>
      </div>
    </div>
  );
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
          <GameController />
          <Scene />
        </Canvas>
      </div>

      {/* UI Layer */}
      <div className="ui-layer">
        {gameState === 'menu' && <Menu />}
        {gameState === 'tuning' && <Tuner />}
        {gameState === 'playing' && <HUD />}
        {gameState === 'summary' && <SongSummaryOverlay />}
      </div>
    </div>
  );
}