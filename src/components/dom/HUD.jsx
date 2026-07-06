import React, { useState } from 'react';
import useGameStore from '../../store/gameStore';
import useTunerStore from '../../store/tunerStore';
import { loadMidiSong } from '../../utils/midiLoader';
import { SCALES } from '../../utils/scales';
import { v4 as uuidv4 } from 'uuid';

const LANE_COLORS = [
  '#ff4757', // Red
  '#54a0ff', // Blue
  '#2ed573', // Green
  '#ffa502', // Orange
  '#9b59b6', // Purple
  '#ff6b81', // Pink
  '#1dd1a1'  // Teal
];

const SONGS = [
  { label: '🎲 Random Jam', url: 'random' },
  { label: '🔔 Frère Jacques', url: '/frere_jaques_kalimba.mid' },
  { label: '🧱 Tetris Theme', url: '/tetris_kalimba.mid' },
  { label: '🍃 Animal Crossing', url: '/animal_crossing_kalimba.mid' },
  { label: '🦖 Jurassic Park', url: '/jurassic_park_kalimba_double.mid' },
  { label: '👑 Bohemian Rhapsody', url: '/Queen - Bohemian Rhapsody.mid' }
];

export default function HUD() {
  const { score, combo, health, currentSongUrl, scrollSpeed, playedMidi } = useGameStore();
  const setGameState = useGameStore(s => s.actions.setGameState);
  const startGame = useGameStore(s => s.actions.startGame);
  const { setScrollSpeed } = useGameStore(s => s.actions);
  
  const { currentScaleId, setScale, getActiveLanes } = useTunerStore();
  const lanes = getActiveLanes();

  const [isOpen, setIsOpen] = useState(false);

  const handleScaleChange = async (newScaleId) => {
    setScale(newScaleId);
    const updatedLanes = useTunerStore.getState().getActiveLanes();
    if (currentSongUrl && currentSongUrl !== 'random') {
      const songData = await loadMidiSong(currentSongUrl, updatedLanes);
      startGame(songData, currentSongUrl);
    } else {
      playRandom(updatedLanes);
    }
  };

  const handleSongChange = async (url) => {
    if (url === 'random') {
      playRandom(lanes);
    } else {
      const songData = await loadMidiSong(url, lanes);
      startGame(songData, url);
    }
  };

  const playRandom = (activeLanes) => {
    const notes = [];
    let time = 2.0;
    const count = 50;
    for (let i = 0; i < count; i++) {
      const lane = activeLanes[Math.floor(Math.random() * activeLanes.length)];
      notes.push({
        id: uuidv4(),
        laneIndex: lane.laneIndex,
        midi: lane.midi,
        time: time,
        duration: 0.5,
        color: `hsl(${Math.random() * 360}, 80%, 60%)`
      });
      time += Math.random() > 0.7 ? 0.5 : 0.25; 
    }
    startGame({ notes, duration: time + 2 }, 'random');
  };

  return (
    <div className="hud-overlay-neon">
      <div className="hud-top-bar">
        {/* Neon Score Container */}
        <div className="hud-score-container">
          <span className="hud-score-label">SCORE</span>
          <span className="hud-score-value">{score.toLocaleString()}</span>
        </div>

        {/* Center Header with Title and Stop Capsule */}
        <div className="hud-center-header">
          <span className="hud-header-title">KALIMBA HERO</span>
          <button className="hud-btn-stop-capsule" onClick={() => setGameState('menu')}>STOP</button>
        </div>

        {/* Floating Controls (Top Right) */}
        <div className="hud-floating-controls">
          <button className="hud-toggle-btn-neon" onClick={() => setIsOpen(!isOpen)}>
            ⚙️ {isOpen ? 'Close' : 'Quick Menu'}
          </button>
          
          {isOpen && (
            <div className="hud-dropdown-menu-neon">
              <div className="menu-item-neon">
                <label>🎵 Song</label>
                <select 
                  value={currentSongUrl || 'random'} 
                  onChange={e => handleSongChange(e.target.value)}
                >
                  {SONGS.map(s => (
                    <option key={s.url} value={s.url}>{s.label}</option>
                  ))}
                </select>
              </div>

              <div className="menu-item-neon">
                <label>🎋 Scale</label>
                <select 
                  value={currentScaleId} 
                  onChange={e => handleScaleChange(e.target.value)}
                >
                  {Object.keys(SCALES).map(id => (
                    <option key={id} value={id}>{SCALES[id].label}</option>
                  ))}
                </select>
              </div>

              <div className="menu-item-neon">
                <label>⚡ Speed (Difficulty)</label>
                <select 
                  value={scrollSpeed || 10} 
                  onChange={e => setScrollSpeed(parseInt(e.target.value))}
                >
                  <option value={6}>🐢 Slow</option>
                  <option value={10}>🧑‍✈️ Normal</option>
                  <option value={15}>⚡ Fast</option>
                  <option value={20}>🔥 Extreme</option>
                </select>
              </div>
            </div>
          )}
        </div>
      </div>

      {combo > 5 && (
        <div className="combo-splash-neon">
          {combo}x COMBO!
        </div>
      )}

      {/* Bottom Tine Dashboard Panel */}
      <div className="hud-bottom-tines-bar">
        {lanes.map((lane, i) => {
          const isActive = playedMidi === lane.midi;
          const laneColor = LANE_COLORS[i % LANE_COLORS.length];
          return (
            <div 
              key={lane.id + i} 
              className={`hud-tine-circle ${isActive ? 'active' : ''}`}
              style={{ 
                borderColor: isActive ? laneColor : '#3e3d48',
                color: isActive ? '#ffffff' : '#8f8e9c',
                backgroundColor: isActive ? laneColor : 'rgba(15, 12, 28, 0.75)',
                boxShadow: isActive ? `0 0 18px ${laneColor}, inset 0 0 10px rgba(255,255,255,0.2)` : 'none'
              }}
            >
              {lane.note}
            </div>
          );
        })}
      </div>
    </div>
  );
}