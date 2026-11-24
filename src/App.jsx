import React, { useState, useEffect, lazy, Suspense } from 'react';
import Menu from './components/dom/Menu';
import useGameStore from './store/gameStore';
import useTunerStore from './store/tunerStore';
import { usePitchDetector } from './hooks/usePitchDetector';
import { IconPlay, IconRotateCcw, IconMusic, IconStar, IconHankoSeal } from './components/dom/Icons';
import { SPEEDS, speedPreset } from './utils/gameSpeeds';
import { applyScaleFromUrl } from './utils/scaleShare';

const StageCanvas = lazy(() => import('./components/canvas/StageCanvas'));
const Tuner = lazy(() => import('./components/dom/Tuner'));
const HUD = lazy(() => import('./components/dom/HUD'));

function CanvasStaticPreview() {
  const lanes = useTunerStore(s => s.getActiveLanes());
  return (
    <div className="canvas-static-preview" aria-hidden="true">
      <div className="canvas-preview-highway">
        <div className="canvas-preview-bridge" />
        <div className="canvas-preview-lanes">
          {lanes.slice(0, 17).map((lane) => (
            <div key={lane.id} className="canvas-preview-lane">
              <span className="canvas-preview-tine" />
              <span className="canvas-preview-pad">{lane.note}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SummarySpeedPicker({ midiSpeed, nextPreset, showNext, onSelect }) {
  const active = speedPreset(midiSpeed);
  return (
    <div className="summary-speed">
      <div className="summary-speed-head">
        <span className="summary-speed-label">Speed</span>
        {showNext && nextPreset && (
          <span className="summary-speed-hint">Ready for {nextPreset.label}?</span>
        )}
      </div>
      <div className="summary-speed-pills" role="group" aria-label="Playback speed">
        {SPEEDS.map(preset => {
          const isActive = Math.abs(active.midiSpeed - preset.midiSpeed) < 0.001;
          const isNext = Boolean(showNext && nextPreset && preset.midiSpeed === nextPreset.midiSpeed);
          return (
            <button
              key={preset.value}
              type="button"
              className={`summary-speed-pill ${isActive ? 'active' : ''} ${isNext ? 'next' : ''}`}
              aria-pressed={isActive}
              title={`${preset.hint} playback`}
              onClick={() => onSelect(preset)}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SongSummaryOverlay() {
  const score = useGameStore(s => s.score);
  const demoMode = useGameStore(s => s.demoMode);
  const maxCombo = useGameStore(s => s.maxCombo);
  const hitNotes = useGameStore(s => s.hitNotes);
  const currentSong = useGameStore(s => s.currentSong);
  const lastPlayedSong = useGameStore(s => s.lastPlayedSong);
  const midiSpeed = useGameStore(s => s.midiSpeed || 1);
  const { setDemoMode, replaySong, setGameState, requestMic, setMidiSpeed, setScrollSpeed } = useGameStore(s => s.actions);
  const [displayedScore, setDisplayedScore] = useState(0);
  const [runSpeed] = useState(midiSpeed);
  const totalNotes = currentSong?.notes?.length || 0;
  const notesHit = hitNotes?.size || 0;
  const accuracy = totalNotes > 0 ? Math.round((notesHit / totalNotes) * 100) : 0;
  const songTitle = lastPlayedSong?.label || 'This piece';
  const runPreset = speedPreset(runSpeed);
  const runIndex = SPEEDS.findIndex(p => p.midiSpeed === runPreset.midiSpeed);
  const nextPreset = SPEEDS[runIndex + 1] || null;
  const currentPreset = speedPreset(midiSpeed);
  const canLevelUp = Boolean(
    totalNotes > 0 &&
    accuracy >= 90 &&
    nextPreset &&
    currentPreset.midiSpeed < nextPreset.midiSpeed
  );
  const applySpeed = (preset) => {
    setScrollSpeed(preset.value);
    setMidiSpeed(preset.midiSpeed);
  };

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
          <span className="summary-eyebrow">Demo complete</span>
          <h2 className="summary-song-title">{songTitle}</h2>

          <div className="summary-performance" style={{ alignItems: 'center', textAlign: 'center' }}>
            <span className="summary-performance-label">Ready to play?</span>
            <h2 className="summary-performance-title">Your turn on the tines</h2>
          </div>

          <SummarySpeedPicker
            midiSpeed={midiSpeed}
            nextPreset={null}
            showNext={false}
            onSelect={applySpeed}
          />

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
              <IconPlay size={16} />
              <span>Play it yourself</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => replaySong()}
            >
              <IconRotateCcw size={16} />
              <span>Replay demo</span>
            </button>
          </div>

          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setGameState('menu')}
          >
            <IconMusic size={15} />
            <span>Back to songs</span>
          </button>
        </div>
      </div>
    );
  }

  let grade = 'C';
  let comment = 'Keep practicing';
  let stars = 1;

  if (score >= 10000) {
    grade = 'S';
    comment = 'Beautifully played';
    stars = 3;
  } else if (score >= 7000) {
    grade = 'A';
    comment = 'Great run';
    stars = 3;
  } else if (score >= 4000) {
    grade = 'B';
    comment = 'Good progress';
    stars = 2;
  }

  return (
    <div className="summary-overlay">
      <div className="summary-card">
        <span className="summary-eyebrow">Song complete</span>
        <h2 className="summary-song-title">{songTitle}</h2>

        <div className="summary-rank-row">
          <div className="summary-grade-badge">
            <IconHankoSeal label={grade} size={52} />
          </div>
          <div className="summary-performance">
            <span className="summary-performance-label">Result</span>
            <h2 className="summary-performance-title">{comment}</h2>
          </div>
        </div>

        <div className="summary-stars-row" aria-label={`${stars} of 3 stars`}>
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
          <span className="summary-score-label">Score</span>
          <span className="summary-score-value">{displayedScore.toLocaleString()}</span>
        </div>

        <div className="summary-stats">
          <div className="summary-stat">
            <span className="summary-stat-label">Notes hit</span>
            <span className="summary-stat-value">{notesHit}<small>/{totalNotes}</small></span>
          </div>
          <div className="summary-stat">
            <span className="summary-stat-label">Max combo</span>
            <span className="summary-stat-value">{maxCombo}<small>x</small></span>
          </div>
          <div className="summary-stat">
            <span className="summary-stat-label">Accuracy</span>
            <span className="summary-stat-value">{totalNotes > 0 ? `${accuracy}%` : '—'}</span>
          </div>
        </div>

        <SummarySpeedPicker
          midiSpeed={midiSpeed}
          nextPreset={nextPreset}
          showNext={canLevelUp}
          onSelect={applySpeed}
        />

        <div className="summary-actions">
          <button type="button" className="btn btn-primary" onClick={replaySong}>
            <IconRotateCcw size={16} />
            <span>Play again</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setGameState('menu')}
          >
            <IconMusic size={16} />
            <span>Back to songs</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const gameState = useGameStore(s => s.gameState);
  const setCurrentPitch = useGameStore(s => s.actions.setCurrentPitch);
  const [engineReady, setEngineReady] = useState(false);

  useEffect(() => {
    applyScaleFromUrl(useTunerStore);
  }, []);

  useEffect(() => {
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      const registerSw = () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      };
      if (document.readyState === 'complete') {
        registerSw();
      } else {
        window.addEventListener('load', registerSw, { once: true });
      }
    }
  }, []);

  useEffect(() => {
    if (gameState !== 'menu') {
      setEngineReady(true);
      return;
    }
    if (engineReady) return;

    let cancelled = false;
    const activate = () => {
      if (!cancelled) setEngineReady(true);
    };

    window.addEventListener('pointerdown', activate, { once: true, passive: true });
    window.addEventListener('keydown', activate, { once: true, passive: true });
    window.addEventListener('touchstart', activate, { once: true, passive: true });

    return () => {
      cancelled = true;
      window.removeEventListener('pointerdown', activate);
      window.removeEventListener('keydown', activate);
      window.removeEventListener('touchstart', activate);
    };
  }, [gameState, engineReady]);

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
        {engineReady ? (
          <Suspense fallback={<CanvasStaticPreview />}>
            <StageCanvas />
          </Suspense>
        ) : (
          <CanvasStaticPreview />
        )}
      </div>

      <div className="ui-layer">
        {gameState === 'menu' && <Menu />}
        {gameState === 'tuning' && (
          <Suspense fallback={null}>
            <Tuner />
          </Suspense>
        )}
        {(gameState === 'playing' || gameState === 'paused') && (
          <Suspense fallback={null}>
            <HUD />
          </Suspense>
        )}
        {gameState === 'summary' && <SongSummaryOverlay />}
      </div>
    </div>
  );
}
