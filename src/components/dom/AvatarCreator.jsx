import React, { useState } from 'react';
import { 
  getAvatarSvg, 
  AVATAR_CHARACTERS, 
  AVATAR_COLORS, 
  AVATAR_EXPRESSIONS, 
  AVATAR_ACCESSORIES 
} from '../../utils/avatarUtils';
import { usePlayerStore } from '../../store/playerStore';

export default function AvatarCreator({ onClose }) {
  const profile = usePlayerStore(s => s.profile);
  const updateProfile = usePlayerStore(s => s.actions.updateProfile);

  const [avatar, setAvatar] = useState(profile.avatar || {});
  const [playerName, setPlayerName] = useState(profile.name || 'Kalimba Player');
  const [statusText, setStatusText] = useState(profile.status || 'Plucking chill tunes... 🌿');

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
    updateProfile({
      name: playerName.trim() || 'Kalimba Player',
      avatar,
      status: statusText.trim() || 'Plucking chill tunes... 🌿'
    });
    if (onClose) onClose();
  };

  return (
    <div className="avatar-modal-overlay">
      <div className="avatar-creator-card">
        <div className="avatar-header">
          <h2>🎨 Cartoon Avatar & Profile</h2>
          <button className="close-x-btn" onClick={onClose}>✕</button>
        </div>

        <div className="avatar-editor-body">
          {/* Live Preview Box */}
          <div className="avatar-preview-box">
            <div 
              className="avatar-svg-holder"
              dangerouslySetInnerHTML={{ __html: getAvatarSvg(avatar, 130) }}
            />
            <button className="randomize-btn-neon" onClick={handleRandomize}>
              🎲 Shuffle Avatar
            </button>
          </div>

          {/* Profile Name & Status inputs */}
          <div className="avatar-inputs-column">
            <div className="input-group">
              <label>Player Name</label>
              <input 
                type="text" 
                maxLength={20}
                value={playerName} 
                onChange={e => setPlayerName(e.target.value)} 
                placeholder="Enter player handle..."
              />
            </div>

            <div className="input-group">
              <label>Community Status Message</label>
              <input 
                type="text" 
                maxLength={45}
                value={statusText} 
                onChange={e => setStatusText(e.target.value)} 
                placeholder="What are you plucking today?"
              />
            </div>

            {/* Customization Selectors */}
            <div className="avatar-controls-grid">
              {/* Character selection */}
              <div className="selector-block">
                <span className="selector-title">Character Base</span>
                <div className="options-row">
                  {AVATAR_CHARACTERS.map(c => (
                    <button
                      key={c.id}
                      className={`opt-chip ${avatar.character === c.id ? 'active' : ''}`}
                      onClick={() => setAvatar({ ...avatar, character: c.id })}
                    >
                      {c.emoji} {c.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Background Color selection */}
              <div className="selector-block">
                <span className="selector-title">Aura Color</span>
                <div className="color-swatches-row">
                  {AVATAR_COLORS.map(c => (
                    <button
                      key={c.id}
                      className={`color-swatch-btn ${avatar.bgColor === c.hex ? 'active' : ''}`}
                      style={{ backgroundColor: c.hex }}
                      onClick={() => setAvatar({ ...avatar, bgColor: c.hex })}
                    />
                  ))}
                </div>
              </div>

              {/* Expression selection */}
              <div className="selector-block">
                <span className="selector-title">Facial Vibe</span>
                <div className="options-row">
                  {AVATAR_EXPRESSIONS.map(e => (
                    <button
                      key={e.id}
                      className={`opt-chip ${avatar.expression === e.id ? 'active' : ''}`}
                      onClick={() => setAvatar({ ...avatar, expression: e.id })}
                    >
                      {e.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Accessory selection */}
              <div className="selector-block">
                <span className="selector-title">Accessory</span>
                <div className="options-row">
                  {AVATAR_ACCESSORIES.map(a => (
                    <button
                      key={a.id}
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

        <div className="avatar-footer">
          <button className="cartoon-btn secondary" onClick={onClose}>Cancel</button>
          <button className="cartoon-btn primary" onClick={handleSave}>Save Profile ✨</button>
        </div>
      </div>
    </div>
  );
}
