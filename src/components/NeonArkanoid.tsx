import { useEffect, useRef, useState, useCallback } from 'react';
import { SphahBlastOrbitEngine } from '@/game/engine';
import { GameState, GameMode, GameData } from '@/game/types';
import { PADDLE_SKINS, getUnlockedSkins, getSelectedSkin, setSelectedSkin } from '@/game/skins';
import { ACHIEVEMENTS, getUnlockedAchievements } from '@/game/achievements';
import { getLevels, getUnlockedLevel } from '@/game/levels';
import BossComponent from '@/game/Boss';
import { Pause, Play, Square, Lock } from 'lucide-react';

const CANVAS_W = 640;
const CANVAS_H = 800;

export default function SphahBlastOrbit() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<SphahBlastOrbitEngine | null>(null);
  const [gameState, setGameState] = useState<GameState>('menu');
  const [gameData, setGameData] = useState<GameData | null>(null);
  const [achievementToast, setAchievementToast] = useState<{ name: string; icon: string } | null>(null);
  const [scale, setScale] = useState(1);

  const [showQuitConfirm, setShowQuitConfirm] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      const container = containerRef.current;
      if (!container) return;
      
      const windowW = window.innerWidth;
      const windowH = window.innerHeight - 150; // Leave space for UI elements
      
      const scaleW = windowW / CANVAS_W;
      const scaleH = windowH / CANVAS_H;
      const newScale = Math.min(1, scaleW, scaleH);
      
      setScale(newScale);
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const engine = new SphahBlastOrbitEngine(canvas);
    engine.onStateChange = setGameState;
    engine.onDataChange = setGameData;
    engine.onAchievement = (name, icon) => {
      setAchievementToast({ name, icon });
      setTimeout(() => setAchievementToast(null), 3000);
    };
    engine.start();
    engineRef.current = engine;
    return () => { 
      engine.stop();
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const startGame = useCallback((mode: GameMode, startLevel?: number) => {
    engineRef.current?.startGame(mode, startLevel);
  }, []);

  const nextLevel = useCallback(() => {
    engineRef.current?.nextLevel();
  }, []);

  const restart = useCallback(() => {
    setGameState('menu');
    setShowQuitConfirm(false);
    if (engineRef.current) engineRef.current.state = 'menu';
  }, []);

  const pause = useCallback(() => {
    engineRef.current?.pause();
  }, []);

  const resume = useCallback(() => {
    engineRef.current?.resume();
  }, []);

  const handleQuitRequest = useCallback(() => {
    if (gameState === 'playing') {
      engineRef.current?.pause();
    }
    setShowQuitConfirm(true);
  }, [gameState]);

  const cancelQuit = useCallback(() => {
    setShowQuitConfirm(false);
    // Don't auto-resume, let the user click resume if they want
  }, []);

  const handleSelectClassic = useCallback(() => {
    setGameState('levelSelect');
  }, []);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background select-none">
      <div className="text-[10px] text-muted-foreground/50 font-body mb-2 animate-pulse">
        Developed by Vincent Sphamandla Khumalo
      </div>
      <div className="mb-4 flex flex-col items-center animate-in fade-in slide-in-from-top-4 duration-1000">
        <a href="https://postimg.cc/5jf2qS7N" target="_blank" rel="noopener noreferrer" className="group">
          <img 
            src="https://i.postimg.cc/59CQJP8v/Spha_Apps_[Logo]_2.png" 
            alt="Spha Apps" 
            className="h-16 w-auto drop-shadow-[0_0_10px_rgba(0,242,255,0.4)] group-hover:drop-shadow-[0_0_20px_rgba(0,242,255,0.7)] transition-all duration-500 hover:scale-105 active:scale-95"
          />
        </a>
      </div>

      <div 
        ref={containerRef}
        className="relative" 
        style={{ 
          width: CANVAS_W, 
          height: CANVAS_H,
          transform: `scale(${scale})`,
          transformOrigin: 'top center'
        }}
      >
        {(gameState === 'playing' || gameState === 'paused') && gameData && (
          <HUD data={gameData} onPause={pause} onResume={resume} onQuit={handleQuitRequest} isPaused={gameState === 'paused'} />
        )}

        <canvas
          ref={canvasRef}
          className="block mx-auto rounded-lg"
          style={{
            width: '100%',
            height: '100%',
            cursor: gameState === 'playing' ? 'none' : 'default',
          }}
        />

        {engineRef.current?.boss && (
          <div style={{ transform: 'scale(1)', transformOrigin: 'top left' }}>
            <BossComponent boss={engineRef.current.boss} />
          </div>
        )}

        {gameState === 'menu' && <MenuOverlay onSelectMode={() => setGameState('modeSelect')} />}
        {gameState === 'modeSelect' && <ModeSelectOverlay onSelect={startGame} onSelectClassic={handleSelectClassic} onBack={() => { setGameState('menu'); if (engineRef.current) engineRef.current.state = 'menu'; }} />}
        {gameState === 'levelSelect' && <LevelSelectOverlay onSelect={(lvl) => startGame('classic', lvl)} onBack={() => setGameState('modeSelect')} />}
        {gameState === 'paused' && <PauseOverlay onResume={resume} onQuit={handleQuitRequest} />}
        {gameState === 'levelComplete' && <LevelCompleteOverlay data={gameData} onNext={nextLevel} />}
        {gameState === 'gameOver' && <GameOverOverlay data={gameData} onRestart={restart} />}
        {gameState === 'victory' && <VictoryOverlay data={gameData} onRestart={restart} />}

        {showQuitConfirm && (
          <QuitConfirmOverlay onConfirm={restart} onCancel={cancelQuit} />
        )}

        {/* Achievement Toast */}
        {achievementToast && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 glass-panel rounded-lg px-4 py-2 flex items-center gap-2 animate-in slide-in-from-top duration-300">
            <span className="text-lg">{achievementToast.icon}</span>
            <div>
              <p className="text-[10px] text-muted-foreground font-body">ACHIEVEMENT UNLOCKED</p>
              <p className="text-xs font-display text-accent text-glow-green">{achievementToast.name}</p>
            </div>
          </div>
        )}
      </div>

      <p className="mt-4 text-xs text-muted-foreground font-body">
        Mouse to move · Click to launch · Space for laser · P to pause
      </p>
    </div>
  );
}

