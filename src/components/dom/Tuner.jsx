import React, { useState, useRef, useEffect, useCallback, lazy, Suspense } from 'react';
import useTunerStore from '../../store/tunerStore';
import useGameStore from '../../store/gameStore';
import { usePlayerStore } from '../../store/playerStore';
import { midiToFreq, freqToMidi, getCentsDiff, midiToNoteName } from '../../utils/math';
import { SCALES } from '../../utils/scales';
import { playKalimbaNote } from '../../utils/kalimbaAudio';
import { buildScaleShareUrl } from '../../utils/scaleShare';

const ModelSelectorModal = lazy(() => import('./ModelSelectorModal'));
import {
  IconTuning,
  IconSliders,
  IconX,
  IconChevronLeft,
  IconChevronRight,
  IconChevronDown,
  IconMic,
  IconArrowUp,
  IconArrowDown,
  IconCheck,
  IconPlus,
  IconTrash,
  IconHammer,
  IconSwapVertical,
  IconPlay,
  IconPause,
  IconUpload,
  IconLoop,
  IconRotateCcw
} from './Icons';

const PIXELS_PER_SEC = 58;
const IDLE_FREEZE_MS = 1400;

export default function Tuner() {
  const setGameState = useGameStore(s => s.actions.setGameState);
  const requestMic = useGameStore(s => s.actions.requestMic);
  const currentPitch = useGameStore(s => s.currentPitch);
  const currentPitchDb = useGameStore(s => s.currentPitchDb ?? -100);
  const activePeaks = useGameStore(s => s.activePeaks || []);
  const micStatus = useGameStore(s => s.micStatus);
  const micError = useGameStore(s => s.micError);
  const {
    setScale,
    setCalibration,
    getActiveLanes,
    getScaleInfo,
    currentScaleId,
    flippedTiers,
    toggleFlipTiers,
    addCustomNote,
    removeCustomNote,
    moveCustomNote,
    toggleCustomNoteTier,
    saveCustomInstrument
  } = useTunerStore();

  const uploadCommunitySong = usePlayerStore(s => s.actions.uploadCommunitySong);
  const updateProfile = usePlayerStore(s => s.actions.updateProfile);

  const lanes = getActiveLanes();
  const activeScaleMeta = getScaleInfo(currentScaleId);
  const isTiersFlipped = Boolean(flippedTiers?.[currentScaleId]);
  const decibelThreshold = useGameStore(s => s.decibelThreshold || -46);

  const [selectedNoteId, setSelectedNoteId] = useState(null);
  const [detectedFreq, setDetectedFreq] = useState(0);
  const [autoMidi, setAutoMidi] = useState(null);
  const [cents, setCents] = useState(0);
  const [showModelSelector, setShowModelSelector] = useState(false);
  const [showSensitivityPopover, setShowSensitivityPopover] = useState(false);

  // Downward-flowing note capsules underneath each tine (freezes when idle)
  const [rollNotes, setRollNotes] = useState([]);
  const [rollClockSec, setRollClockSec] = useState(0);
  const [isRolling, setIsRolling] = useState(false);
  const [isPlayingBack, setIsPlayingBack] = useState(false);
  const [isLooping, setIsLooping] = useState(false);
  const [activeTapLaneId, setActiveTapLaneId] = useState(null);

  // Inline save/share song & custom instrument state
  const [showSaveSongBar, setShowSaveSongBar] = useState(false);
  const [songTitleInput, setSongTitleInput] = useState('');
  const [songSavedToast, setSongSavedToast] = useState('');
  const [customInstName, setCustomInstName] = useState('');
  const [instSavedToast, setInstSavedToast] = useState('');

  const timeoutRef = useRef(null);
  const rollClockRef = useRef(0);
  const lastActivityMsRef = useRef(0);
  const onsetTrackerRef = useRef({
    notes: new Map(), // midi -> { lastSeenMs, lastOnsetMs, smoothedDb, active }
    lastAnyOnsetMs: 0,
    lastAnyMidi: null
  });
  const playbackTimersRef = useRef([]);

  const selectedLane = lanes.find(l => l.id === selectedNoteId);
  const selectedMidi = selectedLane ? selectedLane.midi : null;

  // Record a plucked or tapped note underneath its tine
  const recordRollNote = useCallback((laneIndex, midi, noteName, tuneStatusClass = 'in-tune') => {
    const now = performance.now();
    lastActivityMsRef.current = now;
    setIsRolling(true);

    const spawnTime = rollClockRef.current;
    const newEntry = {
      id: `${Date.now()}-${Math.random()}`,
      laneIndex,
      midi,
      noteName,
      rollTime: spawnTime,
      duration: 0.45,
      tuneStatusClass
    };

    setRollNotes(prev => [...prev, newEntry].slice(-120));
  }, []);

  // Advance roll clock ONLY while actively playing; freeze cleanly when idle
  useEffect(() => {
    if (!isRolling || isPlayingBack) return;
    let rafId = null;
    let prevTs = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.08, (now - prevTs) / 1000);
      prevTs = now;

      if (now - lastActivityMsRef.current > IDLE_FREEZE_MS) {
        setIsRolling(false);
        return;
      }

      rollClockRef.current += dt;
      setRollClockSec(rollClockRef.current);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isRolling, isPlayingBack]);

  useEffect(() => {
    const freq = currentPitch;
    const now = performance.now();
    const tracker = onsetTrackerRef.current;

    // Release any note whose energy dropped below gate for >= 150ms (hysteresis prevents harmonic-dip splits)
    const RELEASE_HYSTERESIS_MS = 150;
    const REATTACK_DB_JUMP = 5.5;
    const REATTACK_MIN_MS = 140;

    if (freq && freq >= 30) {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      setDetectedFreq(freq);
      const nearestMidi = freqToMidi(freq);
      setAutoMidi(nearestMidi);

      const targetMidi = selectedMidi || nearestMidi;
      let calculatedCents = 0;
      if (targetMidi) {
        const target = midiToFreq(targetMidi);
        calculatedCents = getCentsDiff(target, freq);
        setCents(calculatedCents);
      }

      // Mark active MIDI peaks present in this frame and expire silent ones
      const frameMidis = new Map();
      if (activePeaks.length > 0) {
        for (const pk of activePeaks) {
          if (pk.freq >= 30) {
            const m = freqToMidi(pk.freq);
            const prevDb = frameMidis.get(m);
            if (prevDb === undefined || pk.db > prevDb) {
              frameMidis.set(m, pk.db);
            }
          }
        }
      } else {
        frameMidis.set(nearestMidi, currentPitchDb);
      }

      for (const [m, entry] of tracker.notes.entries()) {
        if (!frameMidis.has(m) && now - entry.lastSeenMs > RELEASE_HYSTERESIS_MS) {
          entry.active = false;
        }
      }

      const matchedLane = lanes.find(l => l.midi === nearestMidi);
      if (matchedLane) {
        const peakDb = frameMidis.get(nearestMidi) ?? currentPitchDb;
        let entry = tracker.notes.get(nearestMidi);
        if (!entry) {
          entry = { lastSeenMs: now, lastOnsetMs: 0, smoothedDb: peakDb, active: false };
          tracker.notes.set(nearestMidi, entry);
        }

        const isOctaveHarmonicAfterimage =
          tracker.lastAnyMidi !== null &&
          Math.abs(nearestMidi - tracker.lastAnyMidi) === 12 &&
          now - tracker.lastAnyOnsetMs < 220;

        const isFreshOnset = !entry.active && !isOctaveHarmonicAfterimage;
        const isSharpReattack =
          entry.active &&
          now - entry.lastOnsetMs >= REATTACK_MIN_MS &&
          peakDb - entry.smoothedDb >= REATTACK_DB_JUMP;

        if (isFreshOnset || isSharpReattack) {
          entry.active = true;
          entry.lastOnsetMs = now;
          entry.smoothedDb = peakDb;
          tracker.lastAnyOnsetMs = now;
          tracker.lastAnyMidi = nearestMidi;

          let statusClass = 'in-tune';
          const absC = Math.abs(calculatedCents);
          if (absC >= 20) statusClass = 'out-tune';
          else if (absC >= 5) statusClass = 'close-tune';
          recordRollNote(matchedLane.laneIndex, matchedLane.midi, matchedLane.note, statusClass);
        } else {
          // Track decaying envelope smoothly without re-triggering
          entry.smoothedDb = entry.smoothedDb * 0.78 + peakDb * 0.22;
        }
        entry.lastSeenMs = now;
      }
    } else {
      for (const entry of tracker.notes.values()) {
        if (now - entry.lastSeenMs > RELEASE_HYSTERESIS_MS) {
          entry.active = false;
        }
      }
      if (!timeoutRef.current) {
        timeoutRef.current = setTimeout(() => {
          setDetectedFreq(0);
          setAutoMidi(null);
          setCents(0);
          timeoutRef.current = null;
        }, 2000);
      }
    }
  }, [currentPitch, currentPitchDb, activePeaks, selectedMidi, lanes, recordRollNote]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      playbackTimersRef.current.forEach(t => clearTimeout(t));
    };
  }, []);

  const stopPlayback = useCallback(() => {
    playbackTimersRef.current.forEach(t => clearTimeout(t));
    playbackTimersRef.current = [];
    setIsPlayingBack(false);
    setActiveTapLaneId(null);
  }, []);

  // Single unified rAF loop for smooth 60fps scroll + sample-synced audio/tine glow + seamless looping
  useEffect(() => {
    if (!isPlayingBack || rollNotes.length === 0) return;

    const sortedNotes = [...rollNotes].sort((a, b) => a.rollTime - b.rollTime);
    const firstTime = sortedNotes[0].rollTime;
    const lastTime = sortedNotes[sortedNotes.length - 1].rollTime;
    const phraseDurationSec = Math.max(0.6, lastTime - firstTime + 0.55);

    let cycleStartTs = performance.now();
    let playedInCycle = new Set();
    let rafId = null;

    const stepPlayback = (now) => {
      const elapsedSec = (now - cycleStartTs) / 1000;

      if (elapsedSec >= phraseDurationSec) {
        if (isLooping) {
          cycleStartTs = now;
          playedInCycle = new Set();
          rollClockRef.current = firstTime;
          setRollClockSec(firstTime);
          rafId = requestAnimationFrame(stepPlayback);
        } else {
          stopPlayback();
        }
        return;
      }

      const targetClock = firstTime + elapsedSec;
      rollClockRef.current = targetClock;
      setRollClockSec(targetClock);

      for (const n of sortedNotes) {
        if (!playedInCycle.has(n.id) && targetClock >= n.rollTime) {
          playedInCycle.add(n.id);
          playKalimbaNote(n.midi, 0.95);
          const laneMatch = lanes.find(l => l.laneIndex === n.laneIndex) || lanes.find(l => l.midi === n.midi);
          if (laneMatch) {
            setActiveTapLaneId(laneMatch.id);
            const t = setTimeout(() => {
              setActiveTapLaneId(prev => (prev === laneMatch.id ? null : prev));
            }, 260);
            playbackTimersRef.current.push(t);
          }
        }
      }

      rafId = requestAnimationFrame(stepPlayback);
    };

    rafId = requestAnimationFrame(stepPlayback);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isPlayingBack, isLooping, rollNotes, lanes, stopPlayback]);

  const handleTogglePlayback = () => {
    if (isPlayingBack) {
      stopPlayback();
      return;
    }
    if (rollNotes.length === 0) return;

    setIsRolling(false);
    const firstTime = Math.min(...rollNotes.map(n => n.rollTime));
    rollClockRef.current = firstTime;
    setRollClockSec(firstTime);
    setIsPlayingBack(true);
  };

  const handleDeleteRollNote = useCallback((noteId) => {
    setRollNotes(prev => prev.filter(n => n.id !== noteId));
  }, []);

  const handleUndoLastNote = useCallback(() => {
    setRollNotes(prev => prev.slice(0, -1));
  }, []);

  const handleSaveAndShareSong = () => {
    if (rollNotes.length === 0) return;
    const title = songTitleInput.trim() || `${activeScaleMeta?.label || 'Kalimba'} Melody`;
    const firstTime = rollNotes[0].rollTime;
    const palette = ['#4fa39b', '#e0a526', '#df644d', '#7b96c9', '#a785b0'];
    const formattedNotes = rollNotes.map((n, idx) => ({
      id: `bench-${Date.now()}-${idx}`,
      laneIndex: n.laneIndex,
      midi: n.midi,
      time: 2.0 + Math.max(0, Number((n.rollTime - firstTime).toFixed(2))),
      duration: 0.5,
      color: palette[n.laneIndex % palette.length]
    }));

    uploadCommunitySong({
      title,
      notes: formattedNotes
    });

    setShowSaveSongBar(false);
    setSongTitleInput('');
    setSongSavedToast(`Shared "${title}" to Community & Song Folio`);
    setTimeout(() => setSongSavedToast(''), 3200);
  };

  const handleSaveCustomInstrument = () => {
    const saved = saveCustomInstrument(customInstName);
    if (!saved) return;
    updateProfile({ favoriteScale: saved.label });
    setCustomInstName('');
    setInstSavedToast(`Saved "${saved.label}" to My Instruments`);
    setTimeout(() => setInstSavedToast(''), 3200);
  };

  const handleTineClick = (lane) => {
    setSelectedNoteId(selectedNoteId === lane.id ? null : lane.id);
    playKalimbaNote(lane.midi, 1.15);
    setActiveTapLaneId(lane.id);
    setTimeout(() => setActiveTapLaneId(prev => (prev === lane.id ? null : prev)), 320);
    recordRollNote(lane.laneIndex, lane.midi, lane.note, 'in-tune');
  };

  const handleSaveCalibration = () => {
    if (selectedLane) {
      setCalibration(currentScaleId, selectedLane.midi, cents);
      setSelectedNoteId(null);
    }
  };

  const getTuningColor = (c) => {
    const absCents = Math.abs(c);
    if (absCents < 5) return 'in-tune';
    if (absCents < 20) return 'close-tune';
    return 'out-of-tune';
  };

  const getTuningGuidance = (c) => {
    if (Math.abs(c) < 5) return { text: 'In tune', dir: 'ok', className: 'perfect' };
    if (c < -5) return { text: 'Tap up', dir: 'up', className: 'flat' };
    return { text: 'Tap down', dir: 'down', className: 'sharp' };
  };

  const savedInstruments = useTunerStore(s => s.savedInstruments || []);
  const scaleKeys = [...savedInstruments.map(s => s.id), ...Object.keys(SCALES)];
  const currentIndex = Math.max(0, scaleKeys.indexOf(currentScaleId));

  const handleScaleChange = (newId) => {
    setScale(newId);
    setSelectedNoteId(null);
    const meta = getScaleInfo(newId);
    if (meta?.label) {
      updateProfile({ favoriteScale: meta.label });
    }
  };

  const selectPrevScale = () => {
    const prevIndex = (currentIndex - 1 + scaleKeys.length) % scaleKeys.length;
    handleScaleChange(scaleKeys[prevIndex]);
  };

  const selectNextScale = () => {
    const nextIndex = (currentIndex + 1) % scaleKeys.length;
    handleScaleChange(scaleKeys[nextIndex]);
  };

  const midis = lanes.map(l => l.midi);
  const minMidi = midis.length > 0 ? Math.min(...midis) : 60;
  const maxMidi = midis.length > 0 ? Math.max(...midis) : 72;
  const midiRange = maxMidi - minMidi || 1;

  const tuningStatus = getTuningColor(cents);
  const targetNoteName = selectedLane ? selectedLane.note : (autoMidi ? midiToNoteName(autoMidi) : null);
  const guidance = getTuningGuidance(cents);

  const tineCount = Math.max(lanes.length, 1);
  const maxTineWidthPx = Math.max(20, Math.min(54, Math.floor(340 / tineCount)));
  const metalWidthPx = Math.max(10, Math.min(22, Math.floor(180 / tineCount)));
  const noteFontSizeRem = Math.max(0.68, Math.min(0.88, 0.65 + (16 / tineCount) * 0.14));

  return (
    <div className="tuner-overlay">
      <div className="tuner-shell with-side-rail">
        {/* Top Header Row */}
        <header className="tuner-top-nav">
          <div className="tuner-title-wrap">
            <IconTuning size={20} />
            <h2 className="tuner-main-title">Resonance Bench</h2>
          </div>

          <div className="tuner-nav-actions">
            <div className="sensitivity-control-group">
              <button
                type="button"
                className={`sensitivity-pill-btn ${showSensitivityPopover ? 'active' : ''}`}
                onClick={() => setShowSensitivityPopover(!showSensitivityPopover)}
                title="Adjust microphone gate sensitivity"
              >
                <IconSliders size={14} />
                <span>{decibelThreshold} dB</span>
              </button>
              {showSensitivityPopover && (
                <div className="sensitivity-dropdown-bubble">
                  <span className="bubble-label">Noise Sensitivity ({decibelThreshold} dB)</span>
                  <input
                    type="range"
                    min="-75"
                    max="-30"
                    step="1"
                    value={decibelThreshold}
                    onChange={e => useGameStore.setState({ decibelThreshold: parseInt(e.target.value, 10) })}
                  />
                </div>
              )}
            </div>

            <button
              type="button"
              className="tuner-exit-btn"
              onClick={() => {
                stopPlayback();
                setGameState('menu');
              }}
            >
              <IconX size={16} />
              <span>Done</span>
            </button>
          </div>
        </header>

        {/* Model Selector Bar */}
        <div className="tuner-model-bar">
          <button
            type="button"
            className="tuner-arrow-btn"
            onClick={selectPrevScale}
            aria-label="Previous Model"
          >
            <IconChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="tuner-model-trigger-btn"
            onClick={() => setShowModelSelector(true)}
            title="Switch Kalimba model"
          >
            <span className="trigger-icon">
              <IconTuning size={16} />
            </span>
            <span className="trigger-title">{activeScaleMeta?.label || currentScaleId}</span>
            <span className="trigger-caret">
              <IconChevronDown size={16} />
            </span>
          </button>
          <button
            type="button"
            className="tuner-arrow-btn"
            onClick={selectNextScale}
            aria-label="Next Model"
          >
            <IconChevronRight size={18} />
          </button>
          <button
            type="button"
            className={`tuner-flip-btn ${isTiersFlipped ? 'active' : ''}`}
            onClick={() => toggleFlipTiers(currentScaleId)}
            aria-pressed={isTiersFlipped}
            title="Flip upper and lower tine rows"
          >
            <IconSwapVertical size={16} />
            <span className="flip-btn-label">Flip Rows</span>
          </button>
        </div>

        <div className="tuner-dojo-board-unified">
          <div className="tuner-main-device-column">
            {/* Compact Precision Cent Meter Card */}
            <div className="tuner-screen-section-row">
              <div className="led-tuner-container-integrated">
                <div className="led-tuner-labels">
                  <span className="label-side">-50</span>
                  <span className="label-center">0</span>
                  <span className="label-side">+50</span>
                </div>
                <div className="cent-ruler-track" aria-hidden="true">
                  <div className="cent-ruler-line" />
                  <div className="cent-ruler-zero" />
                  {detectedFreq > 0 && (
                    <div
                      className={`cent-ruler-bead ${tuningStatus}`}
                      style={{ left: `${50 + Math.max(-50, Math.min(50, cents))}%` }}
                    />
                  )}
                </div>
                <div className="led-tuner-bars">
                  {Array.from({ length: 21 }).map((_, i) => {
                    let colorClass = 'green';
                    if (i <= 2 || i >= 18) colorClass = 'red';
                    else if ((i >= 3 && i <= 6) || (i >= 14 && i <= 17)) colorClass = 'orange';
                    if (i === 10) colorClass += ' center-bar';

                    const activeBarIndex = detectedFreq > 0 ? Math.max(0, Math.min(20, Math.round(cents / 5) + 10)) : -1;
                    const isActive = activeBarIndex === i;
                    return (
                      <div key={i} className={`led-bar ${colorClass} ${isActive ? 'active' : ''}`} />
                    );
                  })}
                </div>
                <div className="led-tuner-status">
                  {micStatus !== 'ready' ? (
                    <div className="mic-prompt-box">
                      {micStatus === 'initializing' ? (
                        <p className="led-status-text waiting">STARTING MICROPHONE...</p>
                      ) : (
                        <>
                          <p className="mic-prompt-msg">
                            {micStatus === 'denied'
                              ? 'Microphone permission blocked — allow mic access in your browser bar, then tap Retry.'
                              : micError || 'Enable microphone to tune, or tap tines below to play'}
                          </p>
                          <button type="button" className="btn btn-primary" onClick={requestMic}>
                            <IconMic size={16} />
                            <span>{micStatus === 'denied' ? 'Retry Microphone' : 'Enable Microphone'}</span>
                          </button>
                        </>
                      )}
                    </div>
                  ) : detectedFreq > 0 ? (
                    <div className={`readout-container ${tuningStatus}`}>
                      <div className="readout-row-top">
                        <span className="note-display">{targetNoteName}</span>
                        <span className="hz-display">{detectedFreq.toFixed(1)} Hz</span>
                        <span className="cents-display">
                          ({cents > 0 ? '+' : ''}
                          {cents.toFixed(0)}¢)
                        </span>
                      </div>
                      <span className={`guidance-pill ${guidance.className}`}>
                        {(guidance.dir === 'up' || guidance.dir === 'down') && <IconHammer size={13} />}
                        {guidance.dir === 'up' && <IconArrowUp size={13} />}
                        {guidance.dir === 'down' && <IconArrowDown size={13} />}
                        {guidance.dir === 'ok' && <IconCheck size={13} />}
                        <span>{guidance.text}</span>
                      </span>
                    </div>
                  ) : (
                    <p className="led-status-text waiting">STILL WATER · PLUCK OR TAP A TINE</p>
                  )}
                </div>
                <div className="tuner-telemetry-strip">
                  <span>{lanes.length} Tines</span>
                  <span>{targetNoteName ? `Target ${targetNoteName}` : 'Auto Detect'}</span>
                  <span>{detectedFreq > 0 ? `${detectedFreq.toFixed(1)} Hz` : '440 Hz Ref'}</span>
                </div>
              </div>

              {selectedLane && (
                <button type="button" className="btn btn-primary compact-save-float" onClick={handleSaveCalibration}>
                  Save Offset ({selectedLane.note})
                </button>
              )}
            </div>

            {/* Extended Kalimba Acoustic Tray: Tines on top, smaller note capsules flying downward to the bottom */}
            <div className="kalimba-stage-card extended-bottom">
              {lanes.length > 0 ? (
                <>
                  <div className="kalimba-bridge-bar" />
                  <div className="kalimba-tines-row">
                    {lanes.map((l) => {
                      const isTopRow = l.isUpperTier;
                      const staggerOffsetPct = isTopRow ? -8 : 8;
                      const rawHeightPct =
                        minMidi === maxMidi
                          ? 64
                          : 70 - ((l.midi - minMidi) / midiRange) * 24 + staggerOffsetPct;
                      const heightPct = Math.max(36, Math.min(88, rawHeightPct));
                      const isActive = selectedNoteId === l.id;
                      const isDetected = autoMidi === l.midi || activeTapLaneId === l.id;

                      let tineTuneStatus = '';
                      if (autoMidi === l.midi && detectedFreq > 0) {
                        const absCents = Math.abs(cents);
                        if (absCents < 5) tineTuneStatus = 'in-tune';
                        else if (absCents < 20) tineTuneStatus = 'close-tune';
                        else tineTuneStatus = 'out-tune';
                      } else if (activeTapLaneId === l.id) {
                        tineTuneStatus = 'in-tune';
                      }

                      const laneNotes = rollNotes.filter(n => n.laneIndex === l.laneIndex);

                      return (
                        <div
                          key={l.id}
                          className={`kalimba-tine-wrapper ${isActive ? 'active' : ''} ${
                            isDetected ? 'detected' : ''
                          } ${tineTuneStatus}`}
                          style={{
                            height: `${heightPct}%`,
                            maxWidth: `${maxTineWidthPx}px`
                          }}
                          onClick={() => handleTineClick(l)}
                        >
                          <div className="kalimba-tine-metal" style={{ width: `${metalWidthPx}px` }}>
                            <div className="kalimba-tine-highlight" />
                          </div>
                          {isDetected && (
                            <div className="tine-ripples" aria-hidden="true">
                              <span className="tine-ripple" />
                              <span className="tine-ripple second" />
                            </div>
                          )}
                          <div className="kalimba-tine-label">
                            <span className="note-name" style={{ fontSize: `${noteFontSizeRem}rem` }}>
                              {l.note}
                            </span>
                            {l.calibrationOffset !== 0 && (
                              <span className="offset-badge">*{Math.round(l.calibrationOffset)}</span>
                            )}

                            {/* Small rounded note capsules flying downward underneath each tine */}
                            <div className="waterfall-lane-container extended">
                              {laneNotes.map(b => {
                                const ageSec = rollClockSec - b.rollTime;
                                const topPx = 6 + ageSec * PIXELS_PER_SEC;
                                if (topPx < -10 || topPx > 1200) return null;
                                return (
                                  <button
                                    key={b.id}
                                    type="button"
                                    className={`waterfall-block ${b.tuneStatusClass}`}
                                    style={{ transform: `translate3d(-50%, ${topPx}px, 0)` }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteRollNote(b.id);
                                    }}
                                    aria-label={`Delete ${b.noteName} note`}
                                    title={`${b.noteName} — tap to delete`}
                                  />
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="empty-board-message">
                  <p>Your custom board is empty</p>
                  <p className="subtext">
                    Add notes using the Custom Tine Builder or record a plucked note to get started.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Side Rail: Melody Playback / Save / Share + Custom Tine Builder */}
          <aside className="tuner-side-rail">
            <div className="side-rail-card">
              <div className="side-rail-header">
                <span className="side-rail-title">Melody Notes</span>
                <span className={`roll-status-chip ${isRolling || isPlayingBack ? 'live' : ''}`}>
                  {isPlayingBack
                    ? 'Playing'
                    : isRolling
                      ? 'Flowing'
                      : rollNotes.length > 0
                        ? `Held (${rollNotes.length})`
                        : 'Ready'}
                </span>
              </div>

              <div className="side-rail-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={rollNotes.length === 0}
                  onClick={handleTogglePlayback}
                >
                  {isPlayingBack ? <IconPause size={15} /> : <IconPlay size={15} />}
                  <span>{isPlayingBack ? 'Stop' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  className={`btn btn-secondary roll-loop-btn ${isLooping ? 'active' : ''}`}
                  onClick={() => setIsLooping(v => !v)}
                  aria-pressed={isLooping}
                  aria-label="Loop playback"
                  title={isLooping ? 'Loop on' : 'Loop off'}
                >
                  <IconLoop size={15} />
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={rollNotes.length === 0}
                  onClick={() => setShowSaveSongBar(v => !v)}
                >
                  <IconUpload size={15} />
                  <span>Save Song</span>
                </button>
                {rollNotes.length > 0 && (
                  <>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={handleUndoLastNote}
                      aria-label="Undo last tone"
                      title="Undo last tone"
                    >
                      <IconRotateCcw size={15} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-subtle"
                      onClick={() => {
                        stopPlayback();
                        setRollNotes([]);
                        rollClockRef.current = 0;
                        setRollClockSec(0);
                        setIsRolling(false);
                      }}
                      aria-label="Clear notes"
                      title="Clear notes"
                    >
                      <IconTrash size={15} />
                    </button>
                  </>
                )}
              </div>

              {showSaveSongBar && (
                <div className="roll-save-bar">
                  <input
                    type="text"
                    className="studio-input"
                    maxLength={40}
                    placeholder="Song name to save & share..."
                    value={songTitleInput}
                    onChange={e => setSongTitleInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleSaveAndShareSong()}
                  />
                  <button type="button" className="btn btn-primary" onClick={handleSaveAndShareSong}>
                    Save &amp; Share
                  </button>
                </div>
              )}

              {songSavedToast && <div className="studio-inline-toast">{songSavedToast}</div>}
            </div>

            {currentScaleId === 'custom' && (
              <div className="custom-editor-panel">
                <div className="editor-title">Custom Tine Builder</div>

                <div className="editor-row">
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!detectedFreq || detectedFreq < 30}
                    onClick={() => {
                      if (autoMidi) {
                        addCustomNote(autoMidi, midiToNoteName(autoMidi));
                      }
                    }}
                  >
                    <IconMic size={16} />
                    <span>Record Played Note ({autoMidi ? midiToNoteName(autoMidi) : 'No Tone'})</span>
                  </button>
                </div>

                <div className="editor-row">
                  <div className="manual-selector">
                    <select id="note-pitch-select" className="studio-select" defaultValue="60">
                      {Array.from({ length: 48 }, (_, i) => i + 40).map(m => (
                        <option key={m} value={m}>
                          {midiToNoteName(m)} (MIDI {m})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        const sel = document.getElementById('note-pitch-select');
                        if (sel) {
                          const m = parseInt(sel.value, 10);
                          addCustomNote(m, midiToNoteName(m));
                        }
                      }}
                    >
                      <IconPlus size={16} />
                      <span>Add Note</span>
                    </button>
                  </div>
                </div>

                {selectedLane && (
                  <div className="editor-row selected-actions">
                    <span className="editor-note-tag">
                      Selected: {selectedLane.note} ({selectedLane.isUpperTier ? 'Upper' : 'Lower'} row)
                    </span>
                    <div className="btn-group">
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => moveCustomNote(selectedLane.id, -1)}
                      >
                        <IconChevronLeft size={15} />
                        <span>Left</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => moveCustomNote(selectedLane.id, 1)}
                      >
                        <span>Right</span>
                        <IconChevronRight size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => toggleCustomNoteTier(selectedLane.id)}
                      >
                        <IconSwapVertical size={15} />
                        <span>Swap Up / Down</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-subtle"
                        onClick={() => {
                          removeCustomNote(selectedLane.id);
                          setSelectedNoteId(null);
                        }}
                      >
                        <IconTrash size={15} />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Save Custom Tuning as Named Instrument */}
                <div className="editor-row custom-save-instrument-row">
                  <span className="editor-note-tag">Save as My Instrument</span>
                  <div className="manual-selector">
                    <input
                      type="text"
                      className="studio-input"
                      maxLength={32}
                      placeholder="Instrument name (e.g. Evening 9)"
                      value={customInstName}
                      onChange={e => setCustomInstName(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleSaveCustomInstrument()}
                    />
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={lanes.length === 0 || !customInstName.trim()}
                      onClick={handleSaveCustomInstrument}
                    >
                      <IconCheck size={15} />
                      <span>Save Instrument</span>
                    </button>
                  </div>
                  {instSavedToast && <div className="studio-inline-toast">{instSavedToast}</div>}
                </div>

                <div className="editor-row">
                  <button
                    type="button"
                    className="btn btn-secondary share-link-btn"
                    disabled={lanes.length === 0}
                    onClick={async () => {
                      const url = buildScaleShareUrl({ currentScaleId, activeScaleMeta, lanes });
                      try {
                        await navigator.clipboard.writeText(url);
                        setInstSavedToast('Share link copied to clipboard');
                        setTimeout(() => setInstSavedToast(''), 2500);
                      } catch {
                        window.prompt('Copy share link:', url);
                      }
                    }}
                  >
                    <span>Copy Share Link</span>
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>

      {showModelSelector && (
        <Suspense fallback={null}>
          <ModelSelectorModal
            isOpen={showModelSelector}
            onClose={() => setShowModelSelector(false)}
            currentScaleId={currentScaleId}
            onSelectScale={handleScaleChange}
          />
        </Suspense>
      )}
    </div>
  );
}
