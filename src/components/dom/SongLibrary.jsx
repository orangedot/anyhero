import React, { useState, useEffect, useRef, useMemo } from 'react';
import useGameStore from '../../store/gameStore';
import useTunerStore from '../../store/tunerStore';
import { loadMidiSong, parseMidiArrayBuffer } from '../../utils/midiLoader';
import { BUILTIN_SONGS, CATALOG_FILTER_TAGS, getSongFitForLanes, getSyncSongFitForLanes } from '../../utils/songsCatalog';
import { compareCatalogSongs } from '../../utils/songCatalogMeta';
import { playSongPreview, stopSongPreview } from '../../utils/kalimbaAudio';
import { searchArchiveMidis, getArchiveMidiUrl } from '../../utils/archiveApi';
import { usePlayerStore } from '../../store/playerStore';
import ModalDialog from './ModalDialog';
import {
  IconMusic,
  IconUsers,
  IconLibrary,
  IconUpload,
  IconPlay,
  IconPause,
  IconSearch,
  IconX
} from './Icons';

export default function SongLibrary({ onClose }) {
  const startGame = useGameStore(s => s.actions.startGame);
  const requestMic = useGameStore(s => s.actions.requestMic);
  const demoMode = useGameStore(s => s.demoMode);
  const lanes = useTunerStore(s => s.getActiveLanes());
  const communitySongs = usePlayerStore(s => s.communitySongs);

  const [activeTab, setActiveTab] = useState('builtin');
  const [selectedTag, setSelectedTag] = useState('All');
  const [builtinSearch, setBuiltinSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(40);
  const [fitMap, setFitMap] = useState({});
  const fitCacheRef = useRef({ sig: '', map: {} });
  const [loadingSongId, setLoadingSongId] = useState(null);
  const [previewingId, setPreviewingId] = useState(null);

  const [archiveQuery, setArchiveQuery] = useState('');
  const [archiveSongs, setArchiveSongs] = useState([]);
  const [isSearchingArchive, setIsSearchingArchive] = useState(false);
  const lastFetchedQueryRef = useRef(null);

  useEffect(() => {
    return () => stopSongPreview();
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(builtinSearch.trim().toLowerCase());
      setVisibleLimit(40);
    }, 180);
    return () => clearTimeout(t);
  }, [builtinSearch]);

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

  useEffect(() => {
    if (activeTab !== 'archive') return;
    if (lastFetchedQueryRef.current === archiveQuery && archiveSongs.length > 0) return;

    const delay = archiveQuery === '' && archiveSongs.length === 0 ? 0 : 350;
    const timer = setTimeout(() => {
      handleSearchArchive(archiveQuery);
    }, delay);

    return () => clearTimeout(timer);
  }, [activeTab, archiveQuery]);

  const handlePlaySongUrl = async (song) => {
    stopSongPreview();
    setPreviewingId(null);
    if (!demoMode) requestMic();

    if (song.url === 'random') {
      const palette = ['#4fa39b', '#e0a526', '#df644d', '#7b96c9', '#a785b0'];
      const notes = [];
      let time = 0.6;
      for (let i = 0; i < 50; i++) {
        const lane = lanes[Math.floor(Math.random() * lanes.length)];
        notes.push({
          id: `rand-${i}`,
          laneIndex: lane.laneIndex,
          midi: lane.midi,
          time,
          duration: 0.5,
          color: palette[lane.laneIndex % palette.length]
        });
        time += Math.random() > 0.7 ? 0.5 : 0.25;
      }
      startGame({ notes, duration: time + 0.6 }, 'random', { ...song, source: 'builtin' });
      if (onClose) onClose();
      return;
    }

    try {
      setLoadingSongId(song.id);
      const songData = await loadMidiSong(song.url, lanes);
      startGame(songData, song.url, { ...song, source: 'builtin' });
      if (onClose) onClose();
    } catch (err) {
      console.error('Failed to load MIDI:', err);
      alert('Error loading MIDI file. Please try another song.');
    } finally {
      setLoadingSongId(null);
    }
  };

  const handlePreviewBuiltin = async (e, song) => {
    e.stopPropagation();
    if (previewingId === song.id) {
      stopSongPreview();
      setPreviewingId(null);
      return;
    }
    try {
      setPreviewingId(song.id);
      const songData = song.url === 'random'
        ? { notes: lanes.slice(0, 8).map((l, i) => ({ time: i * 0.35, midi: l.midi, duration: 0.5 })) }
        : await loadMidiSong(song.url, lanes);
      playSongPreview(songData.notes, {
        maxSeconds: 8,
        onEnd: () => setPreviewingId(null)
      });
    } catch {
      setPreviewingId(null);
    }
  };

  const handlePreviewCommunity = (song) => {
    if (previewingId === song.id) {
      stopSongPreview();
      setPreviewingId(null);
      return;
    }
    setPreviewingId(song.id);
    playSongPreview(song.notes || [], {
      maxSeconds: 8,
      onEnd: () => setPreviewingId(null)
    });
  };

  const handlePlayArchiveSong = async (song) => {
    stopSongPreview();
    if (!demoMode) requestMic();
    try {
      setLoadingSongId(song.id);
      const targetUrl = await getArchiveMidiUrl(song);
      const songData = await loadMidiSong(targetUrl, lanes);
      startGame(songData, targetUrl, {
        id: song.id,
        label: song.title || 'Archive MIDI',
        hint: song.artist || 'Archive.org',
        url: targetUrl,
        source: 'archive'
      });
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
    stopSongPreview();
    if (!demoMode) requestMic();

    try {
      setLoadingSongId('custom-file');
      const arrayBuffer = await file.arrayBuffer();
      const songData = parseMidiArrayBuffer(arrayBuffer, lanes);
      startGame(songData, file.name, {
        id: `upload-${file.name}`,
        label: file.name.replace(/\.(mid|midi)$/i, ''),
        hint: songData.fit?.fitLabel || 'Imported MIDI',
        notes: songData.notes,
        source: 'upload'
      });
      if (onClose) onClose();
    } catch (err) {
      console.error('Failed parsing MIDI upload:', err);
      alert('Invalid MIDI file format.');
    } finally {
      setLoadingSongId(null);
    }
  };

  const filteredBuiltinSongs = useMemo(() => {
    const matched = BUILTIN_SONGS.filter(song => {
      if (selectedTag === 'Fits My Kalimba') {
        const fit = fitMap[song.id];
        if (!song.tags.includes('All Tunings') && (!fit || fit.exactPct < 80)) return false;
      } else if (selectedTag !== 'All' && !song.tags.includes(selectedTag)) {
        return false;
      }
      if (debouncedSearch) {
        const hay = `${song.label} ${song.hint || ''} ${(song.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(debouncedSearch)) return false;
      }
      return true;
    });
    return matched.sort(compareCatalogSongs);
  }, [selectedTag, debouncedSearch, fitMap]);

  const visibleBuiltinSongs = useMemo(
    () => filteredBuiltinSongs.slice(0, visibleLimit),
    [filteredBuiltinSongs, visibleLimit]
  );

  const lanesSig = lanes.map(l => l.midi).join(',');
  useEffect(() => {
    if (lanes.length === 0) return;
    if (fitCacheRef.current.sig !== lanesSig) {
      const syncMap = {};
      for (const s of BUILTIN_SONGS) {
        const syncFit = getSyncSongFitForLanes(s, lanes);
        if (syncFit) syncMap[s.id] = syncFit;
      }
      fitCacheRef.current = { sig: lanesSig, map: syncMap };
      setFitMap(syncMap);
    }

    const targets = visibleBuiltinSongs.filter(s => !fitCacheRef.current.map[s.id]);
    if (targets.length === 0) return;

    let cancelled = false;
    async function computeVisibleFits() {
      const entries = await Promise.all(
        targets.map(async (s) => [s.id, await getSongFitForLanes(s, lanes)])
      );
      if (cancelled) return;
      const nextMap = { ...fitCacheRef.current.map };
      for (const [id, fit] of entries) {
        if (fit) nextMap[id] = fit;
      }
      fitCacheRef.current.map = nextMap;
      setFitMap(nextMap);
    }
    computeVisibleFits();
    return () => {
      cancelled = true;
    };
  }, [lanesSig, visibleBuiltinSongs]);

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
          <h2 id="library-dialog-title">Repertoire Folio</h2>
          <span className="dialog-subtitle">Tagged pieces matched automatically to your active tines</span>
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
          <div className="builtin-catalog-wrap">
            <input
              type="search"
              className="folio-search-input"
              placeholder="Search pieces..."
              value={builtinSearch}
              onChange={(e) => setBuiltinSearch(e.target.value)}
              aria-label="Search repertoire pieces"
            />
            <div className="library-tag-filters" aria-label="Filter songs by tuning fit or style">
              {CATALOG_FILTER_TAGS.map(tag => (
                <button
                  key={tag}
                  type="button"
                  className={`tag-filter-pill ${selectedTag === tag ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedTag(tag);
                    setVisibleLimit(40);
                  }}
                >
                  {tag}
                </button>
              ))}
            </div>

            <div className="song-grid-layout">
              {visibleBuiltinSongs.length === 0 ? (
                <p className="empty-notice">No songs match "{selectedTag}" on this kalimba yet.</p>
              ) : (
                visibleBuiltinSongs.map(s => {
                  const fit = fitMap[s.id];
                  const isPrev = previewingId === s.id;
                  return (
                    <div key={s.id} className="song-library-row">
                      <button
                        type="button"
                        className="song-card-btn"
                        disabled={loadingSongId !== null}
                        onClick={() => handlePlaySongUrl(s)}
                      >
                        <div className="song-card-info">
                          <span className="song-card-label">{s.label}</span>
                          <div className="song-card-badges">
                            {fit && (
                              <span
                                className={`song-fit-pill ${fit.fitTier}`}
                                title={
                                  fit.missingNotes.length > 0
                                    ? `Missing notes: ${fit.missingNotes.join(', ')}`
                                    : 'Plays cleanly on active kalimba'
                                }
                              >
                                {fit.fitLabel}
                                {fit.missingNotes.length > 0 ? ` · no ${fit.missingNotes.slice(0, 3).join('/')}` : ''}
                              </span>
                            )}
                            {s.tags.slice(0, 2).map(t => (
                              <span key={t} className="song-tag-badge">{t}</span>
                            ))}
                          </div>
                        </div>
                        <span className="song-action-pill">
                          <IconPlay size={13} />
                          <span>{loadingSongId === s.id ? 'Loading...' : 'Play'}</span>
                        </span>
                      </button>

                      <button
                        type="button"
                        className={`btn-icon library-preview-btn ${isPrev ? 'active' : ''}`}
                        onClick={(e) => handlePreviewBuiltin(e, s)}
                        aria-label={isPrev ? `Stop preview of ${s.label}` : `Preview ${s.label}`}
                        title={isPrev ? 'Stop preview' : 'Hear 8s demo'}
                      >
                        {isPrev ? <IconPause size={15} /> : <IconMusic size={15} />}
                      </button>
                    </div>
                  );
                })
              )}
              {filteredBuiltinSongs.length > visibleBuiltinSongs.length && (
                <button
                  type="button"
                  className="folio-load-more-btn"
                  onClick={() => setVisibleLimit(v => v + 40)}
                >
                  Show {Math.min(40, filteredBuiltinSongs.length - visibleBuiltinSongs.length)} more (
                  {filteredBuiltinSongs.length - visibleBuiltinSongs.length} remaining)
                </button>
              )}
            </div>
          </div>
        )}

        {activeTab === 'community' && (
          <div className="community-list-layout">
            {communitySongs.length === 0 ? (
              <p className="empty-notice">No community songs shared yet. Be the first to share one.</p>
            ) : (
              communitySongs.map(s => {
                const isPrev = previewingId === s.id;
                return (
                  <div key={s.id} className="song-row-item">
                    <div className="song-meta-box">
                      <span className="item-title">{s.title}</span>
                      <span className="item-sub">
                        By {s.creator} · {s.notesCount} notes · {s.date}
                      </span>
                    </div>
                    <div className="song-row-btns">
                      <button
                        type="button"
                        className={`btn-icon library-preview-btn ${isPrev ? 'active' : ''}`}
                        onClick={() => handlePreviewCommunity(s)}
                        aria-label={isPrev ? 'Stop preview' : `Preview ${s.title}`}
                        title={isPrev ? 'Stop preview' : 'Preview song'}
                      >
                        {isPrev ? <IconPause size={15} /> : <IconMusic size={15} />}
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => {
                          stopSongPreview();
                          if (!demoMode) requestMic();
                          const lastNote = (s.notes || []).reduce((latest, note) => Math.max(latest, note.time), 0);
                          startGame({ notes: s.notes, duration: lastNote + 1.5 }, s.title, {
                            id: s.id,
                            label: s.title,
                            hint: `By ${s.creator}`,
                            notes: s.notes,
                            source: 'community'
                          });
                          if (onClose) onClose();
                        }}
                      >
                        <IconPlay size={15} />
                        <span>Play</span>
                      </button>
                    </div>
                  </div>
                );
              })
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
            <p>Select any .mid file from your device to auto-transpose and map its notes onto your active kalimba tines.</p>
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
