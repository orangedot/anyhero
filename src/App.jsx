import React, { useState, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import Scene from './components/canvas/Scene';
import Menu from './components/dom/Menu';
import Tuner from './components/dom/Tuner';
import HUD from './components/dom/HUD';
import useGameStore from './store/gameStore';
import { usePitchDetector } from './hooks/usePitchDetector';
import { useGameLoop } from './hooks/useGameLoop';
import { IconRotateCcw, IconMusic, IconStar, IconHankoSeal } from './components/dom/Icons';

function GameController() {
  useGameLoop();
  return null;
}

function SongSummaryOverlay() {
  const score = useGameStore(s => s.score);
  const demoMode = useGameStore(s => s.demoMode);
  const { setDemoMode, replaySong, setGameState, requestMic } = useGameStore(s => s.actions);
  const [displayedScore, setDisplayedScore] = useState(0);

  useEffect(() => {
    if (demoMode) return;
    let start = 0;
    const end = score;
    if (end === 0) return;
    const duration = 900;
    const stepTime = Math.max(Math.floor(duration / (end / 100 || 1)), 16);

    const timer = setInterval(() => {
      start += Math.ceil(end / 35);
      if (start >= end) {
        setDisplayedScore(end);
        clearInterval(timer);
      } else {
        setDisplayedScore(start);
      }
    }, stepTime);

    return () => clearInterval(timer);
  }, [score, demoMode]);

  if (demoMode) {
    return (
      <div className="summary-overlay">
        <div className="summary-card">
          <span className="summary-eyebrow">Demo Complete</span>

          <div className="summary-performance" style={{ alignItems: 'center', textAlign: 'center' }}>
            <span className="summary-performance-label">Ready to Try?</span>
            <h2 className="summary-performance-title">Your Turn on the Tines</h2>
          </div>

          <div className="summary-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setDemoMode(false);
                requestMic();
                replaySong();
              }}
            >
              <span>Play It Yourself</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => replaySong()}
            >
              <IconRotateCcw size={16} />
              <span>Replay Demo</span>
            </button>
          </div>

          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setGameState('menu')}
          >
            <IconMusic size={15} />
            <span>Return to Bench</span>
          </button>
        </div>
      </div>
    );
  }

  let grade = 'C';
  let comment = 'First Ripples';
  let stars = 1;

  if (score >= 10000) {
    grade = 'S';
    comment = 'Master Marbler';
    stars = 3;
  } else if (score >= 7000) {
    grade = 'A';
    comment = 'Clear Resonance';
    stars = 3;
  } else if (score >= 4000) {
    grade = 'B';
    comment = 'Steady Cadence';
    stars = 2;
  }

  return (
    <div className="summary-overlay">
      <div className="summary-card">
        <span className="summary-eyebrow">Print Pulled · Session Complete</span>

        <div className="summary-rank-row">
          <div className="summary-grade-badge">
            <IconHankoSeal label={grade} size={52} />
          </div>
          <div className="summary-performance">
            <span className="summary-performance-label">Resonance Impression</span>
            <h2 className="summary-performance-title">{comment}</h2>
          </div>
        </div>

        <div className="summary-stars-row" aria-label={`${stars} of 3 ink blooms`}>
          {Array.from({ length: 3 }).map((_, i) => (
            <IconStar
              key={i}
              size={28}
              filled={i < stars}
              className={`summary-star ${i < stars ? 'active' : ''}`}
            />
          ))}
        </div>

        <div className="summary-score-box">
          <span className="summary-score-label">Resonance Score</span>
          <span className="summary-score-value">{displayedScore.toLocaleString()}</span>
        </div>

        <div className="summary-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => useGameStore.getState().actions.replaySong()}
          >
            <IconRotateCcw size={16} />
            <span>Pull Print Again</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => useGameStore.getState().actions.setGameState('menu')}
          >
            <IconMusic size={16} />
            <span>Return to Bench</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const gameState = useGameStore(s => s.gameState);
  const setCurrentPitch = useGameStore(s => s.actions.setCurrentPitch);

  usePitchDetector((freq, activeFreqs, dominantDb, topPeaks) => {
    setCurrentPitch(freq);
    useGameStore.setState({
      activeFreqs: activeFreqs || [],
      currentPitchDb: dominantDb ?? -100,
      activePeaks: topPeaks || []
    });
  });

  return (
    <div className="app-container">
      <div className="canvas-layer">
        <Canvas camera={{ position: [0, 8, 10], fov: 50 }}>
          <GameController />
          <Scene />
        </Canvas>
      </div>

      <div className="ui-layer">
        {gameState === 'menu' && <Menu />}
        {gameState === 'tuning' && <Tuner />}
        {(gameState === 'playing' || gameState === 'paused') && <HUD />}
        {gameState === 'summary' && <SongSummaryOverlay />}
      </div>
    </div>
  );
}
