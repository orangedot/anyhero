import React from 'react';
import useGameStore from '../../store/gameStore';

export default function HUD() {
  const { score, combo, health } = useGameStore();
  const setGameState = useGameStore(s => s.actions.setGameState);

  return (
    <div className="hud-overlay">
      <div className="top-bar">
        <div className="score-box">
           <span className="label">SCORE</span>
           <span className="value">{score.toLocaleString()}</span>
        </div>
        <div className="health-bar">
           <div className="fill" style={{ width: `${health}%`, background: health > 30 ? '#2ecc71' : '#e74c3c' }} />
        </div>
      </div>

      {combo > 5 && (
        <div className="combo-splash">
          {combo}x COMBO!
        </div>
      )}

      <button className="btn-stop" onClick={() => setGameState('menu')}>STOP</button>
    </div>
  );
}