import React from 'react';
import { Boss } from './types';

interface BossProps {
  boss: Boss;
}

const BossComponent: React.FC<BossProps> = ({ boss }) => {
  if (!boss) return null;

  const healthPercentage = (boss.hp / boss.maxHp) * 100;

  return (
    <div
      style={{
        position: 'absolute',
        left: boss.x,
        top: boss.y,
        width: boss.w,
        height: boss.h,
        backgroundColor: boss.color,
        boxShadow: `0 0 20px ${boss.glowColor}`,
        border: '2px solid #fff',
        borderRadius: '10px',
        textAlign: 'center',
        color: '#fff',
        fontFamily: '"Bungee", cursive',
        fontSize: '24px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '10px',
      }}
    >
      <div>{boss.name}</div>
      <div style={{ width: '100%', backgroundColor: '#333', borderRadius: '5px', overflow: 'hidden' }}>
        <div
          style={{
            width: `${healthPercentage}%`,
            height: '20px',
            backgroundColor: '#FF3131',
            transition: 'width 0.5s ease-in-out',
          }}
        />
      </div>
    </div>
  );
};

export default BossComponent;
