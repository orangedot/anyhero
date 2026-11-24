import React, { useState, useEffect } from 'react';
import useGameStore from '../../store/gameStore';
import useTunerStore from '../../store/tunerStore';
import { usePlayerStore } from '../../store/playerStore';
import { loadMidiSong } from '../../utils/midiLoader';
import { SCALES } from '../../utils/scales';
import { SPEEDS, speedLabel } from '../../utils/gameSpeeds';
import { v4 as uuidv4 } from 'uuid';
import ModelSelectorModal from './ModelSelectorModal';
import ModalDialog from './ModalDialog';
import {
  IconPlay,
  IconPause,
  IconRotateCcw,
  IconX,
  IconTuning,
  IconMic,
  IconMicOff,
  IconChevronDown
} from './Icons';

const ACOUSTIC_COLORS = ['#4fa39b', '#e0a526', '#df644d', '#7b96c9', '#a785b0'];

function buildRandomSong(lanes) {
  const notes = [];
  let time = 0.6;
  for (let i = 0; i < 50; i++) {
    const lane = lanes[Math.floor(Math.random() * lanes.length)];
    notes.push({
      id: uuidv4(),
      laneIndex: lane.laneIndex,
      midi: lane.midi,
      time,
      duration: 0.5,
      color: ACOUSTIC_COLORS[lane.laneIndex % ACOUSTIC_COLORS.length]
    });
    time += Math.random() > 0.7 ? 0.5 : 0.25;
  }
  return { notes, duration: time + 0.6 };
}

function ReadyOverlay({
  songTime,
  songTitle,
  instrumentLabel,
  mic,
  micStatus,
  demoMode,
  onEnableMic,
  onUseDemo
}) {
  const count = Math.max(1, Math.ceil(-songTime));
  const micReady = micStatus === 'ready';
  const micBlocked = micStatus === 'denied' || micStatus === 'error';

  return (
    <div className="ready-overlay">
      <div className="ready-card">
        <span className="ready-eyebrow">Get ready</span>
        <h2 className="ready-song-title">{songTitle}</h2>
        <span className="ready-instrument">
          <IconTuning size={16} />
          <span>{instrumentLabel}</span>
        </span>
        <span className="ready-count" key={count}>
          {count}
        </span>
        {demoMode ? (
          <span className="ready-mic on">
            <IconPlay size={15} />
            <span>Demo mode — no microphone needed</span>
          </span>
        ) : !micReady ? (
          <>
            <button type="button" className="ready-mic-btn" onClick={onEnableMic}>
              <IconMicOff size={15} />
              <span>
                {micStatus === 'initializing'
                  ? 'Starting microphone…'
                  : micBlocked
                    ? 'Microphone blocked — tap to retry'
                    : 'Microphone off — tap to enable'}
              </span>
            </button>
            <span className="ready-hint">
              The countdown starts when the microphone is ready.
            </span>
            <button type="button" className="ready-demo-link" onClick={onUseDemo}>
              Watch demo instead
            </button>
          </>
        ) : (
          <span className={`ready-mic ${mic ? 'on' : ''}`}>
            <IconMic size={15} />
            <span>{mic ? 'Hearing your kalimba' : 'Pluck a tine to test your mic'}</span>
          </span>
        )}
      </div>
    </div>
  );
}

function MicStatusPill({ demoMode, micStatus, onEnableMic }) {
  if (demoMode) return null;
  if (micStatus === 'ready') {
    return (
      <span className="hud-chip hud-chip-ok" title="Microphone is live">
        <IconMic size={14} />
        <span>Mic live</span>
      </span>
    );
  }
  if (micStatus === 'initializing') {
    return (
      <span className="hud-chip" title="Starting microphone">
        <IconMic size={14} />
        <span>Mic…</span>
      </span>
    );
  }
  const blocked = micStatus === 'denied' || micStatus === 'error';
  return (
    <button
      type="button"
      className={`hud-chip ${blocked ? 'hud-chip-danger' : ''}`}
      onClick={onEnableMic}
      aria-label={blocked ? 'Microphone blocked — retry' : 'Enable microphone'}
      title={blocked ? 'Microphone blocked — tap to retry' : 'Enable microphone'}
    >
      <IconMicOff size={14} />
      <span>{blocked ? 'Mic off' : 'Enable mic'}</span>
    </button>
  );
}

