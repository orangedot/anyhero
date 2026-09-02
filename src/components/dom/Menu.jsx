import React, { useState } from 'react';
import useGameStore from '../../store/gameStore';
import useTunerStore, { SCALES } from '../../store/tunerStore';
import { loadMidiSong } from '../../utils/midiLoader';
import { v4 as uuidv4 } from 'uuid';
import { usePlayerStore } from '../../store/playerStore';
import { getAvatarSvg } from '../../utils/avatarUtils';
import PlayerBoard from './PlayerBoard';
import SongLibrary from './SongLibrary';
import AvatarCreator from './AvatarCreator';

const SONGS = [
  { id: 'frere', label: '🔔 Frère Jacques (Easy)', url: '/frere_jaques_kalimba.mid' },
  { id: 'tetris', label: '🧱 Tetris Theme (Medium)', url: '/tetris_kalimba.mid' },
  { id: 'animal', label: '🍃 Animal Crossing (Medium)', url: '/animal_crossing_kalimba.mid' },
  { id: 'jurassic', label: '🦖 Jurassic Park (Double Tine)', url: '/jurassic_park_kalimba_double.mid' },
  { id: 'bohemian', label: '👑 Bohemian Rhapsody (Hard)', url: '/Queen - Bohemian Rhapsody.mid' }
];

export default function Menu() {
  const setGameState = useGameStore(s => s.actions.setGameState);
  const startGame = useGameStore(s => s.actions.startGame);
  const lanes = useTunerStore(s => s.getActiveLanes());
  const profile = usePlayerStore(s => s.profile);
  
  const [loadingSongId, setLoadingSongId] = useState(null);
  const [showPlayerBoard, setShowPlayerBoard] = useState(false);
  const [showSongLibrary, setShowSongLibrary] = useState(false);
  const [showAvatarCreator, setShowAvatarCreator] = useState(false);

  const scrollSpeed = useGameStore(s => s.scrollSpeed || 10);
  const setScrollSpeed = useGameStore(s => s.actions.setScrollSpeed);

  // --- Parse and Start a MIDI Song ---
  const handlePlaySong = async (song) => {
    try {
      setLoadingSongId(song.id);
      const songData = await loadMidiSong(song.url, lanes);
      startGame(songData, song.url);
    } catch (err) {
      console.error("Failed to load MIDI:", err);
      alert("Error loading MIDI file. Playing random jam instead.");
      playRandom();
    } finally {
      setLoadingSongId(null);
    }
  };

  // --- Random Song Generator ---
  const playRandom = () => {
    const notes = [];
    let time = 2.0; // Start at 2s
    const count = 50; // 50 notes
    
    for (let i = 0; i < count; i++) {
      const lane = lanes[Math.floor(Math.random() * lanes.length)];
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
    <div className="menu-overlay">
      <div className="menu-header-bar">
        <h1>KALIMBA HERO 2026</h1>
        
        {/* User Mini Profile Button */}
        <div className="user-profile-badge-btn" onClick={() => setShowPlayerBoard(true)}>
          <div 
            className="user-badge-svg"
            dangerouslySetInnerHTML={{ __html: getAvatarSvg(profile.avatar, 36) }}
          />
          <span className="badge-name">{profile.name}</span>
        </div>
      </div>

      {/* Community Action Buttons */}
      <div className="community-action-banner">
        <button className="comm-btn" onClick={() => setShowPlayerBoard(true)}>
          🌐 Global Player Board
        </button>
        <button className="comm-btn" onClick={() => setShowSongLibrary(true)}>
          🎵 Song Library & Archive.org
        </button>
        <button className="comm-btn" onClick={() => setShowAvatarCreator(true)}>
          🎨 Avatar & Profile
        </button>
      </div>

      <div className="menu-section">
        <h3>🎵 Quick Song Selection</h3>
        <div className="song-list-grid">
          {SONGS.map(song => (
            <button 
              key={song.id} 
              className="song-select-btn"
              disabled={loadingSongId !== null}
              onClick={() => handlePlaySong(song)}
            >
              {loadingSongId === song.id ? 'Loading...' : song.label}
            </button>
          ))}
          <button className="song-select-btn more-songs-btn" onClick={() => setShowSongLibrary(true)}>
            ✨ More Songs & Uploads...
          </button>
        </div>
      </div>

      <div className="menu-section speed-difficulty-section">
        <h3>⚡ Game Speed (Difficulty)</h3>
        <select 
          value={scrollSpeed} 
          onChange={e => setScrollSpeed(parseInt(e.target.value))}
          className="menu-speed-select"
        >
          <option value={4}>🐢 Practice (4)</option>
          <option value={6}>🐢 Slow (6)</option>
          <option value={10}>🧑‍✈️ Normal (10)</option>
          <option value={15}>⚡ Fast (15)</option>
          <option value={20}>🔥 Extreme (20)</option>
        </select>
      </div>

      <div className="menu-grid">
        <button onClick={() => setGameState('tuning')}>🛠 Setup & Tuning Dojo</button>
        <button className="primary" onClick={playRandom}>🎲 Random Jam (Instant)</button>
      </div>

      <div className="footer">
        Active Scale: {useTunerStore(s => SCALES[s.currentScaleId]?.label || s.currentScaleId)}
      </div>

      {/* Modal Overlays */}
      {showPlayerBoard && <PlayerBoard onClose={() => setShowPlayerBoard(false)} />}
      {showSongLibrary && <SongLibrary onClose={() => setShowSongLibrary(false)} />}
      {showAvatarCreator && <AvatarCreator onClose={() => setShowAvatarCreator(false)} />}
    </div>
  );
}