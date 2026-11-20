import React, { useState } from 'react';
import {
  getAvatarSvg,
  AVATAR_CHARACTERS,
  AVATAR_COLORS,
  AVATAR_EXPRESSIONS,
  AVATAR_ACCESSORIES
} from '../../utils/avatarUtils';
import { usePlayerStore } from '../../store/playerStore';
import useTunerStore, { SCALES } from '../../store/tunerStore';
import { useTheme } from '../../utils/theme';
import ModelSelectorModal from './ModelSelectorModal';
import ModalDialog from './ModalDialog';
import {
  IconX,
  IconShuffle,
  IconTuning,
  IconChevronDown,
  IconSun,
  IconMoon,
  IconMonitor
} from './Icons';

export default function AvatarCreator({ onClose }) {
  const profile = usePlayerStore(s => s.profile);
  const updateProfile = usePlayerStore(s => s.actions.updateProfile);
  const currentScaleId = useTunerStore(s => s.currentScaleId);
  const setScale = useTunerStore(s => s.setScale);
  const getScaleInfo = useTunerStore(s => s.getScaleInfo);
  const { preference, resolvedTheme, setThemePreference } = useTheme();

  const [avatar, setAvatar] = useState(profile.avatar || {});
  const [playerName, setPlayerName] = useState(profile.name || 'Kalimba Player');
  const [statusText, setStatusText] = useState(profile.status || 'Practicing evening melodies');
  const [selectedScaleId, setSelectedScaleId] = useState(currentScaleId || 'b9_am');
  const [showModelSelector, setShowModelSelector] = useState(false);

  const handleRandomize = () => {
    const char = AVATAR_CHARACTERS[Math.floor(Math.random() * AVATAR_CHARACTERS.length)].id;
    const col = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)].hex;
    const exp = AVATAR_EXPRESSIONS[Math.floor(Math.random() * AVATAR_EXPRESSIONS.length)].id;
    const acc = AVATAR_ACCESSORIES[Math.floor(Math.random() * AVATAR_ACCESSORIES.length)].id;

    setAvatar({
      character: char,
      bgColor: col,
      expression: exp,
      accessory: acc
    });
  };

  const handleSave = () => {
    setScale(selectedScaleId);
    const scaleLabel = getScaleInfo(selectedScaleId)?.label || profile.favoriteScale;
    updateProfile({
      name: playerName.trim() || 'Kalimba Player',
      avatar,
      favoriteScale: scaleLabel,
      status: statusText.trim() || 'Practicing evening melodies'
    });
    if (onClose) onClose();
  };

  return (
    <ModalDialog
      isOpen={true}
      onClose={onClose}
      titleId="profile-dialog-title"
      variant="modal"
      className="avatar-creator-card"
    >
      <div className="dialog-header">
        <div className="dialog-title-wrap">
          <h2 id="profile-dialog-title">Profile &amp; Studio Avatar</h2>
          <span className="dialog-subtitle">Customize your studio identity and theme</span>
        </div>
        <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
          <IconX size={18} />
        </button>
      </div>

      <div className="dialog-scroll-body studio-scroll">
        <div className="avatar-editor-body">
          {/* Live Preview Column */}
          <div className="avatar-preview-box">
            <div
              className="avatar-svg-holder"
              dangerouslySetInnerHTML={{ __html: getAvatarSvg(avatar, 116) }}
            />
            <button type="button" className="btn btn-secondary" onClick={handleRandomize}>
              <IconShuffle size={15} />
              <span>Shuffle Avatar</span>
            </button>
          </div>

          {/* Form & Customization Controls */}
          <div className="avatar-inputs-column">
            <div className="input-group">
              <label htmlFor="player-name-input">Player Name</label>
              <input
                id="player-name-input"
                className="studio-input"
                type="text"
                maxLength={20}
                value={playerName}
                onChange={e => setPlayerName(e.target.value)}
                placeholder="Enter player handle..."
              />
            </div>

            <div className="input-group">
              <label>Favorite Kalimba Model</label>
              <button
                type="button"
                className="avatar-scale-picker-btn"
                onClick={() => setShowModelSelector(true)}
              >
                <div className="scale-picker-left">
                  <IconTuning size={16} />
                  <span className="scale-picker-name">{getScaleInfo(selectedScaleId)?.label || selectedScaleId}</span>
                </div>
                <span className="change-hint">
                  Change <IconChevronDown size={13} />
                </span>
              </button>
            </div>

            <div className="input-group">
              <label htmlFor="player-status-input">Status Note</label>
              <input
                id="player-status-input"
                className="studio-input"
                type="text"
                maxLength={45}
                value={statusText}
                onChange={e => setStatusText(e.target.value)}
                placeholder="What are you playing today?"
              />
            </div>

            <div className="selector-block">
              <span className="selector-title">Appearance</span>
              <div className="options-row">
                <button
                  type="button"
                  className={`opt-chip ${preference === 'system' ? 'active' : ''}`}
                  onClick={() => setThemePreference('system')}
                >
                  <IconMonitor size={13} /> System ({resolvedTheme})
                </button>
                <button
                  type="button"
                  className={`opt-chip ${preference === 'light' ? 'active' : ''}`}
                  onClick={() => setThemePreference('light')}
                >
                  <IconSun size={13} /> Light
                </button>
                <button
                  type="button"
                  className={`opt-chip ${preference === 'dark' ? 'active' : ''}`}
                  onClick={() => setThemePreference('dark')}
                >
                  <IconMoon size={13} /> Dark
                </button>
              </div>
            </div>

            <div className="avatar-controls-grid">
              <div className="selector-block">
                <span className="selector-title">Character</span>
                <div className="options-row">
                  {AVATAR_CHARACTERS.map(c => (
                    <button
                      key={c.id}
                      type="button"
                      className={`opt-chip ${avatar.character === c.id ? 'active' : ''}`}
                      onClick={() => setAvatar({ ...avatar, character: c.id })}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="selector-block">
                <span className="selector-title">Ring Tone</span>
                <div className="color-swatches-row">
                  {AVATAR_COLORS.map(c => (
                    <button
                      key={c.id}
                      type="button"
                      aria-label={c.name}
                      className={`color-swatch-btn ${avatar.bgColor === c.hex ? 'active' : ''}`}
                      style={{ backgroundColor: c.hex }}
                      onClick={() => setAvatar({ ...avatar, bgColor: c.hex })}
                    />
                  ))}
                </div>
              </div>

              <div className="selector-block">
                <span className="selector-title">Expression</span>
                <div className="options-row">
                  {AVATAR_EXPRESSIONS.map(e => (
                    <button
                      key={e.id}
                      type="button"
                      className={`opt-chip ${avatar.expression === e.id ? 'active' : ''}`}
                      onClick={() => setAvatar({ ...avatar, expression: e.id })}
                    >
                      {e.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="selector-block">
                <span className="selector-title">Accessory</span>
                <div className="options-row">
                  {AVATAR_ACCESSORIES.map(a => (
                    <button
                      key={a.id}
                      type="button"
                      className={`opt-chip ${avatar.accessory === a.id ? 'active' : ''}`}
                      onClick={() => setAvatar({ ...avatar, accessory: a.id })}
                    >
                      {a.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="dialog-footer">
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn-primary" onClick={handleSave}>
          Save Profile
        </button>
      </div>

      <ModelSelectorModal
        isOpen={showModelSelector}
        onClose={() => setShowModelSelector(false)}
        currentScaleId={selectedScaleId}
        onSelectScale={id => setSelectedScaleId(id)}
      />
    </ModalDialog>
  );
}
