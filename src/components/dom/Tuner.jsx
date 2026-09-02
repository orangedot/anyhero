import React, { useState, useRef, useEffect } from 'react';
import useTunerStore from '../../store/tunerStore';
import useGameStore from '../../store/gameStore';
import { midiToFreq, freqToMidi, getCentsDiff, midiToNoteName } from '../../utils/math';
import { SCALES } from '../../utils/scales';

const NOTE_COLORS = [
  '#ff4757', // Red
  '#54a0ff', // Blue
  '#2ed573', // Green
  '#ffa502', // Orange
  '#9b59b6', // Purple
  '#ff6b81', // Pink
  '#1dd1a1'  // Teal
];

const getNoteColor = (midi) => {
  return NOTE_COLORS[midi % NOTE_COLORS.length];
};

export default function Tuner() {
  const setGameState = useGameStore(s => s.actions.setGameState);
  const currentPitch = useGameStore(s => s.currentPitch);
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
  const decibelThreshold = useGameStore(s => s.decibelThreshold || -46);

  const [selectedNoteId, setSelectedNoteId] = useState(null);
  const [detectedFreq, setDetectedFreq] = useState(0);
  const [autoMidi, setAutoMidi] = useState(null);
  const [cents, setCents] = useState(0);
  const [waterfallBlocks, setWaterfallBlocks] = useState([]);

  const timeoutRef = useRef(null);

  // Find the selected tine note details from the active lanes
  const selectedLane = lanes.find(l => l.id === selectedNoteId);
  const selectedMidi = selectedLane ? selectedLane.midi : null;

  // Cleanup old waterfall blocks periodically
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setWaterfallBlocks(prev => prev.filter(b => now - b.time < 2500));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const freq = currentPitch;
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

      // Add a waterfall block if it matches a tine in the active scale
      const matchedLane = lanes.find(l => l.midi === nearestMidi);
      if (matchedLane) {
        setWaterfallBlocks(prev => {
          // Debounce pluck block spawns on the same tine to 250ms
          const laneBlocks = prev.filter(b => b.laneId === matchedLane.id);
          const lastBlock = laneBlocks[0];
          if (lastBlock && (Date.now() - lastBlock.time < 250)) {
            return prev;
          }

          let colorClass = 'in-tune';
          const absC = Math.abs(calculatedCents);
          if (absC >= 20) colorClass = 'out-tune';
          else if (absC >= 5) colorClass = 'close-tune';

          const newBlock = {
            id: `${Date.now()}-${Math.random()}`,
            laneId: matchedLane.id,
            colorClass,
            time: Date.now()
          };
          return [newBlock, ...prev].slice(0, 40);
        });
      }
    } else {
      if (!timeoutRef.current) {
        timeoutRef.current = setTimeout(() => {
          setDetectedFreq(0);
          setAutoMidi(null);
          setCents(0);
          timeoutRef.current = null;
        }, 2000); // Hold pitch values stable for 2.0s before clearing
      }
    }
  }, [currentPitch, selectedMidi, lanes]);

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
            <span className="noise-label">🔇 Sensitivity</span>
            <input 
              type="range" 
              min="-75" 
              max="-30" 
              step="1" 
              value={decibelThreshold} 
              onChange={e => useGameStore.setState({ decibelThreshold: parseInt(e.target.value) })} 
            />
            <span className="noise-value">{decibelThreshold} dB</span>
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

      <div className="tuner-dojo-board-unified">
        {/* Main Column: The Smart Kalimba Instrument (Tuner + Board) */}
        <div className="tuner-main-device-column">
          <div className="kalimba-board-cartoon-unified">
            {/* Tuner Screen & Floating Sidebar Row */}
            <div className="tuner-screen-section-row">
              {/* Integrated LED Tuner Screen */}
              <div className="led-tuner-container-integrated">
                <div className="led-tuner-labels">
                  <span className="label-side">-50</span>
                  <span className="label-center">0</span>
                  <span className="label-side">+50</span>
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
                      <div 
                        key={i} 
                        className={`led-bar ${colorClass} ${isActive ? 'active' : ''}`}
                      />
                    );
                  })}
                </div>
                <div className="led-tuner-status">
                  {detectedFreq > 0 ? (
                    <div className={`readout-container ${tuningStatus}`}>
                      <div className="readout-row-top">
                        <span className="note-display">
                          {targetNoteName}
                          <span className={`guidance-arrow-inline ${guidance.className}`}>
                            {guidance.text.includes('DOWN') ? ' ⬇️' : guidance.text.includes('UP') ? ' ⬆️' : ' ✅'}
                          </span>
                        </span>
                        <span className="hz-display">{detectedFreq.toFixed(1)} Hz</span>
                        <span className="cents-display">({cents > 0 ? '+' : ''}{cents.toFixed(0)}¢)</span>
                      </div>
                    </div>
                  ) : (
                    <div className="waiting-container">
                      <p className="led-status-text waiting">WAITING</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Compact Save Offset Button floating next to the screen box */}
              {selectedLane && (
                <button className="save-btn-neon compact-save-float" onClick={handleSave}>
                  SAVE OFFSET
                </button>
              )}
            </div>

            {/* Kalimba Tines Row */}
            {lanes.length > 0 ? (
              <div className="kalimba-tines-row">
                {lanes.map((l, i) => {
                  const isTopRow = i % 2 === 1;
                  const staggerOffsetPct = isTopRow ? -18 : 18;
                  const heightPct = minMidi === maxMidi ? 65 : 72 - ((l.midi - minMidi) / midiRange) * 28 + staggerOffsetPct;
                  const isActive = selectedNoteId === l.id;
                  const isDetected = autoMidi === l.midi;
                  
                  // Compute tine-specific tuning color if detected
                  let tineTuneStatus = '';
                  if (isDetected && detectedFreq > 0) {
                    const absCents = Math.abs(cents);
                    if (absCents < 5) tineTuneStatus = 'in-tune';
                    else if (absCents < 20) tineTuneStatus = 'close-tune';
                    else tineTuneStatus = 'out-tune';
                  }

                  return (
                    <div 
                      key={l.id}
                      className={`kalimba-tine-wrapper ${isActive ? 'active' : ''} ${isDetected ? 'detected' : ''} ${tineTuneStatus}`}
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

                        {/* Waterfall Roll Container */}
                        <div className="waterfall-lane-container">
                          {waterfallBlocks
                            .filter(b => b.laneId === l.id)
                            .map(b => (
                              <div key={b.id} className={`waterfall-block ${b.colorClass}`} />
                            ))
                          }
                        </div>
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

        {/* Side Column: Custom Tine Builder (Only if scale is Custom) */}
        {currentScaleId === 'custom' && (
          <div className="tuner-side-column">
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
          </div>
        )}
      </div>
    </div>
  );
}