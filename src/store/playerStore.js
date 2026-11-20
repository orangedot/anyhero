import { create } from 'zustand';
import { DEFAULT_AVATAR } from '../utils/avatarUtils';

const LOCAL_STORAGE_PROFILE_KEY = 'kalimba_hero_player_profile';
const LOCAL_STORAGE_SONGS_KEY = 'kalimba_hero_community_songs';

// Initial sample community players (NO points/scores, purely community profiles & custom vibes)
const INITIAL_COMMUNITY_PLAYERS = [
  {
    id: 'player-1',
    name: 'Maya Vibe',
    avatar: { character: 'capybara', bgColor: '#ff007f', expression: 'chill', accessory: 'headphones' },
    favoriteScale: 'Hokema B9 - A Minor',
    status: 'Strumming evening lullabies 🌙',
    joined: '2026-08-12',
    songsCount: 3
  },
  {
    id: 'player-2',
    name: 'CyberPlucker',
    avatar: { character: 'cat', bgColor: '#00ffcc', expression: 'starry', accessory: 'sunnies' },
    favoriteScale: '17-Key C Major',
    status: 'Testing 2-tine octave harmony 🔥',
    joined: '2026-08-20',
    songsCount: 5
  },
  {
    id: 'player-3',
    name: 'ZenPanda',
    avatar: { character: 'panda', bgColor: '#54a0ff', expression: 'vibing', accessory: 'flower' },
    favoriteScale: 'Sansula - A Minor',
    status: 'Kalimba + Rain sounds therapy 🌧️',
    joined: '2026-08-28',
    songsCount: 2
  }
];

const INITIAL_COMMUNITY_SONGS = [
  {
    id: 'comm-1',
    title: '🌿 Sunset Breeze (Original)',
    creator: 'Maya Vibe',
    notesCount: 42,
    date: '2026-08-30',
    notes: [
      { id: 'n1', laneIndex: 0, midi: 69, time: 2.0, duration: 0.5, color: '#ff007f' },
      { id: 'n2', laneIndex: 2, midi: 60, time: 2.5, duration: 0.5, color: '#00ffcc' },
      { id: 'n3', laneIndex: 4, midi: 57, time: 3.0, duration: 0.5, color: '#ffa502' },
      { id: 'n4', laneIndex: 6, midi: 64, time: 3.5, duration: 0.5, color: '#54a0ff' },
      { id: 'n5', laneIndex: 8, midi: 71, time: 4.0, duration: 0.5, color: '#2ed573' }
    ]
  }
];

// Load profile from localStorage or default
const loadSavedProfile = () => {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_PROFILE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn("Failed loading saved player profile:", e);
  }
  return {
    id: `usr-${Date.now()}`,
    name: 'Kalimba Hero',
    avatar: DEFAULT_AVATAR,
    favoriteScale: 'Hokema B9 - A Minor',
    status: 'Plucking chill tunes... 🌿',
    joined: new Date().toISOString().split('T')[0]
  };
};

const loadSavedSongs = () => {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_SONGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.warn("Failed loading saved community songs:", e);
  }
  return INITIAL_COMMUNITY_SONGS;
};

export const usePlayerStore = create((set, get) => ({
  profile: loadSavedProfile(),
  communityPlayers: INITIAL_COMMUNITY_PLAYERS,
  communitySongs: loadSavedSongs(),
  isLoading: false,

  actions: {
    updateProfile: (newProfile) => {
      const updated = { ...get().profile, ...newProfile };
      set({ profile: updated });
      try {
        localStorage.setItem(LOCAL_STORAGE_PROFILE_KEY, JSON.stringify(updated));
      } catch (e) {
        console.warn("Failed saving profile:", e);
      }
      // Sync to Cloudflare API if online
      get().actions.publishProfileToCloudflare(updated);
    },

    publishProfileToCloudflare: async (profileToSync) => {
      try {
        await fetch('/api/players', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(profileToSync || get().profile)
        });
      } catch (e) {
        // Silent fallback for offline dev
      }
    },

    fetchCommunityData: async () => {
      set({ isLoading: true });
      try {
        const [playersRes, songsRes] = await Promise.all([
          fetch('/api/players'),
          fetch('/api/songs')
        ]);
        
        const pType = playersRes.headers.get('content-type') || '';
        if (playersRes.ok && pType.includes('application/json')) {
          const playersData = await playersRes.json();
          if (Array.isArray(playersData) && playersData.length > 0) {
            set({ communityPlayers: playersData });
          }
        }
        const sType = songsRes.headers.get('content-type') || '';
        if (songsRes.ok && sType.includes('application/json')) {
          const songsData = await songsRes.json();
          if (Array.isArray(songsData) && songsData.length > 0) {
            set({ communitySongs: songsData });
          }
        }
      } catch (e) {
        // Offline / local dev fallback
      } finally {
        set({ isLoading: false });
      }
    },

    uploadCommunitySong: async (newSong) => {
      const songObj = {
        id: `comm-${Date.now()}`,
        title: newSong.title || 'Untitled Kalimba Jam',
        creator: get().profile.name,
        notesCount: newSong.notes?.length || 0,
        date: new Date().toISOString().split('T')[0],
        notes: newSong.notes || []
      };

      set(state => {
        const updatedSongs = [songObj, ...state.communitySongs];
        try {
          localStorage.setItem(LOCAL_STORAGE_SONGS_KEY, JSON.stringify(updatedSongs));
        } catch (e) {
          console.warn("Failed saving song locally:", e);
        }
        return { communitySongs: updatedSongs };
      });

      try {
        await fetch('/api/songs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(songObj)
        });
      } catch (e) {
        console.warn("Saved song locally");
      }
    }
  }
}));
