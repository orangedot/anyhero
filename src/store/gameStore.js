import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const useGameStore = create(
  persist(
    (set) => ({
  gameState: 'menu', // menu, tuning, playing, paused, summary
  
  // Gameplay Stats
  score: 0,
  combo: 0,
  maxCombo: 0,
  health: 100,
  currentPitch: 0,
  currentPitchDb: -100,
  activePeaks: [],
  
  // Music State
  currentSong: null, // { notes: [], duration: 0 }
  currentSongUrl: null,
  songTime: 0,
  isPlaying: false,
  midiSpeed: 1.0,
  
  // Hit Registration (to prevent double hits)
  hitNotes: new Set(), // Store UUIDs of hit notes
  playedMidi: null,
  scrollSpeed: 10, // Visual speed multiplier
  lastHit: null, // { laneIndex, accuracy, id, time }
  activeFreqs: [], // Array of detected frequencies
  playedMidis: [], // Array of active midi notes
  decibelThreshold: -55, // Sensitivity threshold in dB (e.g. -75 to -30)
  lastPlayedSong: null, // { id, label, hint, url, source, notes? }
  demoMode: false, // Auto-play visual + audio demo mode in 3D play view
  micStatus: 'idle', // idle, initializing, ready, denied, error
  micError: null,
  _micStarter: null,

  actions: {
    setGameState: (state) => set({ gameState: state }),
    setCurrentPitch: (pitch) => set({ currentPitch: pitch }),
    setMicStatus: (micStatus, micError = null) => set({ micStatus, micError }),
    setMicStarter: (fn) => set({ _micStarter: fn }),
    requestMic: () => {
      const fn = useGameStore.getState()._micStarter;
      if (typeof fn === 'function') return fn();
    },
    
    startGame: (songData, songUrl = null, songMeta = null) => {
      set((state) => {
        let nextLastPlayed = state.lastPlayedSong;
        if (songMeta) {
          nextLastPlayed = {
            id: songMeta.id || songUrl || `song-${Date.now()}`,
            label: songMeta.label || 'Custom Piece',
            hint: songMeta.hint || 'Kalimba arrangement',
            url: songMeta.url ?? songUrl,
            source: songMeta.source || 'builtin',
            notes: songMeta.notes ? songMeta.notes.slice(0, 200) : undefined
          };
        }
        return {
          gameState: 'playing',
          score: 0,
          combo: 0,
          health: 100,
          songTime: -3, // 3 second ready countdown
          currentSong: songData,
          currentSongUrl: songUrl,
          lastPlayedSong: nextLastPlayed,
          isPlaying: true,
          hitNotes: new Set(),
          playedMidi: null,
          lastHit: null,
          activeFreqs: [],
          playedMidis: []
        };
      });
    },

    stopGame: () => set({ 
      isPlaying: false, 
      gameState: 'menu', 
      currentSong: null, 
      currentSongUrl: null, 
      playedMidi: null, 
      lastHit: null,
      activeFreqs: [],
      playedMidis: []
    }),

    replaySong: () => set((state) => {
      if (!state.currentSong) return {};
      return {
        gameState: 'playing',
        score: 0,
        combo: 0,
        health: 100,
        songTime: -3,
        isPlaying: true,
        hitNotes: new Set(),
        playedMidi: null,
        lastHit: null,
        activeFreqs: [],
        playedMidis: []
      };
    }),

    pauseGame: () => set((state) => state.gameState === 'playing' ? { gameState: 'paused' } : {}),
    resumeGame: () => set((state) => state.gameState === 'paused' ? { gameState: 'playing' } : {}),

    updateTime: (delta) => set((state) => {
        if (!state.isPlaying) return {};
        const newTime = state.songTime + (delta * state.midiSpeed);
        
        // Auto-end song (or transition straight from Demo Mode into live 3-2-1 countdown)
        if (state.currentSong && newTime > state.currentSong.duration + 2) {
            if (state.demoMode) {
              if (typeof state._micStarter === 'function') state._micStarter();
              return {
                demoMode: false,
                isPlaying: true,
                gameState: 'playing',
                songTime: -3,
                score: 0,
                combo: 0,
                health: 100,
                hitNotes: new Set(),
                playedMidi: null,
                lastHit: null,
                activeFreqs: [],
                playedMidis: []
              };
            }
            return { isPlaying: false, gameState: 'summary', songTime: newTime };
        }
        return { songTime: newTime };
    }),

    registerHit: (noteId, accuracy) => set((state) => {
      if (state.hitNotes.has(noteId)) return {};
      
      const points = accuracy === 'perfect' ? 100 : 50;
      const newCombo = state.combo + 1;
      
      const newHits = new Set(state.hitNotes);
      newHits.add(noteId);

      const note = state.currentSong?.notes.find(n => n.id === noteId);
      const laneIndex = note ? note.laneIndex : 0;

      return {
        score: state.score + (points * Math.min(newCombo, 10)), // 10x max multiplier
        combo: newCombo,
        maxCombo: Math.max(state.maxCombo, newCombo),
        health: Math.min(100, state.health + 5),
        hitNotes: newHits,
        lastHit: { laneIndex, accuracy, id: noteId, time: Date.now() }
      };
    }),

    registerMiss: () => set((state) => ({
      combo: 0,
      health: Math.max(0, state.health - 10)
    })),
    
    setMidiSpeed: (speed) => set({ midiSpeed: speed }),
    setScrollSpeed: (speed) => set({ scrollSpeed: speed }),
    setDecibelThreshold: (db) => set({ decibelThreshold: db }),
    setLastPlayedSong: (songMeta) => set({ lastPlayedSong: songMeta }),
    setDemoMode: (val) => set({ demoMode: Boolean(val) }),
    toggleDemoMode: () => set((state) => ({ demoMode: !state.demoMode }))
  }
    }),
    {
      name: 'kalimba-game-settings',
      partialize: (state) => ({
        decibelThreshold: state.decibelThreshold,
        scrollSpeed: state.scrollSpeed,
        midiSpeed: state.midiSpeed,
        lastPlayedSong: state.lastPlayedSong,
        demoMode: state.demoMode
      })
    }
  )
);

if (typeof window !== 'undefined' && import.meta.env?.DEV) {
  window.__kalimbaGameStore = useGameStore;
}

export default useGameStore;