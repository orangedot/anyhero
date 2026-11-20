import React, { useState, useEffect, useRef } from 'react';
import useGameStore from '../../store/gameStore';
import useTunerStore from '../../store/tunerStore';
import { loadMidiSong, parseMidiArrayBuffer } from '../../utils/midiLoader';
import { searchArchiveMidis, getArchiveMidiUrl } from '../../utils/archiveApi';
import { usePlayerStore } from '../../store/playerStore';
import ModalDialog from './ModalDialog';
import {
  IconMusic,
  IconUsers,
  IconLibrary,
  IconUpload,
  IconPlay,
  IconSearch,
  IconX
} from './Icons';

const DEFAULT_SONGS = [
  { id: 'frere', label: 'Frère Jacques (Easy)', url: '/frere_jaques_kalimba.mid' },
  { id: 'tetris', label: 'Tetris Theme (Medium)', url: '/tetris_kalimba.mid' },
  { id: 'animal', label: 'Animal Crossing (Medium)', url: '/animal_crossing_kalimba.mid' },
  { id: 'jurassic', label: 'Jurassic Park (Double Tine)', url: '/jurassic_park_kalimba_double.mid' },
  { id: 'bohemian', label: 'Bohemian Rhapsody (Hard)', url: '/Queen - Bohemian Rhapsody.mid' }
];