export default function HUD() {
  const score = useGameStore(s => s.score);
  const combo = useGameStore(s => s.combo);
  const gameState = useGameStore(s => s.gameState);
  const songTime = useGameStore(s => s.songTime);
  const currentSongUrl = useGameStore(s => s.currentSongUrl);
  const songLabel = useGameStore(s => s.lastPlayedSong?.label)
    || (currentSongUrl === 'random' ? 'Random Jam' : 'Kalimba piece');
  const midiSpeed = useGameStore(s => s.midiSpeed || 1.0);
  const demoMode = useGameStore(s => s.demoMode);
  const micStatus = useGameStore(s => s.micStatus);
  const micActive = useGameStore(s => (s.activeFreqs || []).length > 0);
  const { setGameState, startGame, pauseGame, resumeGame, replaySong, setScrollSpeed, setMidiSpeed, toggleDemoMode, requestMic } =
    useGameStore(s => s.actions);

  const currentScaleId = useTunerStore(s => s.currentScaleId);
  const setScale = useTunerStore(s => s.setScale);
  const getScaleInfo = useTunerStore(s => s.getScaleInfo);
  const updateProfile = usePlayerStore(s => s.actions.updateProfile);

  const [showModelSelector, setShowModelSelector] = useState(false);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const isPaused = gameState === 'paused';
  const instrumentLabel = getScaleInfo(currentScaleId)?.label || currentScaleId;

  useEffect(() => {
    if (!showSpeedMenu) return undefined;
    const closeMenu = (event) => {
      if (!event.target.closest?.('.hud-speed-wrap')) setShowSpeedMenu(false);
    };
    const onEscape = (event) => {
      if (event.key === 'Escape') setShowSpeedMenu(false);
    };
    document.addEventListener('pointerdown', closeMenu);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('pointerdown', closeMenu);
      document.removeEventListener('keydown', onEscape);
    };
  }, [showSpeedMenu]);

  const applySpeed = (preset) => {
    setScrollSpeed(preset.value);
    setMidiSpeed(preset.midiSpeed);
    setShowSpeedMenu(false);
  };

  // Spacebar toggles play/pause while playing or paused (ignoring text inputs / open model sheet)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code !== 'Space' || showModelSelector) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      if (gameState === 'playing') pauseGame();
      else if (gameState === 'paused') resumeGame();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, pauseGame, resumeGame, showModelSelector]);

  const handleScaleChange = async (newScaleId) => {
    setScale(newScaleId);
    if (SCALES[newScaleId]?.label) updateProfile({ favoriteScale: SCALES[newScaleId].label });
    const lanes = useTunerStore.getState().getActiveLanes();
    if (currentSongUrl && currentSongUrl !== 'random' && currentSongUrl.startsWith('/')) {
      const songData = await loadMidiSong(currentSongUrl, lanes);
      const meta = useGameStore.getState().lastPlayedSong;
      startGame(songData, currentSongUrl, meta ? { ...meta, url: currentSongUrl } : null);
    } else {
      startGame(buildRandomSong(lanes), 'random', {
        id: 'random',
        label: 'Random Jam',
        hint: 'Free Water · Instant',
        url: 'random',
        source: 'builtin'
      });
    }
  };

  return (
    <div className="hud-overlay">
      <div className="hud-top-bar">
        <div className="hud-score-container">
          <span className="hud-score-label">Score</span>
          <span className="hud-score-value">{score.toLocaleString()}</span>
        </div>

        <div className="hud-song-container">
          <span className="hud-song-label">Now playing</span>
          <span className="hud-song-title" title={songLabel}>{songLabel}</span>
        </div>

        <div className="hud-right-actions">
          <div className="hud-speed-wrap">
            <button
              type="button"
              className="hud-speed-btn"
              onClick={() => setShowSpeedMenu(open => !open)}
              aria-haspopup="menu"
              aria-expanded={showSpeedMenu}
              aria-label={`Playback speed ${speedLabel(midiSpeed)}`}
              title="Playback speed"
            >
              <span>{speedLabel(midiSpeed)}</span>
              <IconChevronDown size={12} />
            </button>
            {showSpeedMenu && (
              <div className="hud-speed-menu" role="menu" aria-label="Playback speed">
                {SPEEDS.map(preset => (
                  <button
                    key={preset.value}
                    type="button"
                    role="menuitemradio"
                    aria-checked={Math.abs(midiSpeed - preset.midiSpeed) < 0.05}
                    className={`hud-speed-option ${Math.abs(midiSpeed - preset.midiSpeed) < 0.05 ? 'active' : ''}`}
                    onClick={() => applySpeed(preset)}
                  >
                    <span>{preset.label}</span>
                    <small>{preset.hint}</small>
                  </button>
                ))}
              </div>
            )}
          </div>

          <MicStatusPill demoMode={demoMode} micStatus={micStatus} onEnableMic={requestMic} />

          {demoMode && (
            <button
              type="button"
              className="hud-demo-pill"
              onClick={toggleDemoMode}
              title="Demo auto-play active — tap to switch to live mic"
            >
              Demo
            </button>
          )}
          <button
            type="button"
            className="hud-pause-btn"
            onClick={isPaused ? resumeGame : pauseGame}
            aria-label={isPaused ? 'Resume' : 'Pause'}
          >
            {isPaused ? <IconPlay size={18} /> : <IconPause size={18} />}
          </button>
        </div>
      </div>

      {combo > 5 && !isPaused && <div className="combo-pill">{combo}x Combo</div>}

      {songTime < 0 && !isPaused && (
        <ReadyOverlay
          songTime={songTime}
          songTitle={songLabel}
          instrumentLabel={instrumentLabel}
          mic={micActive}
          micStatus={micStatus}
          demoMode={demoMode}
          onEnableMic={requestMic}
          onUseDemo={() => toggleDemoMode()}
        />
      )}

      <ModalDialog
        isOpen={isPaused}
        onClose={resumeGame}
        titleId="pause-dialog-title"
        variant="sheet"
        className="pause-sheet"
      >
        <div className="sheet-drag-handle" />
        <div className="dialog-header">
          <div className="dialog-title-wrap">
            <h3 id="pause-dialog-title">Paused</h3>
            <span className="pause-song-title">{songLabel}</span>
          </div>
          <button type="button" className="btn-icon" onClick={resumeGame} aria-label="Resume">
            <IconX size={18} />
          </button>
        </div>

        <div className="dialog-scroll-body">
          <div className="pause-actions">
            <button type="button" className="btn btn-primary" onClick={resumeGame}>
              <IconPlay size={16} />
              <span>Resume</span>
            </button>
            <div className="pause-row">
              <button type="button" className="btn btn-secondary" onClick={replaySong}>
                <IconRotateCcw size={15} />
                <span>Restart</span>
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setGameState('menu')}>
                <IconX size={15} />
                <span>Quit</span>
              </button>
            </div>
          </div>

          <span className="pause-label">Instrument</span>
          <button
            type="button"
            className="avatar-scale-picker-btn"
            onClick={() => setShowModelSelector(true)}
          >
            <span className="scale-picker-left">
              <IconTuning size={16} />
              <span className="scale-picker-name">{instrumentLabel}</span>
            </span>
            <span className="change-hint">
              Change <IconChevronDown size={13} />
            </span>
          </button>

          <span className="pause-label">Mode</span>
          <button
            type="button"
            className={`avatar-scale-picker-btn ${demoMode ? 'is-demo-active' : ''}`}
            onClick={toggleDemoMode}
            aria-pressed={demoMode}
          >
            <span className="scale-picker-left">
              <IconPlay size={16} />
              <span className="scale-picker-name">Demo mode</span>
            </span>
            <span className="change-hint">{demoMode ? 'On' : 'Off'}</span>
          </button>

          <span className="pause-label">Speed</span>
          <div className="speed-pills-row">
            {SPEEDS.map(preset => (
              <button
                key={preset.value}
                type="button"
                className={`speed-pill ${Math.abs(midiSpeed - preset.midiSpeed) < 0.05 ? 'active' : ''}`}
                onClick={() => applySpeed(preset)}
                title={`${preset.hint} playback`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </ModalDialog>

      <ModelSelectorModal
        isOpen={showModelSelector}
        onClose={() => setShowModelSelector(false)}
        currentScaleId={currentScaleId}
        onSelectScale={handleScaleChange}
      />
    </div>
  );
}