function HUD({ data, onPause, onResume, onQuit, isPaused }: { 
  data: GameData; 
  onPause: () => void; 
  onResume: () => void; 
  onQuit: () => void;
  isPaused: boolean;
}) {
  return (
    <div className="absolute top-0 left-0 right-0 z-10 flex items-start justify-between px-3 pt-2 pointer-events-none font-display text-xs"
      style={{ maxWidth: CANVAS_W }}>
      <div className="flex flex-col gap-0.5">
        <span className="text-primary text-glow-cyan">SCORE: {data.score.toLocaleString()}</span>
        <span className="text-muted-foreground">HI: {data.highScore.toLocaleString()}</span>
        <span className="text-primary">LVL {data.level}</span>
      </div>
      
      {/* Game Controls */}
      <div className="flex gap-2 pointer-events-auto">
        {isPaused ? (
          <button 
            onClick={onResume}
            className="p-1.5 rounded-full bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20 transition-colors"
            title="Resume"
          >
            <Play size={16} fill="currentColor" />
          </button>
        ) : (
          <button 
            onClick={onPause}
            className="p-1.5 rounded-full bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20 transition-colors"
            title="Pause"
          >
            <Pause size={16} fill="currentColor" />
          </button>
        )}
        <button 
          onClick={onQuit}
          className="p-1.5 rounded-full bg-destructive/10 border border-destructive/30 text-destructive hover:bg-destructive/20 transition-colors"
          title="Quit to Menu"
        >
          <Square size={16} fill="currentColor" />
        </button>
      </div>

      <div className="flex flex-col items-end gap-0.5">
        <span className="text-accent">{'♥'.repeat(Math.max(0, data.lives))}</span>
        {data.multiplier > 1 && (
          <span className="text-secondary text-glow-magenta">x{data.multiplier}</span>
        )}
        <div className="flex flex-col gap-1 mt-1 items-end">
          {data.activePowerUps.map((p, i) => (
            <div key={i} className="flex flex-col items-end gap-0.5">
              <span className="text-[8px] text-primary text-glow-cyan leading-none">
                {p.type.toUpperCase()}
              </span>
              <div className="w-16 h-1 bg-primary/10 rounded-full overflow-hidden border border-primary/20">
                <div 
                  className="h-full bg-primary text-glow-cyan transition-all duration-100 ease-linear"
                  style={{ width: `${(p.duration / p.maxDuration) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function GlassPanel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`absolute inset-0 z-20 flex items-center justify-center ${className}`}>
      <div className="glass-panel rounded-xl p-8 text-center min-w-[280px] max-w-[90%] max-h-[80%] overflow-y-auto">
        {children}
      </div>
    </div>
  );
}

function MenuOverlay({ onSelectMode }: { onSelectMode: () => void }) {
  const [showSkins, setShowSkins] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);

  if (showSkins) return <SkinsOverlay onBack={() => setShowSkins(false)} />;
  if (showAchievements) return <AchievementsOverlay onBack={() => setShowAchievements(false)} />;

  return (
    <GlassPanel>
      <div className="mb-6 flex justify-center">
        <img 
          src="https://i.postimg.cc/59CQJP8v/Spha_Apps_[Logo]_2.png" 
          alt="Spha Apps" 
          className="h-20 w-auto drop-shadow-[0_0_15px_rgba(0,242,255,0.5)] animate-pulse-slow"
        />
      </div>
      <h1 className="text-3xl font-display font-bold text-primary text-glow-cyan mb-1">SPHAH</h1>
      <h2 className="text-xl font-display text-primary text-glow-cyan mb-1">BLAST ORBIT</h2>
      <h3 className="text-sm font-display text-secondary text-glow-magenta mb-6">ULTRA</h3>
      <button onClick={onSelectMode} className="block w-full py-3 px-6 mb-3 rounded-lg font-display text-sm sphah-border text-primary hover:bg-primary/10 transition-all active:scale-95">
        START GAME
      </button>
      <button onClick={() => setShowSkins(true)} className="block w-full py-3 px-6 mb-3 rounded-lg font-display text-sm sphah-border text-secondary hover:bg-secondary/10 transition-all active:scale-95">
        PADDLE SKINS
      </button>
      <button onClick={() => setShowAchievements(true)} className="block w-full py-3 px-6 mb-3 rounded-lg font-display text-sm sphah-border text-accent hover:bg-accent/10 transition-all active:scale-95">
        ACHIEVEMENTS
      </button>
      <p className="text-[10px] text-muted-foreground font-body mt-4">DEVELOPED BY VINCENT SPHAMANDLA KHUMALO</p>
    </GlassPanel>
  );
}

function SkinsOverlay({ onBack }: { onBack: () => void }) {
  const unlocked = getUnlockedSkins();
  const [selected, setSelected] = useState(getSelectedSkin());

  const handleSelect = (id: string) => {
    if (!unlocked.includes(id)) return;
    setSelected(id);
    setSelectedSkin(id);
  };

  return (
    <GlassPanel>
      <h2 className="text-lg font-display text-secondary text-glow-magenta mb-4">PADDLE SKINS</h2>
      <div className="space-y-2 mb-4">
        {PADDLE_SKINS.map(skin => {
          const isUnlocked = unlocked.includes(skin.id);
          const isSelected = selected === skin.id;
          return (
            <button
              key={skin.id}
              onClick={() => handleSelect(skin.id)}
              className={`block w-full py-2 px-4 rounded-lg text-left transition-colors border ${
                isSelected
                  ? 'border-accent bg-accent/10'
                  : isUnlocked
                    ? 'border-primary/30 hover:bg-primary/10'
                    : 'border-muted/30 opacity-50 cursor-not-allowed'
              }`}
            >
              <div className="flex items-center gap-3">
                {/* Mini paddle preview */}
                <div
                  className="w-12 h-3 rounded-sm flex-shrink-0"
                  style={{
                    background: isUnlocked
                      ? `linear-gradient(90deg, ${skin.colors.start}, ${skin.colors.mid}, ${skin.colors.end})`
                      : '#333',
                    boxShadow: isUnlocked ? `0 0 8px ${skin.glowColor}` : 'none',
                  }}
                />
                <div className="flex-1 min-w-0">
                  <span className="block text-xs font-display text-primary">
                    {skin.name} {isSelected && '✓'}
                  </span>
                  <span className="block text-[10px] font-body text-muted-foreground">
                    {isUnlocked ? skin.description : `🔒 ${skin.unlockCondition}`}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
      <button onClick={onBack} className="text-xs text-muted-foreground font-body hover:text-primary transition-colors">
        ← BACK
      </button>
    </GlassPanel>
  );
}

function AchievementsOverlay({ onBack }: { onBack: () => void }) {
  const unlocked = getUnlockedAchievements();
  const count = unlocked.length;
  const total = ACHIEVEMENTS.length;

  return (
    <GlassPanel>
      <h2 className="text-lg font-display text-accent text-glow-green mb-1">ACHIEVEMENTS</h2>
      <p className="text-xs text-muted-foreground font-body mb-4">{count}/{total} UNLOCKED</p>
      <div className="space-y-2 mb-4">
        {ACHIEVEMENTS.map(ach => {
          const isUnlocked = unlocked.includes(ach.id);
          return (
            <div
              key={ach.id}
              className={`flex items-center gap-3 py-2 px-3 rounded-lg border ${
                isUnlocked ? 'border-accent/40 bg-accent/5' : 'border-muted/20 opacity-40'
              }`}
            >
              <span className="text-lg flex-shrink-0">{isUnlocked ? ach.icon : '🔒'}</span>
              <div className="text-left">
                <span className="block text-xs font-display text-primary">{ach.name}</span>
                <span className="block text-[10px] font-body text-muted-foreground">{ach.description}</span>
              </div>
            </div>
          );
        })}
      </div>
      <button onClick={onBack} className="text-xs text-muted-foreground font-body hover:text-primary transition-colors">
        ← BACK
      </button>
    </GlassPanel>
  );
}

function ModeSelectOverlay({ onSelect, onSelectClassic, onBack }: { 
  onSelect: (mode: GameMode) => void; 
  onSelectClassic: () => void;
  onBack: () => void; 
}) {
  const modes: { mode: GameMode; label: string; desc: string }[] = [
    { mode: 'classic', label: 'CLASSIC', desc: '30 levels of increasing difficulty' },
    { mode: 'endless', label: 'ENDLESS', desc: 'Play until you drop' },
    { mode: 'bossRush', label: 'BOSS RUSH', desc: 'Face all bosses back to back' },
  ];
  return (
    <GlassPanel>
      <h2 className="text-lg font-display text-primary text-glow-cyan mb-6">SELECT MODE</h2>
      {modes.map(m => (
        <button
          key={m.mode}
          onClick={() => m.mode === 'classic' ? onSelectClassic() : onSelect(m.mode)}
          className="block w-full py-3 px-4 mb-3 rounded-lg font-display text-sm sphah-border text-primary hover:bg-primary/10 transition-colors text-left"
        >
          <span className="block">{m.label}</span>
          <span className="block text-[10px] text-muted-foreground font-body">{m.desc}</span>
        </button>
      ))}
      <button onClick={onBack} className="text-xs text-muted-foreground font-body mt-2 hover:text-primary transition-colors">
        ← BACK
      </button>
    </GlassPanel>
  );
}

function LevelSelectOverlay({ onSelect, onBack }: { onSelect: (lvl: number) => void; onBack: () => void }) {
  const levels = getLevels();
  const unlockedLevel = getUnlockedLevel();

  return (
    <GlassPanel>
      <h2 className="text-lg font-display text-primary text-glow-cyan mb-4">SELECT LEVEL</h2>
      <div className="grid grid-cols-5 gap-2 mb-6 max-h-[300px] overflow-y-auto p-1 custom-scrollbar">
        {levels.map((lvl, i) => {
          const num = i + 1;
          const isUnlocked = num <= unlockedLevel;
          return (
            <button
              key={num}
              disabled={!isUnlocked}
              onClick={() => onSelect(num)}
              className={`aspect-square flex items-center justify-center rounded-lg font-display text-xs border transition-all ${
                isUnlocked 
                  ? 'border-primary/50 text-primary hover:bg-primary/20 hover:scale-105 active:scale-95' 
                  : 'border-muted/20 text-muted-foreground/30 opacity-50 cursor-not-allowed'
              }`}
            >
              {isUnlocked ? num : <Lock size={12} />}
            </button>
          );
        })}
      </div>
      <button onClick={onBack} className="text-xs text-muted-foreground font-body hover:text-primary transition-colors">
        ← BACK
      </button>
    </GlassPanel>
  );
}

function PauseOverlay({ onResume, onQuit }: { onResume: () => void; onQuit: () => void }) {
  return (
    <GlassPanel>
      <h2 className="text-xl font-display text-primary text-glow-cyan mb-6">PAUSED</h2>
      <button onClick={onResume} className="block w-full py-3 px-6 mb-3 rounded-lg font-display text-sm sphah-border text-primary hover:bg-primary/10 transition-colors">
        RESUME
      </button>
      <button onClick={onQuit} className="block w-full py-3 px-6 rounded-lg font-display text-sm text-destructive border border-destructive/30 hover:bg-destructive/10 transition-colors">
        QUIT
      </button>
    </GlassPanel>
  );
}

function LevelCompleteOverlay({ data, onNext }: { data: GameData | null; onNext: () => void }) {
  return (
    <GlassPanel>
      <h2 className="text-xl font-display text-accent text-glow-green mb-2">LEVEL COMPLETE</h2>
      {data && <p className="text-sm text-primary font-display mb-6">SCORE: {data.score.toLocaleString()}</p>}
      <button onClick={onNext} className="block w-full py-3 px-6 rounded-lg font-display text-sm sphah-border text-primary hover:bg-primary/10 transition-colors">
        NEXT LEVEL →
      </button>
    </GlassPanel>
  );
}

function GameOverOverlay({ data, onRestart }: { data: GameData | null; onRestart: () => void }) {
  return (
    <GlassPanel>
      <h2 className="text-xl font-display text-destructive text-glow-red mb-2">GAME OVER</h2>
      {data && (
        <div className="mb-6">
          <p className="text-sm text-primary font-display">SCORE: {data.score.toLocaleString()}</p>
          <p className="text-xs text-muted-foreground font-body">HIGH SCORE: {data.highScore.toLocaleString()}</p>
        </div>
      )}
      <button onClick={onRestart} className="block w-full py-3 px-6 rounded-lg font-display text-sm sphah-border text-primary hover:bg-primary/10 transition-colors">
        MAIN MENU
      </button>
    </GlassPanel>
  );
}

function VictoryOverlay({ data, onRestart }: { data: GameData | null; onRestart: () => void }) {
  return (
    <GlassPanel>
      <h2 className="text-2xl font-display text-accent text-glow-green mb-2">VICTORY!</h2>
      <p className="text-sm text-secondary text-glow-magenta font-display mb-2">ALL LEVELS CLEARED</p>
      {data && <p className="text-sm text-primary font-display mb-6">FINAL SCORE: {data.score.toLocaleString()}</p>}
      <button onClick={onRestart} className="block w-full py-3 px-6 rounded-lg font-display text-sm sphah-border text-primary hover:bg-primary/10 transition-colors">
        MAIN MENU
      </button>
    </GlassPanel>
  );
}

function QuitConfirmOverlay({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <GlassPanel className="bg-black/40 backdrop-blur-md z-40">
      <h2 className="text-xl font-display text-destructive text-glow-red mb-2">QUIT GAME?</h2>
      <p className="text-sm text-muted-foreground font-body mb-6">Are you sure you want to quit to the main menu? Your current progress will be lost.</p>
      <div className="flex flex-col gap-3">
        <button 
          onClick={onConfirm} 
          className="block w-full py-3 px-6 rounded-lg font-display text-sm bg-destructive text-white hover:bg-destructive/80 transition-all active:scale-95 shadow-[0_0_15px_rgba(255,49,49,0.3)]"
        >
          YES, QUIT
        </button>
        <button 
          onClick={onCancel} 
          className="block w-full py-3 px-6 rounded-lg font-display text-sm sphah-border text-primary hover:bg-primary/10 transition-all active:scale-95"
        >
          NO, CONTINUE
        </button>
      </div>
    </GlassPanel>
  );
}
