import React, { useEffect, useState } from 'react';
import { usePlayerStore } from '../../store/playerStore';
import { getAvatarSvg } from '../../utils/avatarUtils';
import AvatarCreator from './AvatarCreator';
import useGameStore from '../../store/gameStore';
import useTunerStore from '../../store/tunerStore';

export default function PlayerBoard({ onClose }) {
  const profile = usePlayerStore(s => s.profile);
  const communityPlayers = usePlayerStore(s => s.communityPlayers);
  const communitySongs = usePlayerStore(s => s.communitySongs);
  const fetchCommunityData = usePlayerStore(s => s.actions.fetchCommunityData);
  const uploadCommunitySong = usePlayerStore(s => s.actions.uploadCommunitySong);
  const startGame = useGameStore(s => s.actions.startGame);
  const lanes = useTunerStore(s => s.getActiveLanes());

  const [showAvatarEditor, setShowAvatarEditor] = useState(false);
  const [activeTab, setActiveTab] = useState('players'); // 'players' | 'songs'

  useEffect(() => {
    fetchCommunityData();
  }, [fetchCommunityData]);

  // Play a community song
  const handlePlayCommunitySong = (song) => {
    if (song.notes && song.notes.length > 0) {
      startGame({ notes: song.notes, duration: 60 }, song.title);
      if (onClose) onClose();
    }
  };

  // Upload current custom jam to community
  const handleShareCurrentJam = () => {
    const songTitle = prompt("Enter a title for your custom Kalimba song:", "My Kalimba Jam");
    if (!songTitle) return;

    // Generate a random 30-note sample chart or use current lanes
    const sampleNotes = Array.from({ length: 30 }).map((_, i) => {
      const l = lanes[i % lanes.length];
      return {
        id: `note-${i}`,
        laneIndex: l.laneIndex,
        midi: l.midi,
        time: 2.0 + i * 0.4,
        duration: 0.5,
        color: `hsl(${(i * 35) % 360}, 85%, 65%)`
      };
    });

    uploadCommunitySong({
      title: songTitle,
      notes: sampleNotes
    });

    alert("✨ Song shared with the global Kalimba community!");
  };

  return (
    <div className="playerboard-modal-overlay">
      <div className="playerboard-card">
        {/* Header */}
        <div className="playerboard-header">
          <div className="title-group">
            <h2>🌐 Global Kalimba Community</h2>
            <span className="subtitle-no-points">Explore player profiles, avatars, and shared tunes (No points, just music!)</span>
          </div>
          <button className="close-x-btn" onClick={onClose}>✕</button>
        </div>

        {/* Top My-Profile Summary */}
        <div className="my-profile-banner">
          <div 
            className="my-avatar-mini"
            dangerouslySetInnerHTML={{ __html: getAvatarSvg(profile.avatar, 64) }}
          />
          <div className="my-details">
            <div className="name-row">
              <span className="my-name">{profile.name}</span>
              <span className="my-scale-tag">🎹 {profile.favoriteScale}</span>
            </div>
            <p className="my-status">"{profile.status}"</p>
          </div>
          <div className="profile-banner-actions">
            <button className="cartoon-mini-btn" onClick={() => setShowAvatarEditor(true)}>
              ✏️ Edit Avatar
            </button>
            <button className="cartoon-mini-btn primary" onClick={handleShareCurrentJam}>
              📤 Share Song
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="community-tabs-row">
          <button 
            className={`tab-btn ${activeTab === 'players' ? 'active' : ''}`}
            onClick={() => setActiveTab('players')}
          >
            👥 Kalimba Players ({communityPlayers.length + 1})
          </button>
          <button 
            className={`tab-btn ${activeTab === 'songs' ? 'active' : ''}`}
            onClick={() => setActiveTab('songs')}
          >
            🎵 Shared Community Songs ({communitySongs.length})
          </button>
        </div>

        {/* Content Body */}
        <div className="community-content-body">
          {activeTab === 'players' ? (
            <div className="players-grid">
              {/* Render current user card first */}
              <div className="player-card is-me">
                <span className="me-badge">YOU</span>
                <div 
                  className="card-avatar"
                  dangerouslySetInnerHTML={{ __html: getAvatarSvg(profile.avatar, 70) }}
                />
                <h4 className="player-card-name">{profile.name}</h4>
                <span className="player-scale">{profile.favoriteScale}</span>
                <p className="player-status-quote">"{profile.status}"</p>
              </div>

              {/* Render fellow community players */}
              {communityPlayers.map(p => (
                <div key={p.id} className="player-card">
                  <div 
                    className="card-avatar"
                    dangerouslySetInnerHTML={{ __html: getAvatarSvg(p.avatar, 70) }}
                  />
                  <h4 className="player-card-name">{p.name}</h4>
                  <span className="player-scale">{p.favoriteScale}</span>
                  <p className="player-status-quote">"{p.status}"</p>
                  <span className="joined-date">Joined {p.joined}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="community-songs-list">
              {communitySongs.map(s => (
                <div key={s.id} className="community-song-row">
                  <div className="song-info">
                    <span className="song-title">{s.title}</span>
                    <span className="song-meta">Created by <b>{s.creator}</b> • {s.notesCount} Notes • {s.date}</span>
                  </div>
                  <button 
                    className="cartoon-btn primary play-song-btn"
                    onClick={() => handlePlayCommunitySong(s)}
                  >
                    ▶️ Play Song
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Embedded Avatar Editor Modal */}
      {showAvatarEditor && (
        <AvatarCreator onClose={() => setShowAvatarEditor(false)} />
      )}
    </div>
  );
}
