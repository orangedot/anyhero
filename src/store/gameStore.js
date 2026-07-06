import { create } from 'zustand';

const useGameStore = create((set) => ({
  gameState: 'menu', // menu, tuning, playing, paused, summary
  
  // Gameplay Stats
  score: 0,
  combo: 0,
  maxCombo: 0,
  health: 100,
  currentPitch: 0,
  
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

  actions: {
    setGameState: (state) => set({ gameState: state }),
    setCurrentPitch: (pitch) => set({ currentPitch: pitch }),
    
    startGame: (songData, songUrl = null) => {
      set({ 
        gameState: 'playing', 
        score: 0, 
        combo: 0, 
        health: 100, 
        songTime: -2, // 2 second countdown
        currentSong: songData,
        currentSongUrl: songUrl,
        isPlaying: true,
        hitNotes: new Set(),
        playedMidi: null,
        lastHit: null,
        activeFreqs: [],
        playedMidis: []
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
        songTime: -2,
        isPlaying: true,
        hitNotes: new Set(),
        playedMidi: null,
        lastHit: null,
        activeFreqs: [],
        playedMidis: []
      };
    }),

    updateTime: (delta) => set((state) => {
        if (!state.isPlaying) return {};
        const newTime = state.songTime + (delta * state.midiSpeed);
        
        // Auto-end song
        if (state.currentSong && newTime > state.currentSong.duration + 2) {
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
    setScrollSpeed: (speed) => set({ scrollSpeed: speed })
  }
}));

export default useGameStore;