export default function SongLibrary({ onClose }) {
  const startGame = useGameStore(s => s.actions.startGame);
  const requestMic = useGameStore(s => s.actions.requestMic);
  const lanes = useTunerStore(s => s.getActiveLanes());
  const communitySongs = usePlayerStore(s => s.communitySongs);

  const [activeTab, setActiveTab] = useState('builtin');
  const [loadingSongId, setLoadingSongId] = useState(null);

  const [archiveQuery, setArchiveQuery] = useState('');
  const [archiveSongs, setArchiveSongs] = useState([]);
  const [isSearchingArchive, setIsSearchingArchive] = useState(false);
  const lastFetchedQueryRef = useRef(null);

  const handleSearchArchive = async (q) => {
    lastFetchedQueryRef.current = q;
    setIsSearchingArchive(true);
    try {
      const results = await searchArchiveMidis(q);
      setArchiveSongs(results);
    } catch (e) {
      console.warn('Archive search failed:', e);
    } finally {
      setIsSearchingArchive(false);
    }
  };

  // Debounced Archive.org search when user is on the Archive tab
  useEffect(() => {
    if (activeTab !== 'archive') return;
    if (lastFetchedQueryRef.current === archiveQuery && archiveSongs.length > 0) return;

    const delay = archiveQuery === '' && archiveSongs.length === 0 ? 0 : 350;
    const timer = setTimeout(() => {
      handleSearchArchive(archiveQuery);
    }, delay);

    return () => clearTimeout(timer);
  }, [activeTab, archiveQuery]);

  const handlePlaySongUrl = async (songId, url, title) => {
    requestMic();
    try {
      setLoadingSongId(songId);
      const songData = await loadMidiSong(url, lanes);
      startGame(songData, url);
      if (onClose) onClose();
    } catch (err) {
      console.error('Failed to load MIDI:', err);
      alert('Error loading MIDI file. Please try another song.');
    } finally {
      setLoadingSongId(null);
    }
  };

  const handlePlayArchiveSong = async (song) => {
    requestMic();
    try {
      setLoadingSongId(song.id);
      const targetUrl = await getArchiveMidiUrl(song);
      const songData = await loadMidiSong(targetUrl, lanes);
      startGame(songData, song.title || 'Archive MIDI');
      if (onClose) onClose();
    } catch (err) {
      console.error('Failed to load Archive MIDI:', err);
      alert('Could not load MIDI track from Archive.org. Please try another song.');
    } finally {
      setLoadingSongId(null);
    }
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    requestMic();

    try {
      setLoadingSongId('custom-file');
      const arrayBuffer = await file.arrayBuffer();
      const songData = parseMidiArrayBuffer(arrayBuffer, lanes);
      startGame(songData, file.name);
      if (onClose) onClose();
    } catch (err) {
      console.error('Failed parsing MIDI upload:', err);
      alert('Invalid MIDI file format.');
    } finally {
      setLoadingSongId(null);
    }
  };

  return (
    <ModalDialog
      isOpen={true}
      onClose={onClose}
      titleId="library-dialog-title"
      variant="modal"
      className="song-library-card"
    >
      <div className="dialog-header">
        <div className="dialog-title-wrap">
          <h2 id="library-dialog-title">Song Library</h2>
          <span className="dialog-subtitle">Built-in pieces, community jams, and public MIDI</span>
        </div>
        <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
          <IconX size={18} />
        </button>
      </div>

      <div className="dialog-tabs-bar" role="tablist">
        <button
          type="button"
          className={`dialog-tab-pill ${activeTab === 'builtin' ? 'active' : ''}`}
          onClick={() => setActiveTab('builtin')}
        >
          <IconMusic size={15} />
          <span>Built-in Songs</span>
        </button>
        <button
          type="button"
          className={`dialog-tab-pill ${activeTab === 'community' ? 'active' : ''}`}
          onClick={() => setActiveTab('community')}
        >
          <IconUsers size={15} />
          <span>Community ({communitySongs.length})</span>
        </button>
        <button
          type="button"
          className={`dialog-tab-pill ${activeTab === 'archive' ? 'active' : ''}`}
          onClick={() => setActiveTab('archive')}
        >
          <IconLibrary size={15} />
          <span>Archive.org MIDI</span>
        </button>
        <button
          type="button"
          className={`dialog-tab-pill ${activeTab === 'upload' ? 'active' : ''}`}
          onClick={() => setActiveTab('upload')}
        >
          <IconUpload size={15} />
          <span>Import MIDI</span>
        </button>
      </div>

      <div className="dialog-scroll-body studio-scroll">
        {activeTab === 'builtin' && (
          <div className="song-grid-layout">
            {DEFAULT_SONGS.map(s => (
              <button
                key={s.id}
                type="button"
                className="song-card-btn"
                disabled={loadingSongId !== null}
                onClick={() => handlePlaySongUrl(s.id, s.url, s.label)}
              >
                <span className="song-card-label">{s.label}</span>
                <span className="song-action-pill">
                  <IconPlay size={13} />
                  <span>{loadingSongId === s.id ? 'Loading...' : 'Play'}</span>
                </span>
              </button>
            ))}
          </div>
        )}

        {activeTab === 'community' && (
          <div className="community-list-layout">
            {communitySongs.length === 0 ? (
              <p className="empty-notice">No community songs shared yet. Be the first to share one.</p>
            ) : (
              communitySongs.map(s => (
                <div key={s.id} className="song-row-item">
                  <div className="song-meta-box">
                    <span className="item-title">{s.title}</span>
                    <span className="item-sub">
                      By {s.creator} · {s.notesCount} notes · {s.date}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      requestMic();
                      startGame({ notes: s.notes, duration: 60 }, s.title);
                      if (onClose) onClose();
                    }}
                  >
                    <IconPlay size={15} />
                    <span>Play</span>
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'archive' && (
          <div className="community-list-layout">
            <div className="search-bar-row">
              <input
                type="search"
                className="studio-input"
                placeholder="Search Archive.org public MIDI (e.g. Bach, Folk, Chopin)..."
                value={archiveQuery}
                onChange={e => setArchiveQuery(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSearchArchive(archiveQuery)}
              />
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleSearchArchive(archiveQuery)}
              >
                <IconSearch size={16} />
                <span>Search</span>
              </button>
            </div>

            {isSearchingArchive ? (
              <p className="searching-spinner">Searching Archive.org catalog...</p>
            ) : (
              <div className="archive-results-grid">
                {archiveSongs.map(s => (
                  <div key={s.id} className="archive-song-card">
                    <div className="archive-info">
                      <span className="archive-title">{s.title}</span>
                      <span className="archive-artist">{s.artist}</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={loadingSongId === s.id}
                      onClick={() => handlePlayArchiveSong(s)}
                    >
                      <IconPlay size={14} />
                      <span>{loadingSongId === s.id ? 'Loading...' : 'Play MIDI'}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'upload' && (
          <div className="dropzone-box">
            <span className="dropzone-icon">
              <IconUpload size={24} />
            </span>
            <h3>Import Custom MIDI File</h3>
            <p>Select any .mid file from your device to map its notes onto your active kalimba tines.</p>
            <label className="btn btn-primary">
              Choose MIDI File
              <input
                type="file"
                accept=".mid,.midi"
                style={{ display: 'none' }}
                onChange={handleFileUpload}
              />
            </label>
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
