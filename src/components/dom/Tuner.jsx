import React, { useState, useRef, useEffect } from 'react';
import useTunerStore from '../../store/tunerStore';
import useGameStore from '../../store/gameStore';
import { usePitchDetector } from '../../hooks/usePitchDetector';
import { midiToFreq, freqToMidi, getCentsDiff, midiToNoteName } from '../../utils/math';
import { SCALES } from '../../utils/scales';

export default function Tuner() {
  const setGameState = useGameStore(s => s.actions.setGameState);
  const { 
    setScale, 
    setCalibration, 
    getActiveLanes, 
    currentScaleId, 
    customNotes,
    addCustomNote,
    removeCustomNote,
    moveCustomNote 
  } = useTunerStore();
  
  const lanes = getActiveLanes();

  const [selectedNoteId, setSelectedNoteId] = useState(null);
  const [detectedFreq, setDetectedFreq] = useState(0);
  const [autoMidi, setAutoMidi] = useState(null);
  const [cents, setCents] = useState(0);
  const [noiseThreshold, setNoiseThreshold] = useState(0.005);

  const timeoutRef = useRef(null);

  // Find the selected tine note details from the active lanes
  const selectedLane = lanes.find(l => l.id === selectedNoteId);
  const selectedMidi = selectedLane ? selectedLane.midi : null;

  usePitchDetector((freq) => {
    if (freq && freq >= 30) {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      setDetectedFreq(freq);
      const nearestMidi = freqToMidi(freq);
      setAutoMidi(nearestMidi);

      const targetMidi = selectedMidi || nearestMidi;
      if (targetMidi) {
        const target = midiToFreq(targetMidi);
        setCents(getCentsDiff(target, freq));
      }
    } else {
      if (!timeoutRef.current) {
        timeoutRef.current = setTimeout(() => {
          setDetectedFreq(0);
          setAutoMidi(null);
          setCents(0);
          timeoutRef.current = null;
        }, 1200); // Hold pitch values stable for 1.2s before clearing
      }
    }
  }, noiseThreshold);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const handleSave = () => {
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
    if (Math.abs(c) < 5) return { text: 'PERFECT! ✨', className: 'perfect' };
    if (c < -5) return { text: 'TAP UP ⬆️', className: 'flat' };
    return { text: 'TAP DOWN ⬇️', className: 'sharp' };
  };

  const scaleKeys = Object.keys(SCALES);
  const currentIndex = scaleKeys.indexOf(currentScaleId);

  const selectPrevScale = () => {
    const prevIndex = (currentIndex - 1 + scaleKeys.length) % scaleKeys.length;
    setScale(scaleKeys[prevIndex]);
    setSelectedNoteId(null);
  };

  const selectNextScale = () => {
    const nextIndex = (currentIndex + 1) % scaleKeys.length;
    setScale(scaleKeys[nextIndex]);
    setSelectedNoteId(null);
  };

  const prevIndex = (currentIndex - 1 + scaleKeys.length) % scaleKeys.length;
  const nextIndex = (currentIndex + 1) % scaleKeys.length;
  const prevScaleId = scaleKeys[prevIndex];
  const nextScaleId = scaleKeys[nextIndex];

  const midis = lanes.map(l => l.midi);
  const minMidi = midis.length > 0 ? Math.min(...midis) : 60;
  const maxMidi = midis.length > 0 ? Math.max(...midis) : 72;
  const midiRange = maxMidi - minMidi || 1;

  const tuningStatus = getTuningColor(cents);
  const targetNoteName = selectedLane ? selectedLane.note : (autoMidi ? midiToNoteName(autoMidi) : null);
  const guidance = getTuningGuidance(cents);

  return (
    <div className="tuner-overlay">
      <div className="header">
        <h2>Tuning Dojo 🎋</h2>
        <div className="header-controls">
          <div className="noise-gate-control">
            <span className="noise-label">🔇 Noise Gate</span>
            <input 
              type="range" 
              min="0.001" 
              max="0.05" 
              step="0.001" 
              value={noiseThreshold} 
              onChange={e => setNoiseThreshold(parseFloat(e.target.value))} 
            />
            <span className="noise-value">{(noiseThreshold * 1000).toFixed(0)}</span>
          </div>
          
          <div className="scale-swiper">
            <button className="swiper-arrow" onClick={selectPrevScale}>◀</button>
            <div className="swiper-track">
              <span className="swiper-card side prev" onClick={selectPrevScale}>
                {SCALES[prevScaleId]?.label}
              </span>
              <span className="swiper-card active">
                {SCALES[currentScaleId]?.label}
              </span>
              <span className="swiper-card side next" onClick={selectNextScale}>
                {SCALES[nextScaleId]?.label}
              </span>
            </div>
            <button className="swiper-arrow" onClick={selectNextScale}>▶</button>
          </div>

          <button className="cartoon-btn" onClick={() => setGameState('menu')}>Done</button>
        </div>
      </div>

      <div className="tuner-split-body">
        {/* Left Side: Visual Kalimba Board */}
        <div className="tuner-left-panel">
          <div className="kalimba-board">
            <div className="kalimba-board-cartoon">
              {lanes.length > 0 ? (
                <div className="kalimba-tines-row">
                  {lanes.map(l => {
                    const heightPct = minMidi === maxMidi ? 65 : 90 - ((l.midi - minMidi) / midiRange) * 45;
                    const isActive = selectedNoteId === l.id;
                    const isDetected = autoMidi === l.midi;
                    return (
                      <div 
                        key={l.id}
                        className={`kalimba-tine-wrapper ${isActive ? 'active' : ''} ${isDetected ? 'detected' : ''}`}
                        style={{ height: `${heightPct}%` }}
                        onClick={() => setSelectedNoteId(selectedNoteId === l.id ? null : l.id)}
                      >
                        <div className="kalimba-tine-metal">
                          <div className="kalimba-tine-highlight" />
                        </div>
                        <div className="kalimba-tine-label">
                          <span className="note-name">{l.note}</span>
                          {l.calibrationOffset !== 0 && (
                            <span className="offset-badge">*{Math.round(l.calibrationOffset)}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="empty-board-message">
                  <p>Your custom board is empty! 🪹</p>
                  <p className="subtext">Add notes using the editor on the right or record a plucked tone to get started.</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Needle, Readout & Custom Editor */}
        <div className="tuner-right-panel">
          <div className="tuner-control-panel-wrapper">
            <div className="needle-area">
              <div className={`needle-wrapper ${detectedFreq > 0 ? tuningStatus : ''}`}>
                <div className="needle" style={{ transform: `rotate(${Math.max(-50, Math.min(50, cents))}deg)` }} />
                <div className="center-line" />
              </div>
              {detectedFreq > 0 ? (
                <div className={`readout-container ${tuningStatus}`}>
                  <div className="note-display">{targetNoteName}</div>
                  <div className="readout">{detectedFreq.toFixed(1)} Hz ({cents > 0 ? '+' : ''}{cents.toFixed(0)}¢)</div>
                  <div className={`guidance-badge ${guidance.className}`}>{guidance.text}</div>
                  {selectedLane ? (
                    <div className="calibration-controls">
                      <span className="calib-label">Calibrating selected Tine ({selectedLane.note})</span>
                      <button className="save-btn" onClick={handleSave}>SAVE OFFSET</button>
                    </div>
                  ) : (
                    <div className="calib-label">Auto-detecting pitch (Click a tine on the Kalimba to save calibration offset)</div>
                  )}
                </div>
              ) : (
                <p className="status-placeholder">Play a note to begin tuning...</p>
              )}
            </div>

            {/* Custom Scale Editor Toolbar */}
            {currentScaleId === 'custom' && (
              <div className="custom-editor-panel">
                <div className="editor-title">🛠️ Custom Tine Builder</div>
                
                <div className="editor-row">
                  <button 
                    className="editor-btn record-btn"
                    disabled={!detectedFreq || detectedFreq < 30}
                    onClick={() => {
                      if (autoMidi) {
                        addCustomNote(autoMidi, midiToNoteName(autoMidi));
                      }
                    }}
                  >
                    🎙️ Record Played Note ({autoMidi ? midiToNoteName(autoMidi) : 'No Tone'})
                  </button>
                </div>

                <div className="editor-row">
                  <div className="manual-selector">
                    <select id="note-pitch-select" className="cartoon-mini-select" defaultValue="60">
                      {Array.from({ length: 48 }, (_, i) => i + 40).map(m => (
                        <option key={m} value={m}>{midiToNoteName(m)} (Midi {m})</option>
                      ))}
                    </select>
                    <button 
                      className="editor-btn add-btn"
                      onClick={() => {
                        const sel = document.getElementById('note-pitch-select');
                        if (sel) {
                          const m = parseInt(sel.value);
                          addCustomNote(m, midiToNoteName(m));
                        }
                      }}
                    >
                      ➕ Add Note
                    </button>
                  </div>
                </div>

                {selectedLane && (
                  <div className="editor-row selected-actions">
                    <span className="editor-note-tag">Selected: {selectedLane.note}</span>
                    <div className="btn-group">
                      <button 
                        className="editor-btn arrow-btn"
                        onClick={() => moveCustomNote(selectedLane.id, -1)}
                      >
                        ⬅️ Move Left
                      </button>
                      <button 
                        className="editor-btn arrow-btn"
                        onClick={() => moveCustomNote(selectedLane.id, 1)}
                      >
                        ➡️ Move Right
                      </button>
                      <button 
                        className="editor-btn delete-btn"
                        onClick={() => {
                          removeCustomNote(selectedLane.id);
                          setSelectedNoteId(null);
                        }}
                      >
                        🗑️ Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}