import React, { useState } from 'react';
import useGameStore from '../../store/gameStore';
import useTunerStore, { SCALES } from '../../store/tunerStore';
import { loadMidiSong } from '../../utils/midiLoader';
import { v4 as uuidv4 } from 'uuid';
import { usePlayerStore } from '../../store/playerStore';
import { getAvatarSvg } from '../../utils/avatarUtils';
import { useTheme } from '../../utils/theme';
import PlayerBoard from './PlayerBoard';
import SongLibrary from './SongLibrary';
import AvatarCreator from './AvatarCreator';
import ModelSelectorModal from './ModelSelectorModal';
import {
  IconMusic,
  IconPlay,
  IconChevronDown,
  IconChevronRight,
  IconHome,
  IconTuning,
  IconUsers,
  IconUser,
  IconSun,
  IconMoon,
  IconHankoSeal
} from './Icons';

const SONGS = [
  { id: 'frere', label: 'Frère Jacques', hint: 'Gentle · Easy', url: '/frere_jaques_kalimba.mid' },
  { id: 'tetris', label: 'Tetris Theme', hint: 'Rhythmic · Medium', url: '/tetris_kalimba.mid' },
  { id: 'animal', label: 'Animal Crossing', hint: 'Pastoral · Medium', url: '/animal_crossing_kalimba.mid' },
  { id: 'jurassic', label: 'Jurassic Park', hint: 'Harmonic · Double tine', url: '/jurassic_park_kalimba_double.mid' },
  { id: 'bohemian', label: 'Bohemian Rhapsody', hint: 'Ballad · Hard', url: '/Queen - Bohemian Rhapsody.mid' },
  { id: 'random', label: 'Random Jam', hint: 'Free Water · Instant', url: 'random' }
];

const SPEEDS = [
  { value: 4, label: 'Practice' },
  { value: 6, label: 'Slow' },
  { value: 10, label: 'Normal' },
  { value: 15, label: 'Fast' },
  { value: 20, label: 'Pro' }
];

const ACOUSTIC_COLORS = ['#4fa39b', '#e0a526', '#df644d', '#7b96c9', '#a785b0'];

