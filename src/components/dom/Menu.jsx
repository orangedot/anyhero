import React, { useState, useEffect, useMemo, useRef, lazy, Suspense } from 'react';
import useGameStore from '../../store/gameStore';
import useTunerStore from '../../store/tunerStore';
import { loadMidiSong } from '../../utils/midiLoader';
import { BUILTIN_SONGS, getSongFitForLanes, getSyncSongFitForLanes } from '../../utils/songsCatalog';
import { playSongPreview, stopSongPreview } from '../../utils/kalimbaAudio';
import { v4 as uuidv4 } from 'uuid';
import { usePlayerStore } from '../../store/playerStore';
import { getAvatarSvg } from '../../utils/avatarUtils';
import { useTheme } from '../../utils/theme';
import { SPEEDS } from '../../utils/gameSpeeds';
import { getSongDifficulty, compareCatalogSongs } from '../../utils/songCatalogMeta';

const PlayerBoard = lazy(() => import('./PlayerBoard'));
const SongLibrary = lazy(() => import('./SongLibrary'));
const AvatarCreator = lazy(() => import('./AvatarCreator'));
const ModelSelectorModal = lazy(() => import('./ModelSelectorModal'));
import {
  IconMusic,
  IconPlay,
  IconPause,
  IconChevronDown,
  IconChevronRight,
  IconHome,
  IconTuning,
  IconUsers,
  IconUser,
  IconSun,
  IconMoon,
  IconHankoSeal,
  IconMic,
  IconMicOff,
  IconSliders
} from './Icons';

const DIFFICULTY_FILTERS = ['All', 'Fits My Kalimba', 'Easy', 'Medium', 'Hard', 'Beta'];
const DEFAULT_SONG = [...BUILTIN_SONGS].sort(compareCatalogSongs)[0];
const INITIAL_VISIBLE_SONGS = 25;

const ACOUSTIC_COLORS = ['#4fa39b', '#e0a526', '#df644d', '#7b96c9', '#a785b0'];

