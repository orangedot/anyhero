import React, { useState, useEffect } from 'react';
import useGameStore from '../../store/gameStore';
import useTunerStore from '../../store/tunerStore';
import { loadMidiSong, parseMidiArrayBuffer } from '../../utils/midiLoader';
import { searchArchiveMidis, getArchiveMidiUrl } from '../../utils/archiveApi';
import { usePlayerStore } from '../../store/playerStore';

const DEFAULT_SONGS = [
  { id: 'frere', label: '🔔 Frère Jacques (Easy)', url: '/frere_jaques_kalimba.mid' },
  { id: 'tetris', label: '🧱 Tetris Theme (Medium)', url: '/tetris_kalimba.mid' },
  { id: 'animal', label: '🍃 Animal Crossing (Medium)', url: '/animal_crossing_kalimba.mid' },
  { id: 'jurassic', label: '🦖 Jurassic Park (Double Tine)', url: '/jurassic_park_kalimba_double.mid' },
  { id: 'bohemian', label: '👑 Bohemian Rhapsody (Hard)', url: '/Queen - Bohemian Rhapsody.mid' }
];

export default function SongLibrary({ onClose }) {
  const startGame = useGameStore(s => s.actions.startGame);
  const lanes = useTunerStore(s => s.getActiveLanes());
  const communitySongs = usePlayerStore(s => s.communitySongs);

  const [activeTab, setActiveTab] = useState('builtin'); // 'builtin' | 'community' | 'archive' | 'upload'
  const [loadingSongId, setLoadingSongId] = useState(null);

  // Archive.org search state
  const [archiveQuery, setArchiveQuery] = useState('');
  const [archiveSongs, setArchiveSongs] = useState([]);
  const [isSearchingArchive, setIsSearchingArchive] = useState(false);

  useEffect(() => {
    if (activeTab === 'archive' && archiveSongs.length === 0) {
      handleSearchArchive('');
    }
  }, [activeTab]);

  const handleSearchArchive = async (q) => {
    setIsSearchingArchive(true);
    try {
      const results = await searchArchiveMidis(q);
      setArchiveSongs(results);
    } catch (e) {
      console.warn("Archive search failed:", e);
    } finally {
      setIsSearchingArchive(false);
    }
  };

  // Play MIDI by URL
  const handlePlaySongUrl = async (songId, url, title) => {
    try {
      setLoadingSongId(songId);
      const songData = await loadMidiSong(url, lanes);
      startGame(songData, title || url);
      if (onClose) onClose();
    } catch (err) {
      console.error("Failed to load MIDI:", err);
      alert("Error loading MIDI file. Please try another song.");
    } finally {
      setLoadingSongId(null);
    }
  };

  // Play Archive MIDI with dynamic metadata resolution & CORS proxy fallback
  const handlePlayArchiveSong = async (song) => {
    try {
      setLoadingSongId(song.id);
      const targetUrl = await getArchiveMidiUrl(song);
      const songData = await loadMidiSong(targetUrl, lanes);
      startGame(songData, song.title || 'Archive MIDI');
      if (onClose) onClose();
    } catch (err) {
      console.error("Failed to load Archive MIDI:", err);
      alert("Could not load MIDI track from Archive.org. Please try another song!");
    } finally {
      setLoadingSongId(null);
    }
  };

  // Play uploaded MIDI file
  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    try {
      setLoadingSongId('custom-file');
      const arrayBuffer = await file.arrayBuffer();
      const songData = parseMidiArrayBuffer(arrayBuffer, lanes);
      startGame(songData, file.name);
      if (onClose) onClose();
    } catch (err) {
      console.error("Failed parsing MIDI upload:", err);
      alert("Invalid MIDI file format.");
    } finally {
      setLoadingSongId(null);
    }
  };

  return (
    <div className="song-library-overlay">
      <div className="song-library-card">
        {/* Header */}
        <div className="library-header">
          <h2>🎶 Song Library & Community Hub</h2>
          <button className="close-x-btn" onClick={onClose}>✕</button>
        </div>

        {/* Category Tabs */}
        <div className="library-tabs">
          <button 
            className={`lib-tab ${activeTab === 'builtin' ? 'active' : ''}`}
            onClick={() => setActiveTab('builtin')}
          >
            🎵 Built-in Songs
          </button>
          <button 
            className={`lib-tab ${activeTab === 'community' ? 'active' : ''}`}
            onClick={() => setActiveTab('community')}
          >
            🌐 Community Songs ({communitySongs.length})
          </button>
          <button 
            className={`lib-tab ${activeTab === 'archive' ? 'active' : ''}`}
            onClick={() => setActiveTab('archive')}
          >
            🏛️ Archive.org Public MIDI
          </button>
          <button 
            className={`lib-tab ${activeTab === 'upload' ? 'active' : ''}`}
            onClick={() => setActiveTab('upload')}
          >
            📤 Import Custom MIDI
          </button>
        </div>

        {/* Tab Content */}
        <div className="library-body">
          {activeTab === 'builtin' && (
            <div className="song-grid-layout">
              {DEFAULT_SONGS.map(s => (
                <button 
                  key={s.id} 
                  className="song-card-btn"
                  disabled={loadingSongId !== null}
                  onClick={() => handlePlaySongUrl(s.id, s.url, s.label)}
                >
                  <span className="song-card-label">{s.label}</span>
                  <span className="song-action-text">
                    {loadingSongId === s.id ? 'Loading...' : '▶️ Play Song'}
                  </span>
                </button>
              ))}
            </div>
          )}

          {activeTab === 'community' && (
            <div className="community-list-layout">
              {communitySongs.length === 0 ? (
                <p className="empty-notice">No community songs shared yet. Be the first to upload one!</p>
              ) : (
                communitySongs.map(s => (
                  <div key={s.id} className="song-row-item">
                    <div className="song-meta-box">
                      <span className="item-title">{s.title}</span>
                      <span className="item-sub">By {s.creator} • {s.notesCount} notes • {s.date}</span>
                    </div>
                    <button 
                      className="cartoon-btn primary"
                      onClick={() => {
                        startGame({ notes: s.notes, duration: 60 }, s.title);
                        if (onClose) onClose();
                      }}
                    >
                      ▶️ Play
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'archive' && (
            <div className="archive-search-layout">
              <div className="search-bar-row">
                <input 
                  type="text"
                  placeholder="Search Archive.org for public domain MIDI tunes (e.g. Bach, Zelda, Folk)..."
                  value={archiveQuery}
                  onChange={e => setArchiveQuery(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleSearchArchive(archiveQuery)}
                />
                <button 
                  className="search-btn-neon"
                  onClick={() => handleSearchArchive(archiveQuery)}
                >
                  🔍 Search Archive
                </button>
              </div>

              {isSearchingArchive ? (
                <p className="searching-spinner">🔍 Searching Archive.org public domain database...</p>
              ) : (
                <div className="archive-results-grid">
                  {archiveSongs.map(s => (
                    <div key={s.id} className="archive-song-card">
                      <div className="archive-info">
                        <span className="archive-title">{s.title}</span>
                        <span className="archive-artist">{s.artist}</span>
                      </div>
                      <button 
                        className="cartoon-btn primary"
                        disabled={loadingSongId === s.id}
                        onClick={() => handlePlayArchiveSong(s)}
                      >
                        {loadingSongId === s.id ? 'Loading...' : '▶️ Play MIDI'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'upload' && (
            <div className="file-upload-dropzone">
              <div className="dropzone-box">
                <span className="dropzone-icon">📁</span>
                <h3>Import Custom MIDI File</h3>
                <p>Select any `.mid` file from your device to auto-map it onto your Kalimba tines.</p>
                <label className="cartoon-btn primary file-picker-label">
                  Choose MIDI File
                  <input 
                    type="file" 
                    accept=".mid,.midi" 
                    style={{ display: 'none' }} 
                    onChange={handleFileUpload} 
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
