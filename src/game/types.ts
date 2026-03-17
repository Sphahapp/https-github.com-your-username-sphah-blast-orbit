export type GameState = 'menu' | 'modeSelect' | 'playing' | 'paused' | 'levelComplete' | 'gameOver' | 'victory' | 'boss';
export type GameMode = 'classic' | 'endless' | 'bossRush';

export interface Vec2 {
  x: number;
  y: number;
}

export type BrickType = 'normal' | 'strong' | 'titanium' | 'explosive' | 'teleport' | 'moving';

export interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  type: BrickType;
  hp: number;
  maxHp: number;
  color: string;
  glowColor: string;
  active: boolean;
  moveDir?: number;
  moveSpeed?: number;
  moveRange?: number;
  originX?: number;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  speed: number;
  trail: Vec2[];
  active: boolean;
  boosted?: boolean;
  paddleHits?: number;
}

export interface Paddle {
  x: number;
  y: number;
  w: number;
  h: number;
  targetX: number;
  speed: number;
  hasLaser: boolean;
  hasMagnet: boolean;
  magnetBall: boolean;
}

export type PowerUpType = 'expand' | 'shrink' | 'multiball' | 'laser' | 'slow' | 'magnet' | 'life' | 'shield';

export interface PowerUp {
  x: number;
  y: number;
  vy: number;
  type: PowerUpType;
  w: number;
  h: number;
  active: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface Laser {
  x: number;
  y: number;
  vy: number;
  w: number;
  h: number;
  active: boolean;
}

export interface Boss {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  name: string;
  color: string;
  glowColor: string;
  moveDir: number;
  moveSpeed: number;
  shootTimer: number;
  shootInterval: number;
  projectiles: BossProjectile[];
  phase: number;
}

export interface BossProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  active: boolean;
}

export interface ActivePowerUp {
  type: PowerUpType;
  duration: number;
  maxDuration: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  life: number;
  maxLife: number;
  color: string;
}

export interface GameData {
  score: number;
  highScore: number;
  lives: number;
  level: number;
  combo: number;
  multiplier: number;
  activePowerUps: ActivePowerUp[];
  shieldActive: boolean;
}