function buildRandomNotes(lanes) {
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

export default function Menu() {
  const {
    setGameState,
    startGame,
    requestMic,
    setScrollSpeed,
    setMidiSpeed,
    setDecibelThreshold,
    setLastPlayedSong,
    toggleDemoMode
  } = useGameStore(s => s.actions);
  const midiSpeed = useGameStore(s => s.midiSpeed || 1.0);
  const lastPlayedSong = useGameStore(s => s.lastPlayedSong);
  const demoMode = useGameStore(s => s.demoMode);
  const storedDifficultyFilter = useGameStore(s => s.difficultyFilter);
  const difficultyFilter = DIFFICULTY_FILTERS.includes(storedDifficultyFilter) ? storedDifficultyFilter : 'All';
  const setDifficultyFilter = useGameStore(s => s.actions.setDifficultyFilter);
  const micStatus = useGameStore(s => s.micStatus);
  const micError = useGameStore(s => s.micError);
  const currentPitchDb = useGameStore(s => s.currentPitchDb ?? -100);
  const decibelThreshold = useGameStore(s => s.decibelThreshold ?? -55);

  const currentScaleId = useTunerStore(s => s.currentScaleId);
  const setScale = useTunerStore(s => s.setScale);
  const getScaleInfo = useTunerStore(s => s.getScaleInfo);
  const lanes = useTunerStore(s => s.getActiveLanes());
  const activeScaleMeta = getScaleInfo(currentScaleId);
  const profile = usePlayerStore(s => s.profile);
  const updateProfile = usePlayerStore(s => s.actions.updateProfile);
  const { resolvedTheme, toggleTheme } = useTheme();

  const [selectedSongId, setSelectedSongId] = useState(
    () => lastPlayedSong?.id || DEFAULT_SONG.id
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(INITIAL_VISIBLE_SONGS);
  const [fitMap, setFitMap] = useState({});
  const fitCacheRef = useRef({ sig: '', map: {} });
  const [loading, setLoading] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [showPlayerBoard, setShowPlayerBoard] = useState(false);
  const [showSongLibrary, setShowSongLibrary] = useState(false);
  const [showAvatarCreator, setShowAvatarCreator] = useState(false);
  const [showModelSelector, setShowModelSelector] = useState(false);

  // Debounce search query and reset pagination on filter change
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim().toLowerCase());
      setVisibleLimit(INITIAL_VISIBLE_SONGS);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const filteredSongs = useMemo(() => {
    const matched = BUILTIN_SONGS.filter((s) => {
      if (difficultyFilter === 'Fits My Kalimba') {
        const fit = fitMap[s.id];
        if (!fit || fit.exactPct < 80) return false;
      } else if (difficultyFilter === 'Beta') {
        if (s.releaseChannel !== 'beta') return false;
      } else if (difficultyFilter !== 'All') {
        // Easy / Medium / Hard are launch-chart buckets; Beta is its own bucket.
        if (s.releaseChannel === 'beta') return false;
        if (getSongDifficulty(s) !== difficultyFilter) return false;
      }
      if (debouncedQuery) {
        const hay = `${s.label} ${s.hint || ''} ${(s.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(debouncedQuery)) return false;
      }
      return true;
    });
    return matched.sort(compareCatalogSongs);
  }, [difficultyFilter, debouncedQuery, fitMap]);

  const visibleSongs = useMemo(
    () => filteredSongs.slice(0, visibleLimit),
    [filteredSongs, visibleLimit]
  );

  // Resolve active song (supports persisted Community / Archive / Upload lastPlayedSong or built-in)
  const builtinMatch = BUILTIN_SONGS.find(s => s.id === selectedSongId);
  const selectedSong = builtinMatch
    || (lastPlayedSong && lastPlayedSong.id === selectedSongId ? lastPlayedSong : DEFAULT_SONG);
  const isShowingLastPlayed = Boolean(lastPlayedSong && selectedSong.id === lastPlayedSong.id);

  useEffect(() => {
    return () => stopSongPreview();
  }, []);

  // Synchronously compute fits for pre-analyzed songs, then lazily fetch only visible uncached songs
  const lanesSig = lanes.map(l => l.midi).join(',');
  useEffect(() => {
    if (lanes.length === 0) return;
    if (fitCacheRef.current.sig !== lanesSig) {
      const syncMap = {};
      for (const song of BUILTIN_SONGS) {
        const syncFit = getSyncSongFitForLanes(song, lanes);
        if (syncFit) syncMap[song.id] = syncFit;
      }
      fitCacheRef.current = { sig: lanesSig, map: syncMap };
      setFitMap(syncMap);
    }

    const targets = [];
    const seen = new Set();
    for (const song of [selectedSong, ...visibleSongs]) {
      if (!song || seen.has(song.id) || fitCacheRef.current.map[song.id]) continue;
      seen.add(song.id);
      targets.push(song);
    }
    if (targets.length === 0) return;

    let cancelled = false;
    async function computeVisibleFits() {
      const entries = await Promise.all(
        targets.map(async (song) => [song.id, await getSongFitForLanes(song, lanes)])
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
  }, [lanesSig, visibleSongs, selectedSong?.id]);

  const handleScaleSelect = (newScaleId) => {
    setScale(newScaleId);
    const label = getScaleInfo(newScaleId)?.label;
    if (label) updateProfile({ favoriteScale: label });
  };

  const handleSelectSong = (song) => {
    stopSongPreview();
    setIsPreviewing(false);
    setSelectedSongId(song.id);
    setLastPlayedSong({
      id: song.id,
      label: song.label,
      hint: song.hint,
      url: song.url,
      source: 'builtin'
    });
  };

  const playRandom = () => {
    const songData = buildRandomNotes(lanes);
    startGame(songData, 'random', {
      id: 'random',
      label: 'Random Jam',
      hint: 'Free Water · Instant',
      url: 'random',
      source: 'builtin'
    });
  };

  const handlePlay = async () => {
    stopSongPreview();
    setIsPreviewing(false);
    if (!demoMode) requestMic();
    if (lanes.length === 0) {
      setGameState('tuning');
      return;
    }

    if (selectedSong.url === 'random') {
      playRandom();
      return;
    }

    if (selectedSong.notes && selectedSong.notes.length > 0 && !selectedSong.url) {
      const lastNote = selectedSong.notes.reduce((latest, note) => Math.max(latest, note.time), 0);
      startGame({ notes: selectedSong.notes, duration: lastNote + 1.5 }, selectedSong.label, selectedSong);
      return;
    }

    try {
      setLoading(true);
      const songData = await loadMidiSong(selectedSong.url, lanes);
      startGame(songData, selectedSong.url, {
        id: selectedSong.id,
        label: selectedSong.label,
        hint: selectedSong.hint,
        url: selectedSong.url,
        source: selectedSong.source || 'builtin'
      });
    } catch (err) {
      console.error('Failed to load MIDI:', err);
      alert('Error loading MIDI file. Playing random jam instead.');
      playRandom();
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePreview = async () => {
    if (isPreviewing) {
      stopSongPreview();
      setIsPreviewing(false);
      return;
    }
    if (lanes.length === 0) return;

    try {
      setIsPreviewing(true);
      let notesToPreview = [];
      if (selectedSong.url === 'random') {
        notesToPreview = buildRandomNotes(lanes).notes;
      } else if (selectedSong.notes && selectedSong.notes.length > 0 && !selectedSong.url) {
        notesToPreview = selectedSong.notes;
      } else {
        const songData = await loadMidiSong(selectedSong.url, lanes);
        notesToPreview = songData.notes;
      }

      playSongPreview(notesToPreview, {
        maxSeconds: 8.5,
        onEnd: () => setIsPreviewing(false)
      });
    } catch (err) {
      console.warn('Preview failed:', err);
      setIsPreviewing(false);
    }
  };

  const openTuner = () => {
    stopSongPreview();
    requestMic();
    setGameState('tuning');
  };

  const activeFit = fitMap[selectedSong.id];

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

          {!demoMode && micStatus !== 'ready' && (
            <button
              type="button"
              className="menu-mic-prompt"
              onClick={() => requestMic()}
              disabled={micStatus === 'initializing'}
            >
              <span className="menu-mic-prompt-icon">
                <IconMicOff size={18} />
              </span>
              <span className="menu-mic-prompt-copy">
                <strong>
                  {micStatus === 'initializing'
                    ? 'Connecting microphone…'
                    : micStatus === 'denied'
                      ? 'Microphone blocked'
                      : micStatus === 'error'
                        ? 'Microphone unavailable'
                        : 'Hear your kalimba'}
                </strong>
                <small>
                  {micStatus === 'initializing'
                    ? 'Allow the browser prompt to start the input meter.'
                    : micStatus === 'denied'
                      ? (micError || 'Allow the microphone in Safari settings, then tap Retry.')
                      : micStatus === 'error'
                        ? (micError || 'Check macOS microphone access, then tap Retry.')
                        : 'Enable the mic to see your live input level here.'}
                </small>
              </span>
              <span className="menu-mic-prompt-action">
                {micStatus === 'initializing' ? 'Wait' : micStatus === 'denied' || micStatus === 'error' ? 'Retry' : 'Enable'}
              </span>
            </button>
          )}

          <div className="menu-play-hero-group">
            <div className="menu-mode-switch" role="tablist" aria-label="Play mode">
              <button
                type="button"
                role="tab"
                aria-selected={!demoMode}
                className={`menu-mode-tab ${!demoMode ? 'active' : ''}`}
                onClick={() => { if (demoMode) toggleDemoMode(); }}
              >
                Play
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={demoMode}
                className={`menu-mode-tab ${demoMode ? 'active' : ''}`}
                onClick={() => { if (!demoMode) toggleDemoMode(); }}
              >
                Watch Demo
              </button>
            </div>

            <button type="button" className="menu-play-btn" onClick={handlePlay} disabled={loading}>
              <span className="menu-play-icon">
                <IconPlay size={20} />
              </span>
              <span className="menu-play-text">
                <span className="menu-play-title-row">
                  <strong>{loading ? 'Preparing Tray...' : demoMode ? 'Watch Demo' : 'Start Playing'}</strong>
                  {isShowingLastPlayed && <span className="play-resume-tag">Last Played</span>}
                </span>
                <small>
                  {selectedSong.label}
                  {activeFit ? ` · ${activeFit.fitLabel}` : selectedSong.hint ? ` · ${selectedSong.hint}` : ''}
                </small>
              </span>
            </button>
          </div>

          <section className="menu-section-block">
            <div className="menu-section-head">
              <span>Tempo &amp; Cadence</span>
            </div>
            <div className="speed-pills-row">
              {SPEEDS.map(s => (
                <button
                  key={s.value}
                  type="button"
                  className={`speed-pill ${Math.abs(midiSpeed - s.midiSpeed) < 0.05 ? 'active' : ''}`}
                  onClick={() => {
                    setScrollSpeed(s.value);
                    setMidiSpeed(s.midiSpeed);
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </section>

          {micStatus === 'ready' && (
          <div className="menu-mic-card">
            <div className="menu-mic-row">
              {micStatus === 'ready' ? (
                <div className="menu-mic-status is-live">
                  <span className="menu-readiness-dot" aria-hidden="true" />
                  <IconMic size={14} />
                  <span>Mic Live</span>
                  <span className="menu-mic-db">
                    {currentPitchDb > -95 ? `${Math.round(currentPitchDb)} dB` : 'Quiet'}
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  className="menu-mic-activate-btn"
                  onClick={() => requestMic()}
                  disabled={micStatus === 'initializing'}
                >
                  <IconMic size={14} />
                  <span>
                    {micStatus === 'initializing'
                      ? 'Connecting Mic...'
                      : micStatus === 'denied' || micStatus === 'error'
                        ? 'Mic Blocked · Retry'
                        : 'Activate Mic'}
                  </span>
                </button>
              )}

              <div
                className="menu-mic-meter-track"
                title={
                  micStatus === 'ready'
                    ? `Peak: ${Math.round(currentPitchDb)} dB · Gate: ${decibelThreshold} dB`
                    : 'Activate mic to see live input peak'
                }
              >
                <div
                  className={`menu-mic-meter-fill ${
                    micStatus === 'ready' && currentPitchDb >= decibelThreshold ? 'above-gate' : ''
                  }`}
                  style={{
                    width:
                      micStatus === 'ready'
                        ? `${Math.max(0, Math.min(100, ((currentPitchDb + 85) / 70) * 100))}%`
                        : '0%'
                  }}
                />
                <span
                  className="menu-mic-gate-marker"
                  style={{
                    left: `${Math.max(0, Math.min(100, ((decibelThreshold + 85) / 70) * 100))}%`
                  }}
                />
              </div>
            </div>

            <label className="menu-sensitivity-row">
              <span className="menu-sensitivity-label">
                <IconSliders size={13} />
                <span>Noise Sensitivity</span>
              </span>
              <input
                type="range"
                min="-75"
                max="-30"
                step="1"
                value={decibelThreshold}
                onChange={(e) => setDecibelThreshold(parseInt(e.target.value, 10))}
                aria-label="Noise Sensitivity in dB"
              />
              <span className="menu-sensitivity-val">{decibelThreshold} dB</span>
            </label>
          </div>
          )}
        </div>

        <section className="menu-songs-col">
          <div className="menu-section-head">
            <span>Repertoire Folio ({filteredSongs.length})</span>
            <button type="button" className="menu-link-btn" onClick={() => setShowSongLibrary(true)}>
              Browse &amp; filter all
              <IconChevronRight size={15} />
            </button>
          </div>

          <div className="folio-filter-bar">
            <input
              type="search"
              className="folio-search-input"
              placeholder="Search pieces..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search pieces in Repertoire Folio"
            />
            <div className="folio-diff-pills" role="group" aria-label="Difficulty filter">
              {DIFFICULTY_FILTERS.map((level) => (
                <button
                  key={level}
                  type="button"
                  className={`folio-diff-pill ${difficultyFilter === level ? 'active' : ''}`}
                  onClick={() => {
                    setDifficultyFilter(level);
                    setVisibleLimit(INITIAL_VISIBLE_SONGS);
                  }}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile Horizontal Chips */}
          <div className="song-chip-row">
            {visibleSongs.map(s => (
              <button
                key={s.id}
                type="button"
                data-song-id={s.id}
                className={`song-chip ${s.id === selectedSongId ? 'active' : ''}`}
                onClick={() => handleSelectSong(s)}
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* Tablet/Desktop Song Panel */}
          <div className="song-desktop-panel">
            <div className="song-desktop-list">
              {visibleSongs.length === 0 ? (
                <div className="folio-empty-state">No pieces match this filter.</div>
              ) : (
                visibleSongs.map(s => {
                  const fit = fitMap[s.id];
                  const isRowPreviewing = isPreviewing && selectedSongId === s.id;
                  const tierLabel = fit
                    ? fit.fitTier === 'exact'
                      ? 'Native'
                      : fit.fitTier === 'good'
                        ? 'Good fit'
                        : 'Adapted'
                    : null;
                  const diffLabel = getSongDifficulty(s);
                  return (
                    <div
                      key={s.id}
                      data-song-id={s.id}
                      role="button"
                      tabIndex={0}
                      className={`song-list-item ${s.id === selectedSongId ? 'active' : ''}`}
                      onClick={() => handleSelectSong(s)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectSong(s);
                        }
                      }}
                    >
                      <div className="song-list-main">
                        <button
                          type="button"
                          className={`song-row-preview-btn ${isRowPreviewing ? 'active' : ''}`}
                          aria-label={isRowPreviewing ? `Stop preview of ${s.label}` : `Preview ${s.label}`}
                          title={isRowPreviewing ? 'Stop preview' : 'Preview audio'}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (selectedSongId !== s.id) {
                              handleSelectSong(s);
                            }
                            handleTogglePreview();
                          }}
                        >
                          {isRowPreviewing ? <IconPause size={12} /> : <IconPlay size={12} />}
                        </button>
                        <span className="song-list-title">{s.label}</span>
                      </div>
                      {fit ? (
                        <span
                          className={`song-fit-pill ${fit.fitTier}`}
                          title={
                            fit.missingNotes.length > 0
                              ? `${fit.fitLabel} · Missing on this kalimba: ${fit.missingNotes.join(', ')}`
                              : `${fit.fitLabel} · All notes match active tines cleanly`
                          }
                        >
                          {tierLabel}
                        </span>
                      ) : (
                        <span />
                      )}
                      <span className="song-list-hint">{diffLabel}</span>
                    </div>
                  );
                })
              )}
              {filteredSongs.length > visibleSongs.length && (
                <button
                  type="button"
                  className="folio-load-more-btn"
                  onClick={() => setVisibleLimit(v => v + INITIAL_VISIBLE_SONGS)}
                >
                  Show {Math.min(INITIAL_VISIBLE_SONGS, filteredSongs.length - visibleSongs.length)} more (
                  {filteredSongs.length - visibleSongs.length} remaining)
                </button>
              )}
            </div>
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

      {showPlayerBoard && (
        <Suspense fallback={null}>
          <PlayerBoard onClose={() => setShowPlayerBoard(false)} />
        </Suspense>
      )}
      {showSongLibrary && (
        <Suspense fallback={null}>
          <SongLibrary onClose={() => setShowSongLibrary(false)} />
        </Suspense>
      )}
      {showAvatarCreator && (
        <Suspense fallback={null}>
          <AvatarCreator onClose={() => setShowAvatarCreator(false)} />
        </Suspense>
      )}
      {showModelSelector && (
        <Suspense fallback={null}>
          <ModelSelectorModal
            isOpen={showModelSelector}
            onClose={() => setShowModelSelector(false)}
            currentScaleId={currentScaleId}
            onSelectScale={handleScaleSelect}
          />
        </Suspense>
      )}
    </div>
  );
}
