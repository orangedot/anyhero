import React, { useEffect, useState } from 'react';
import { usePlayerStore } from '../../store/playerStore';
import { getAvatarSvg } from '../../utils/avatarUtils';
import AvatarCreator from './AvatarCreator';
import useGameStore from '../../store/gameStore';
import useTunerStore from '../../store/tunerStore';
import ModalDialog from './ModalDialog';
import { IconUsers, IconMusic, IconPlay, IconUpload, IconUser, IconX } from './Icons';

export default function PlayerBoard({ onClose }) {
  const profile = usePlayerStore(s => s.profile);
  const communityPlayers = usePlayerStore(s => s.communityPlayers);
  const communitySongs = usePlayerStore(s => s.communitySongs);
  const fetchCommunityData = usePlayerStore(s => s.actions.fetchCommunityData);
  const uploadCommunitySong = usePlayerStore(s => s.actions.uploadCommunitySong);
  const startGame = useGameStore(s => s.actions.startGame);
  const requestMic = useGameStore(s => s.actions.requestMic);
  const lanes = useTunerStore(s => s.getActiveLanes());

  const [showAvatarEditor, setShowAvatarEditor] = useState(false);
  const [activeTab, setActiveTab] = useState('players');

  useEffect(() => {
    fetchCommunityData();
  }, [fetchCommunityData]);

  const handlePlayCommunitySong = (song) => {
    if (song.notes && song.notes.length > 0) {
      requestMic();
      const lastNote = song.notes.reduce((latest, note) => Math.max(latest, note.time), 0);
      startGame({ notes: song.notes, duration: lastNote + 1.5 }, song.title, {
        id: song.id,
        label: song.title,
        hint: song.creator ? `By ${song.creator}` : 'Community jam',
        notes: song.notes,
        source: 'community'
      });
      if (onClose) onClose();
    }
  };

  const handleShareCurrentJam = () => {
    const songTitle = prompt('Enter a title for your custom Kalimba song:', 'My Kalimba Jam');
    if (!songTitle) return;

    const palette = ['#d9a45b', '#c96f53', '#5cb88a', '#6389b8', '#9f78a8'];
    const activeLanes = lanes.length > 0 ? lanes : [{ laneIndex: 0, midi: 60 }];
    const sampleNotes = Array.from({ length: 30 }).map((_, i) => {
      const l = activeLanes[i % activeLanes.length];
      return {
        id: `note-${i}`,
        laneIndex: l.laneIndex,
        midi: l.midi,
        time: 2.0 + i * 0.4,
        duration: 0.5,
        color: palette[i % palette.length]
      };
    });

    uploadCommunitySong({
      title: songTitle,
      notes: sampleNotes
    });

    alert('Song shared with the Kalimba community.');
  };

  return (
    <ModalDialog
      isOpen={true}
      onClose={onClose}
      titleId="community-dialog-title"
      variant="modal"
      className="playerboard-card"
    >
      <div className="dialog-header">
        <div className="dialog-title-wrap">
          <h2 id="community-dialog-title">Global Community</h2>
          <span className="dialog-subtitle">Player profiles, instruments, and shared songs — no scores or rankings</span>
        </div>
        <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
          <IconX size={18} />
        </button>
      </div>

      <div className="dialog-tabs-bar" role="tablist">
        <button
          type="button"
          className={`dialog-tab-pill ${activeTab === 'players' ? 'active' : ''}`}
          onClick={() => setActiveTab('players')}
        >
          <IconUsers size={15} />
          <span>Players ({communityPlayers.length + 1})</span>
        </button>
        <button
          type="button"
          className={`dialog-tab-pill ${activeTab === 'songs' ? 'active' : ''}`}
          onClick={() => setActiveTab('songs')}
        >
          <IconMusic size={15} />
          <span>Shared Songs ({communitySongs.length})</span>
        </button>
      </div>

      <div className="dialog-scroll-body studio-scroll">
        {/* Player Profile Summary Banner */}
        <div className="my-profile-banner">
          <div className="banner-identity">
            <div
              className="my-avatar-mini"
              dangerouslySetInnerHTML={{ __html: getAvatarSvg(profile.avatar, 56) }}
            />
            <div className="my-details">
              <div className="name-row">
                <span className="my-name">{profile.name}</span>
                <span className="my-scale-tag">{profile.favoriteScale}</span>
              </div>
              <p className="my-status">"{profile.status}"</p>
            </div>
          </div>
          <div className="profile-banner-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setShowAvatarEditor(true)}>
              <IconUser size={15} />
              <span>Edit Profile</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={handleShareCurrentJam}>
              <IconUpload size={15} />
              <span>Share Song</span>
            </button>
          </div>
        </div>

        {activeTab === 'players' ? (
          <div className="players-grid">
            <div className="player-card is-me">
              <span className="me-badge">YOU</span>
              <div
                className="card-avatar"
                dangerouslySetInnerHTML={{ __html: getAvatarSvg(profile.avatar, 68) }}
              />
              <h4 className="player-card-name">{profile.name}</h4>
              <span className="player-scale">{profile.favoriteScale}</span>
              <p className="player-status-quote">"{profile.status}"</p>
            </div>

            {communityPlayers.map(p => (
              <div key={p.id} className="player-card">
                <div
                  className="card-avatar"
                  dangerouslySetInnerHTML={{ __html: getAvatarSvg(p.avatar, 68) }}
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
                  <span className="song-meta">
                    Created by <b>{s.creator}</b> · {s.notesCount} Notes · {s.date}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handlePlayCommunitySong(s)}
                >
                  <IconPlay size={15} />
                  <span>Play</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {showAvatarEditor && <AvatarCreator onClose={() => setShowAvatarEditor(false)} />}
    </ModalDialog>
  );
}