export default function Menu() {
  const setGameState = useGameStore(s => s.actions.setGameState);
  const startGame = useGameStore(s => s.actions.startGame);
  const requestMic = useGameStore(s => s.actions.requestMic);
  const scrollSpeed = useGameStore(s => s.scrollSpeed || 10);
  const setScrollSpeed = useGameStore(s => s.actions.setScrollSpeed);
  const currentScaleId = useTunerStore(s => s.currentScaleId);
  const setScale = useTunerStore(s => s.setScale);
  const getScaleInfo = useTunerStore(s => s.getScaleInfo);
  const lanes = useTunerStore(s => s.getActiveLanes());
  const activeScaleMeta = getScaleInfo(currentScaleId);
  const profile = usePlayerStore(s => s.profile);
  const updateProfile = usePlayerStore(s => s.actions.updateProfile);
  const { resolvedTheme, toggleTheme } = useTheme();

  const [selectedSongId, setSelectedSongId] = useState('frere');
  const [loading, setLoading] = useState(false);
  const [showPlayerBoard, setShowPlayerBoard] = useState(false);
  const [showSongLibrary, setShowSongLibrary] = useState(false);
  const [showAvatarCreator, setShowAvatarCreator] = useState(false);
  const [showModelSelector, setShowModelSelector] = useState(false);

  const selectedSong = SONGS.find(s => s.id === selectedSongId) || SONGS[0];

  const handleScaleSelect = (newScaleId) => {
    setScale(newScaleId);
    const label = getScaleInfo(newScaleId)?.label;
    if (label) updateProfile({ favoriteScale: label });
  };

  const playRandom = () => {
    const notes = [];
    let time = 2.0;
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
    startGame({ notes, duration: time + 2 }, 'random');
  };

  const handlePlay = async () => {
    requestMic();
    if (lanes.length === 0) {
      setGameState('tuning');
      return;
    }
    if (selectedSong.url === 'random') return playRandom();
    try {
      setLoading(true);
      const songData = await loadMidiSong(selectedSong.url, lanes);
      startGame(songData, selectedSong.url);
    } catch (err) {
      console.error('Failed to load MIDI:', err);
      alert('Error loading MIDI file. Playing random jam instead.');
      playRandom();
    } finally {
      setLoading(false);
    }
  };

  const openTuner = () => {
    requestMic();
    setGameState('tuning');
  };

  return (
    <div className="menu-overlay">
      {/* Hanging Japanese-Style Colophon Paper Strip on Wide Workbench Viewports */}
      <aside className="workbench-colophon-strip" aria-hidden="true">
        <span className="colophon-vertical-text">
          UKIGUMO WORKSHOP FOR RESONANT TINES &amp; FLOATING INK · TRAY NO. 1
        </span>
        <span className="colophon-chop">
          <IconHankoSeal label="印" size={24} />
        </span>
      </aside>

      {/* Top Studio Navigation Bar */}
      <header className="studio-topbar">
        <div className="studio-brand">
          <span className="studio-brand-mark">
            <IconMusic size={18} />
          </span>
          <h1>Kalimba Hero</h1>
          <span className="studio-seal-stamp" aria-hidden="true" title={`${lanes.length || 9} active tines`}>
            <IconHankoSeal label={lanes.length || 'B9'} size={26} />
          </span>
        </div>

        <nav className="top-nav-links" aria-label="Primary navigation">
          <button type="button" className="top-nav-pill active">
            <IconHome size={16} />
            <span>Play</span>
          </button>
          <button type="button" className="top-nav-pill" onClick={openTuner}>
            <IconTuning size={16} />
            <span>Tune</span>
          </button>
          <button type="button" className="top-nav-pill" onClick={() => setShowPlayerBoard(true)}>
            <IconUsers size={16} />
            <span>Community</span>
          </button>
        </nav>

        <div className="topbar-right-actions">
          <button
            type="button"
            className="theme-toggle-btn"
            onClick={toggleTheme}
            aria-label={resolvedTheme === 'dark' ? 'Switch to morning light workbench' : 'Switch to evening walnut workbench'}
            title={resolvedTheme === 'dark' ? 'Morning paper light' : 'Evening walnut lamp'}
          >
            {resolvedTheme === 'dark' ? <IconSun size={17} /> : <IconMoon size={17} />}
          </button>

          <button
            type="button"
            className="user-profile-badge-btn"
            onClick={() => setShowAvatarCreator(true)}
            aria-label="Open player profile"
          >
            <div
              className="user-badge-svg"
              dangerouslySetInnerHTML={{ __html: getAvatarSvg(profile.avatar, 32) }}
            />
            <span className="badge-name">{profile.name}</span>
          </button>
        </div>
      </header>

      {/* Main Responsive Studio Stage */}
      <main className="menu-workspace">
        <div className="menu-primary-col">
          {/* Corner Paper Slip with Poetic Line & Small-Caps Microcopy */}
          <div className="workbench-paper-slip">
            <span className="paper-slip-eyebrow">SUMINAGASHI · THE ACOUSTIC TRAY</span>
            <p className="studio-poetic-line">
              Steel tines over still water. Every pluck leaves a ring.
            </p>
            <span className="paper-slip-instructions">
              PLUCK A TINE TO STRIKE · SPACEBAR TO DAMPEN
            </span>
          </div>

          <button
            type="button"
            className="menu-model-picker-btn"
            onClick={() => setShowModelSelector(true)}
          >
            <div className="model-picker-info">
              <span className="model-picker-icon">
                <IconHome size={18} />
              </span>
              <div className="model-picker-text-wrap">
                <span className="model-picker-name">{activeScaleMeta?.label || currentScaleId}</span>
                <span className="model-picker-meta">
                  {lanes.length} spring-steel tines · {activeScaleMeta?.category || 'Instrument'}
                </span>
              </div>
            </div>
            <span className="model-picker-action-tag">
              Switch
              <IconChevronDown size={14} />
            </span>
          </button>

          <button type="button" className="menu-play-btn" onClick={handlePlay} disabled={loading}>
            <span className="menu-play-icon">
              <IconPlay size={20} />
            </span>
            <span className="menu-play-text">
              <strong>{loading ? 'Preparing Tray...' : 'Play Piece'}</strong>
              <small>{selectedSong.label} · {selectedSong.hint}</small>
            </span>
          </button>

          <section className="menu-section-block">
            <div className="menu-section-head">
              <span>Tempo &amp; Cadence</span>
            </div>
            <div className="speed-pills-row">
              {SPEEDS.map(s => (
                <button
                  key={s.value}
                  type="button"
                  className={`speed-pill ${scrollSpeed === s.value ? 'active' : ''}`}
                  onClick={() => setScrollSpeed(s.value)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </section>
        </div>

        <section className="menu-songs-col">
          <div className="menu-section-head">
            <span>Repertoire Folio</span>
            <button type="button" className="menu-link-btn" onClick={() => setShowSongLibrary(true)}>
              Open folio
              <IconChevronRight size={15} />
            </button>
          </div>

          {/* Mobile Horizontal Chips */}
          <div className="song-chip-row">
            {SONGS.map(s => (
              <button
                key={s.id}
                type="button"
                data-song-id={s.id}
                className={`song-chip ${s.id === selectedSongId ? 'active' : ''}`}
                onClick={() => setSelectedSongId(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* Tablet/Desktop Song Panel */}
          <div className="song-desktop-panel">
            {SONGS.map(s => (
              <button
                key={s.id}
                type="button"
                data-song-id={s.id}
                className={`song-list-item ${s.id === selectedSongId ? 'active' : ''}`}
                onClick={() => setSelectedSongId(s.id)}
              >
                <span className="song-list-title">{s.label}</span>
                <span className="song-list-hint">{s.hint}</span>
              </button>
            ))}
          </div>
        </section>
      </main>

      {/* Mobile Bottom Walnut Tool Ledge */}
      <nav className="bottom-nav" aria-label="Mobile navigation">
        <button type="button" className="bottom-nav-item active">
          <IconHome size={20} />
          <span>Play</span>
        </button>
        <button type="button" className="bottom-nav-item" onClick={openTuner}>
          <IconTuning size={20} />
          <span>Tune</span>
        </button>
        <button type="button" className="bottom-nav-item" onClick={() => setShowPlayerBoard(true)}>
          <IconUsers size={20} />
          <span>Community</span>
        </button>
        <button type="button" className="bottom-nav-item" onClick={() => setShowAvatarCreator(true)}>
          <IconUser size={20} />
          <span>Profile</span>
        </button>
      </nav>

      {showPlayerBoard && <PlayerBoard onClose={() => setShowPlayerBoard(false)} />}
      {showSongLibrary && <SongLibrary onClose={() => setShowSongLibrary(false)} />}
      {showAvatarCreator && <AvatarCreator onClose={() => setShowAvatarCreator(false)} />}
      <ModelSelectorModal
        isOpen={showModelSelector}
        onClose={() => setShowModelSelector(false)}
        currentScaleId={currentScaleId}
        onSelectScale={handleScaleSelect}
      />
    </div>
  );
}
