import {
  GameState, GameMode, Ball, Paddle, Brick, PowerUp, Particle,
  Laser, Boss, BossProjectile, ActivePowerUp, GameData, PowerUpType, FloatingText
} from './types';
import { getLevels, getUnlockedLevel, setUnlockedLevel } from './levels';
import { SFX, startMusic, stopMusic, pauseMusic, resumeMusic, startBossMusic, stopBossMusic } from './audio';
import { getSelectedSkin, getSkinById, unlockSkin, PaddleSkin } from './skins';
import { unlockAchievement } from './achievements';

const POWERUP_TYPES: PowerUpType[] = ['expand', 'shrink', 'multiball', 'laser', 'slow', 'magnet', 'life', 'shield'];
const POWERUP_COLORS: Record<PowerUpType, string> = {
  expand: '#00F2FF', shrink: '#FF3131', multiball: '#FF00E5',
  laser: '#FF3131', slow: '#39FF14', magnet: '#FFD700',
  life: '#39FF14', shield: '#00F2FF',
};
const POWERUP_LABELS: Record<PowerUpType, string> = {
  expand: 'EXP', shrink: 'SHR', multiball: 'MUL',
  laser: 'LAS', slow: 'SLO', magnet: 'MAG',
  life: '+1', shield: 'SHD',
};
const POWERUP_DURATION: Record<PowerUpType, number> = {
  expand: 600, shrink: 400, multiball: 0, laser: 600, slow: 500, magnet: 600, life: 0, shield: 800,
};

export class SphahBlastOrbitEngine {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  state: GameState = 'menu';
  mode: GameMode = 'classic';
  
  paddle: Paddle;
  balls: Ball[] = [];
  bricks: Brick[] = [];
  powerUps: PowerUp[] = [];
  particles: Particle[] = [];
  lasers: Laser[] = [];
  boss: Boss | null = null;
  floatingTexts: FloatingText[] = [];
  
  data: GameData;
  
  levels = getLevels();
  laserCooldown = 0;
  screenShake = 0;
  starField: { x: number; y: number; z: number }[] = [];
  animFrame: number = 0;
  lastTime = 0;
  running = false;
  currentSkin: PaddleSkin;
  levelStartLives = 5;
  powerUpsCollectedThisLevel = 0;
  firstBrickBroken = false;
  paddleBroken = false;
  paddleBreakTimer = 0;
  totalBricksHit = 0;
  
  // callbacks
  onStateChange?: (state: GameState) => void;
  onDataChange?: (data: GameData) => void;
  onAchievement?: (name: string, icon: string) => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.width = canvas.width;
    this.height = canvas.height;
    this.currentSkin = getSkinById(getSelectedSkin());
    
    this.paddle = this.createPaddle();
    this.data = {
      score: 0,
      highScore: parseInt(localStorage.getItem('sphahBlastOrbitHighScore') || localStorage.getItem('neonBlastOrbitHighScore') || localStorage.getItem('neonArkanoidHighScore') || '0'),
      lives: 5,
      level: 1,
      combo: 0,
      multiplier: 1,
      activePowerUps: [],
      shieldActive: false,
    };
    
    // Create starfield
    for (let i = 0; i < 100; i++) {
      this.starField.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        z: Math.random() * 3 + 0.5,
      });
    }
    
    this.setupInput();
    this.render(); // Initial render for menu
  }

  createPaddle(): Paddle {
    return {
      x: this.width / 2 - 50,
      y: this.height - 40,
      w: 100,
      h: 14,
      targetX: this.width / 2 - 50,
      speed: 12,
      hasLaser: false,
      hasMagnet: false,
      magnetBall: false,
    };
  }

  createBall(x?: number, y?: number): Ball {
    const level = this.levels[this.data.level - 1];
    const speedMult = level?.ballSpeedMult || 1;
    const baseSpeed = 5 * speedMult;
    const angle = -Math.PI / 4 - Math.random() * Math.PI / 2;
    return {
      x: x ?? this.paddle.x + this.paddle.w / 2,
      y: y ?? this.paddle.y - 10,
      vx: Math.cos(angle) * baseSpeed,
      vy: Math.sin(angle) * baseSpeed,
      radius: 6,
      speed: baseSpeed,
      trail: [],
      active: true,
      boosted: false,
      paddleHits: 0,
    };
  }

  setupInput() {
    const handleMove = (clientX: number) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.width / rect.width;
      const x = (clientX - rect.left) * scaleX;
      this.paddle.targetX = Math.max(0, Math.min(this.width - this.paddle.w, x - this.paddle.w / 2));
    };

    const handleTouch = (e: TouchEvent) => {
      e.preventDefault();
      handleMove(e.touches[0].clientX);
    };

    this.canvas.addEventListener('mousemove', (e) => handleMove(e.clientX));
    this.canvas.addEventListener('touchstart', handleTouch, { passive: false });
    this.canvas.addEventListener('touchmove', handleTouch, { passive: false });

    this.canvas.addEventListener('click', () => {
      if (this.state === 'menu' || this.state === 'modeSelect') {
        SFX.menuSelect();
      }
      if (this.paddle.magnetBall && this.state === 'playing') {
        this.paddle.magnetBall = false;
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'p' || e.key === 'P') {
        if (this.state === 'playing') this.pause();
        else if (this.state === 'paused') this.resume();
      }
      if (e.key === ' ' && this.paddle.hasLaser && this.state === 'playing') {
        this.fireLaser();
      }
      if (e.key === 'ArrowLeft') this.paddle.targetX = Math.max(0, this.paddle.x - 30);
      if (e.key === 'ArrowRight') this.paddle.targetX = Math.min(this.width - this.paddle.w, this.paddle.x + 30);
    });
  }

  startGame(mode: GameMode, startLevel?: number) {
    this.mode = mode;
    this.currentSkin = getSkinById(getSelectedSkin());
    this.firstBrickBroken = false;
    this.data = {
      score: 0,
      highScore: parseInt(localStorage.getItem('neonBlastOrbitHighScore') || localStorage.getItem('neonArkanoidHighScore') || '0'),
      lives: 5,
      level: startLevel ?? (mode === 'bossRush' ? 10 : 1),
      combo: 0,
      multiplier: 1,
      activePowerUps: [],
      shieldActive: false,
    };
    this.paddle = this.createPaddle();
    this.loadLevel();
    this.state = 'playing';
    startMusic();
    this.emitState();
  }

  loadLevel() {
    const lvlIndex = this.data.level - 1;
    if (lvlIndex >= this.levels.length) {
      this.state = 'victory';
      this.tryAchievement('perfectionist');
      this.tryUnlockSkin('rainbow');
      this.emitState();
      return;
    }
    
    this.levelStartLives = this.data.lives;
    this.powerUpsCollectedThisLevel = 0;
    const level = this.levels[lvlIndex];
    this.bricks = level.layout(this.width, this.height);
    this.balls = [this.createBall()];
    this.powerUps = [];
    this.lasers = [];
    this.boss = null;
    this.paddle = this.createPaddle();
    this.paddle.magnetBall = true;

    if (this.data.level >= 20) this.tryAchievement('survivor');
    if (this.data.level >= 10) this.tryUnlockSkin('green');

    if (level.isBoss) {
      this.boss = this.createBoss(level.bossName || 'BOSS');
      startBossMusic();
    }
    this.emitData();
  }

  tryAchievement(id: string) {
    const achs = { first_blood: '🧱', combo_master: '🔥', boss_slayer: '💀', unstoppable: '🛡️', sharpshooter: '🎯', power_hungry: '⚡', survivor: '🏅', perfectionist: '👑', high_roller: '💎', neon_legend: '🌟' } as Record<string, string>;
    if (unlockAchievement(id)) {
      this.onAchievement?.(id.replace(/_/g, ' ').toUpperCase(), achs[id] || '🏆');
    }
  }

  tryUnlockSkin(id: string) {
    unlockSkin(id);
  }

  createBoss(name: string): Boss {
    const level = this.data.level;
    const bossIndex = level / 10;
    const bossHealth = 15 * bossIndex;

    const bossW = Math.min(220, 120 + (bossIndex * 2));
    const bossH = Math.min(100, 60 + (bossIndex * 1));
    const shootInterval = Math.max(30, 90 - (bossIndex * 2));
    const moveSpeed = Math.min(6, 2 + (bossIndex * 0.1));

    const colors = ['#00F2FF', '#FF00E5', '#FF3131', '#39FF14', '#FFD700', '#FF5E00'];
    const color = colors[bossIndex % colors.length];

    return {
      x: this.width / 2 - bossW / 2,
      y: 40,
      w: bossW,
      h: bossH,
      hp: bossHealth,
      maxHp: bossHealth,
      name,
      color: color,
      glowColor: color,
      moveDir: 1,
      moveSpeed: moveSpeed,
      shootTimer: 0,
      shootInterval: shootInterval,
      projectiles: [],
      phase: 1,
    };
  }

  fireLaser() {
    if (this.laserCooldown > 0) return;
    this.lasers.push(
      { x: this.paddle.x + 5, y: this.paddle.y, vy: -8, w: 3, h: 15, active: true },
      { x: this.paddle.x + this.paddle.w - 8, y: this.paddle.y, vy: -8, w: 3, h: 15, active: true },
    );
    this.laserCooldown = 15;
    SFX.laserFire();
  }

  spawnParticles(x: number, y: number, color: string, count = 8) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 3 + 1;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 30 + Math.random() * 20,
        maxLife: 50,
        color,
        size: Math.random() * 3 + 1,
      });
    }
  }

  pause() { 
    this.state = 'paused'; 
    pauseMusic();
    this.emitState(); 
  }
  
  resume() { 
    this.state = 'playing'; 
    resumeMusic();
    this.emitState(); 
  }

  emitState() { this.onStateChange?.(this.state); }
  emitData() { this.onDataChange?.({ ...this.data }); }

  update(dt: number) {
    if (this.state !== 'playing') return;

    this.animFrame++;
    if (this.screenShake > 0) this.screenShake -= 0.5;
    if (this.laserCooldown > 0) this.laserCooldown--;

    // Update paddle
    const dx = this.paddle.targetX - this.paddle.x;
    this.paddle.x += dx * 0.25;

    // Update power-up timers
    this.data.activePowerUps = this.data.activePowerUps.filter(p => {
      p.duration--;
      if (p.duration <= 0) {
        this.deactivatePowerUp(p.type);
        return false;
      }
      return true;
    });

    // Update balls
    const slowActive = this.data.activePowerUps.some(p => p.type === 'slow');
    const speedMult = slowActive ? 0.5 : 1;

    for (const ball of this.balls) {
      if (!ball.active) continue;

      // Trail
      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 10) ball.trail.shift();

      if (this.paddle.magnetBall && this.balls.indexOf(ball) === 0) {
        ball.x = this.paddle.x + this.paddle.w / 2;
        ball.y = this.paddle.y - ball.radius - 2;
        continue;
      }

      ball.x += ball.vx * speedMult;
      ball.y += ball.vy * speedMult;

      // Wall collisions
      if (ball.x - ball.radius <= 0) { ball.x = ball.radius; ball.vx = Math.abs(ball.vx); }
      if (ball.x + ball.radius >= this.width) { ball.x = this.width - ball.radius; ball.vx = -Math.abs(ball.vx); }
      if (ball.y - ball.radius <= 0) { 
        ball.y = ball.radius; 
        ball.vy = Math.abs(ball.vy); 
        
        // Trigger speed boost if not already boosted
        if (!ball.boosted) {
          ball.boosted = true;
          ball.paddleHits = 0;
          ball.vx *= 1.5;
          ball.vy *= 1.5;
          
          // Cap max speed
          const currentSpeed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
          const maxSpeed = 15;
          if (currentSpeed > maxSpeed) {
            ball.vx = (ball.vx / currentSpeed) * maxSpeed;
            ball.vy = (ball.vy / currentSpeed) * maxSpeed;
          }
          this.spawnParticles(ball.x, ball.y, '#00F2FF', 10);
          this.floatingTexts.push({
            x: ball.x, y: ball.y + 20, text: 'FAST!', life: 40, maxLife: 40, color: '#00F2FF'
          });
        }
        
        SFX.brickHit();
      }

      // Bottom
      if (ball.y + ball.radius >= this.height) {
        if (this.data.shieldActive) {
          ball.vy = -Math.abs(ball.vy);
          this.data.shieldActive = false;
          this.data.activePowerUps = this.data.activePowerUps.filter(p => p.type !== 'shield');
        } else {
          ball.active = false;
        }
      }

      // Paddle collision
      if (
        ball.vy > 0 &&
        ball.y + ball.radius >= this.paddle.y &&
        ball.y + ball.radius <= this.paddle.y + this.paddle.h + 5 &&
        ball.x >= this.paddle.x - ball.radius &&
        ball.x <= this.paddle.x + this.paddle.w + ball.radius
      ) {
        // Handle boosted speed reset after 10 hits
        if (ball.boosted) {
          ball.paddleHits = (ball.paddleHits || 0) + 1;
          if (ball.paddleHits >= 10) {
            ball.boosted = false;
            ball.paddleHits = 0;
            // Restore normal speed
            const currentSpeed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
            const normalSpeed = 5 * (this.levels[this.data.level - 1]?.ballSpeedMult || 1);
            ball.vx = (ball.vx / currentSpeed) * normalSpeed;
            ball.vy = (ball.vy / currentSpeed) * normalSpeed;
            
            this.floatingTexts.push({
              x: this.paddle.x + this.paddle.w / 2,
              y: this.paddle.y - 40,
              text: 'SPEED RESET',
              life: 60,
              maxLife: 60,
              color: '#39FF14'
            });
          } else {
            // Show remaining hits
            this.floatingTexts.push({
              x: this.paddle.x + this.paddle.w / 2,
              y: this.paddle.y - 20,
              text: `${10 - ball.paddleHits} HITS LEFT`,
              life: 30,
              maxLife: 30,
              color: '#FFD700'
            });
          }
        }

        const hitPos = (ball.x - this.paddle.x) / this.paddle.w; // 0-1
        const angle = -Math.PI / 6 - hitPos * (Math.PI * 2 / 3); // -30 to -150 degrees
        
        // Use current speed (boosted or reset)
        const currentSpeed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
        ball.vx = Math.cos(angle) * currentSpeed;
        ball.vy = Math.sin(angle) * currentSpeed;
        
        ball.y = this.paddle.y - ball.radius - 1;
        this.data.combo = 0;
        this.data.multiplier = 1;
        SFX.paddleHit();
        this.emitData();
      }

      // Brick collisions
      for (const brick of this.bricks) {
        if (!brick.active) continue;
        if (this.ballBrickCollision(ball, brick)) {
          this.handleBrickHit(brick, ball);
        }
      }

      // Boss collision
      if (this.boss && ball.vy < 0) {
        const b = this.boss;
        if (
          ball.x + ball.radius >= b.x && ball.x - ball.radius <= b.x + b.w &&
          ball.y - ball.radius <= b.y + b.h && ball.y + ball.radius >= b.y
        ) {
          ball.vy = Math.abs(ball.vy);
          b.hp -= b.maxHp / 2;
          this.data.score += 500 * this.data.multiplier;
          this.spawnParticles(ball.x, ball.y, b.color, 12);
          this.screenShake = 5;
          SFX.bossDamage();
          if (b.hp <= 0) {
            this.spawnParticles(b.x + b.w / 2, b.y + b.h / 2, b.color, 40);
            this.boss = null;
            stopBossMusic();
            SFX.explosion();
            this.screenShake = 15;
            this.tryAchievement('boss_slayer');
            this.tryUnlockSkin('gold');
          }
          this.emitData();
        }
      }
    }

    // Remove dead balls
    this.balls = this.balls.filter(b => b.active);
    if (this.balls.length === 0 && !this.paddleBroken) {
      this.paddleBroken = true;
      this.paddleBreakTimer = 100; // Total duration of break + restructure
      
      // Spawn break particles
      const skin = this.currentSkin;
      for (let i = 0; i < 30; i++) {
        const x = this.paddle.x + Math.random() * this.paddle.w;
        const y = this.paddle.y + Math.random() * this.paddle.h;
        this.particles.push({
          x, y,
          vx: (Math.random() - 0.5) * 8,
          vy: (Math.random() - 0.5) * 8 - 2,
          life: 40 + Math.random() * 20,
          maxLife: 60,
          color: skin.colors.mid,
          size: Math.random() * 4 + 2,
        });
      }
      SFX.explosion();
      this.screenShake = 10;
    }

    if (this.paddleBroken) {
      this.paddleBreakTimer--;
      
      // During "restructure" phase (last 40 frames)
      if (this.paddleBreakTimer < 40) {
        // Spawn restructure particles flying TOWARDS the paddle
        if (this.paddleBreakTimer % 2 === 0) {
          const angle = Math.random() * Math.PI * 2;
          const dist = 50 + Math.random() * 50;
          const tx = this.paddle.x + Math.random() * this.paddle.w;
          const ty = this.paddle.y + Math.random() * this.paddle.h;
          this.particles.push({
            x: tx + Math.cos(angle) * dist,
            y: ty + Math.sin(angle) * dist,
            vx: -Math.cos(angle) * (dist / 10),
            vy: -Math.sin(angle) * (dist / 10),
            life: 10,
            maxLife: 10,
            color: this.currentSkin.glowColor,
            size: 2,
          });
        }
      }

      if (this.paddleBreakTimer <= 0) {
        this.paddleBroken = false;
        this.data.lives--;
        SFX.loseLife();
        this.emitData();
        if (this.data.lives <= 0) {
          this.state = 'gameOver';
          stopMusic();
          this.saveHighScore();
          this.emitState();
          return;
        }
        this.balls = [this.createBall()];
        this.paddle.magnetBall = true;
      }
    }

    // Update powerups
    for (const pu of this.powerUps) {
      if (!pu.active) continue;
      pu.y += pu.vy;
      if (pu.y > this.height) { pu.active = false; continue; }
      // Catch
      if (
        pu.x + pu.w >= this.paddle.x && pu.x <= this.paddle.x + this.paddle.w &&
        pu.y + pu.h >= this.paddle.y && pu.y <= this.paddle.y + this.paddle.h
      ) {
        this.activatePowerUp(pu);
        pu.active = false;
        SFX.collect();
      }
    }
    this.powerUps = this.powerUps.filter(p => p.active);

    // Update lasers
    for (const laser of this.lasers) {
      if (!laser.active) continue;
      laser.y += laser.vy;
      if (laser.y < 0) { laser.active = false; continue; }
      for (const brick of this.bricks) {
        if (!brick.active) continue;
        if (
          laser.x + laser.w >= brick.x && laser.x <= brick.x + brick.w &&
          laser.y <= brick.y + brick.h && laser.y + laser.h >= brick.y
        ) {
          this.handleBrickHit(brick);
          laser.active = false;
          break;
        }
      }
      if (this.boss && laser.active) {
        const b = this.boss;
        if (laser.x + laser.w >= b.x && laser.x <= b.x + b.w && laser.y <= b.y + b.h) {
          b.hp--;
          laser.active = false;
          SFX.bossDamage();
          this.spawnParticles(laser.x, laser.y, b.color, 6);
          if (b.hp <= 0) {
            this.spawnParticles(b.x + b.w / 2, b.y + b.h / 2, b.color, 40);
            this.boss = null;
            SFX.explosion();
          }
        }
      }
    }
    this.lasers = this.lasers.filter(l => l.active);

    // Update boss
    if (this.boss) {
      const b = this.boss;
      b.x += b.moveSpeed * b.moveDir;
      if (b.x <= 10 || b.x + b.w >= this.width - 10) b.moveDir *= -1;
      b.shootTimer++;
      if (b.shootTimer >= b.shootInterval) {
        b.shootTimer = 0;
        b.projectiles.push({
          x: b.x + b.w / 2, y: b.y + b.h,
          vx: (Math.random() - 0.5) * 3, vy: 3 + Math.random() * 2,
          radius: 5, active: true,
        });
      }
      // Update projectiles
      for (const proj of b.projectiles) {
        if (!proj.active) continue;
        proj.x += proj.vx;
        proj.y += proj.vy;
        if (proj.y > this.height) { proj.active = false; continue; }
        // Hit paddle?
        if (
          proj.x + proj.radius >= this.paddle.x && proj.x - proj.radius <= this.paddle.x + this.paddle.w &&
          proj.y + proj.radius >= this.paddle.y && proj.y - proj.radius <= this.paddle.y + this.paddle.h
        ) {
          proj.active = false;
          this.data.lives--;
          SFX.loseLife();
          this.screenShake = 8;
          SFX.explosion();
          this.emitData();
          if (this.data.lives <= 0) {
            this.state = 'gameOver';
            stopMusic();
            this.saveHighScore();
            this.emitState();
            return;
          }
        }
      }
      b.projectiles = b.projectiles.filter(p => p.active);
    }

    // Update moving bricks
    for (const brick of this.bricks) {
      if (!brick.active || brick.type !== 'moving') continue;
      brick.x += (brick.moveSpeed || 1) * (brick.moveDir || 1);
      if (Math.abs(brick.x - (brick.originX || 0)) > (brick.moveRange || 100)) {
        brick.moveDir = -(brick.moveDir || 1);
      }
    }

    // Update particles
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.05;
      p.life--;
    }
    this.particles = this.particles.filter(p => p.life > 0);

    // Starfield
    for (const s of this.starField) {
      s.y += s.z * 0.3;
      if (s.y > this.height) { s.y = 0; s.x = Math.random() * this.width; }
    }

    // Update floating texts
    for (const ft of this.floatingTexts) {
      ft.y -= 0.5;
      ft.life--;
    }
    this.floatingTexts = this.floatingTexts.filter(ft => ft.life > 0);

    // Check level complete
    const destroyableBricks = this.bricks.filter(b => b.active && b.type !== 'titanium');
    if (destroyableBricks.length === 0 && !this.boss) {
      if (this.data.lives >= this.levelStartLives) this.tryAchievement('unstoppable');
      if (this.data.score >= 5000) this.tryUnlockSkin('magenta');
      if (this.mode === 'endless') {
        this.data.level++;
        this.loadLevel();
      } else {
        if (this.mode === 'classic') {
          setUnlockedLevel(this.data.level + 1);
        }
        this.state = 'levelComplete';
        SFX.levelComplete();
        this.emitState();
      }
    }
  }

  ballBrickCollision(ball: Ball, brick: Brick): boolean {
    const cx = Math.max(brick.x, Math.min(ball.x, brick.x + brick.w));
    const cy = Math.max(brick.y, Math.min(ball.y, brick.y + brick.h));
    const distSq = (ball.x - cx) ** 2 + (ball.y - cy) ** 2;
    if (distSq > ball.radius ** 2) return false;

    // Determine reflection direction
    const overlapLeft = ball.x - brick.x;
    const overlapRight = (brick.x + brick.w) - ball.x;
    const overlapTop = ball.y - brick.y;
    const overlapBottom = (brick.y + brick.h) - ball.y;
    const minOverlapX = Math.min(overlapLeft, overlapRight);
    const minOverlapY = Math.min(overlapTop, overlapBottom);

    if (minOverlapX < minOverlapY) {
      ball.vx = overlapLeft < overlapRight ? -Math.abs(ball.vx) : Math.abs(ball.vx);
    } else {
      ball.vy = overlapTop < overlapBottom ? -Math.abs(ball.vy) : Math.abs(ball.vy);
    }
    return true;
  }

  handleBrickHit(brick: Brick, ball?: Ball) {
    if (brick.type === 'titanium') {
      SFX.brickHit();
      return;
    }

    // Add 10 points per hit (occasionally)
    if (Math.random() < 0.2) {
      this.data.score += 10;
      const colors = ['#00F2FF', '#FF00E5', '#FFD700', '#FFFFFF', '#00FF00'];
      const randomColor = colors[Math.floor(Math.random() * colors.length)];
      this.floatingTexts.push({
        x: brick.x + brick.w / 2,
        y: brick.y + brick.h / 2,
        text: '10',
        life: 30,
        maxLife: 30,
        color: randomColor
      });
    }

    brick.hp--;
    if (brick.hp <= 0) {
      brick.active = false;
      this.totalBricksHit++;
      
      // Award extra life every 500 bricks
      if (this.totalBricksHit % 500 === 0) {
        this.data.lives++;
        SFX.extraLife();
        this.floatingTexts.push({
          x: this.width / 2,
          y: this.height / 2,
          text: '1UP',
          life: 60,
          maxLife: 60,
          color: '#39FF14'
        });
      }

      this.data.combo++;
      
      // Combo bonus: Directly add points to score instead of dropping items
      if (this.data.combo > 1) {
        const bonusPoints = (this.data.combo - 1) * 10;
        this.data.score += bonusPoints;
        this.floatingTexts.push({
          x: brick.x + brick.w / 2,
          y: brick.y + brick.h / 2 - 15,
          text: `+${bonusPoints} COMBO`,
          life: 40,
          maxLife: 40,
          color: '#FFD700'
        });
      }

      this.data.multiplier = Math.min(10, 1 + Math.floor(this.data.combo / 3));

      if (!this.firstBrickBroken) {
        this.firstBrickBroken = true;
        this.tryAchievement('first_blood');
      }
      if (this.data.multiplier >= 5) { this.tryAchievement('combo_master'); this.tryUnlockSkin('red'); }
      if (this.data.multiplier >= 10) this.tryAchievement('sharpshooter');

      const scores: Record<string, number> = { normal: 100, strong: 200, explosive: 300, moving: 200, teleport: 150 };
      this.data.score += (scores[brick.type] || 100) * this.data.multiplier;

      if (this.data.score >= 50000) this.tryAchievement('high_roller');
      if (this.data.score >= 100000) this.tryAchievement('neon_legend');

      this.spawnParticles(brick.x + brick.w / 2, brick.y + brick.h / 2, brick.color, 10);

      // Explosive chain
      if (brick.type === 'explosive') {
        this.screenShake = 10;
        SFX.explosion();
        for (const other of this.bricks) {
          if (!other.active || other === brick) continue;
          const dist = Math.hypot(
            (other.x + other.w / 2) - (brick.x + brick.w / 2),
            (other.y + other.h / 2) - (brick.y + brick.h / 2)
          );
          if (dist < 80) this.handleBrickHit(other);
        }
      }

      // Teleport ball
      if (brick.type === 'teleport' && ball) {
        ball.x = Math.random() * (this.width - 100) + 50;
        ball.y = Math.random() * (this.height / 2 - 100) + 100;
        this.spawnParticles(ball.x, ball.y, '#FF00E5', 15);
      }

      // Maybe drop powerup
      if (Math.random() < 0.1) {
        const type = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
        this.powerUps.push({
          x: brick.x + brick.w / 2 - 10,
          y: brick.y,
          vy: 2,
          type,
          w: 20,
          h: 20,
          active: true,
        });
      }

      SFX.brickBreak();
    } else {
      SFX.brickHit();
    }
    this.emitData();
  }

  activatePowerUp(pu: PowerUp) {
    const type = pu.type;
    switch (type) {
      case 'expand':
        this.paddle.w = Math.min(200, this.paddle.w + 30);
        break;
      case 'shrink':
        this.paddle.w = Math.max(50, this.paddle.w - 20);
        break;
      case 'multiball':
        const baseBall = this.balls[0];
        if (baseBall) {
          this.balls.push(
            this.createBall(baseBall.x + 10, baseBall.y),
            this.createBall(baseBall.x - 10, baseBall.y),
          );
          for (const b of this.balls) b.active = true;
        }
        return;
      case 'laser':
        this.paddle.hasLaser = true;
        break;
      case 'life':
        this.data.lives++;
        SFX.extraLife();
        this.floatingTexts.push({
          x: this.paddle.x + this.paddle.w / 2,
          y: this.paddle.y - 20,
          text: '1UP',
          life: 60,
          maxLife: 60,
          color: '#39FF14'
        });
        this.emitData();
        this.powerUpsCollectedThisLevel++;
        if (this.powerUpsCollectedThisLevel >= 5) this.tryAchievement('power_hungry');
        return;
      case 'shield':
        this.data.shieldActive = true;
        break;
      case 'magnet':
        this.paddle.hasMagnet = true;
        break;
      case 'slow':
        // Reset boosted state and speed for all balls
        for (const b of this.balls) {
          if (b.boosted) {
            b.boosted = false;
            b.paddleHits = 0;
            const currentSpeed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
            const normalSpeed = 5 * (this.levels[this.data.level - 1]?.ballSpeedMult || 1);
            b.vx = (b.vx / currentSpeed) * normalSpeed;
            b.vy = (b.vy / currentSpeed) * normalSpeed;
          }
        }
        break;
    }

    this.powerUpsCollectedThisLevel++;
    if (this.powerUpsCollectedThisLevel >= 5) this.tryAchievement('power_hungry');

    const dur = POWERUP_DURATION[type];
    if (dur > 0) {
      // Remove existing of same type
      this.data.activePowerUps = this.data.activePowerUps.filter(p => p.type !== type);
      this.data.activePowerUps.push({ type, duration: dur, maxDuration: dur });
    }
    this.emitData();
  }

  deactivatePowerUp(type: PowerUpType) {
    switch (type) {
      case 'expand': this.paddle.w = 100; break;
      case 'shrink': this.paddle.w = 100; break;
      case 'laser': this.paddle.hasLaser = false; break;
      case 'magnet': this.paddle.hasMagnet = false; break;
      case 'shield': this.data.shieldActive = false; break;
      case 'slow': break; // Handled in update via presence in activePowerUps
    }
  }

  nextLevel() {
    if (this.mode === 'bossRush') {
      this.data.level += 10;
    } else {
      this.data.level++;
      if (this.mode === 'classic') {
        setUnlockedLevel(this.data.level);
      }
    }
    if (this.data.level > this.levels.length) {
      this.state = 'victory';
      stopMusic();
      this.saveHighScore();
      this.emitState();
      return;
    }
    this.loadLevel();
    this.state = 'playing';
    this.emitState();
  }

  saveHighScore() {
    if (this.data.score > this.data.highScore) {
      this.data.highScore = this.data.score;
      localStorage.setItem('sphahBlastOrbitHighScore', String(this.data.score));
    }
  }

  // ==================== RENDERING ====================

  render() {
    const ctx = this.ctx;
    ctx.save();

    // Screen shake
    if (this.screenShake > 0) {
      ctx.translate(
        (Math.random() - 0.5) * this.screenShake * 2,
        (Math.random() - 0.5) * this.screenShake * 2,
      );
    }

    // Background
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, this.width, this.height);

    // Starfield
    for (const s of this.starField) {
      const alpha = 0.3 + s.z * 0.15;
      ctx.fillStyle = `rgba(0, 242, 255, ${alpha})`;
      ctx.fillRect(s.x, s.y, s.z, s.z);
    }

    // Grid lines (subtle)
    ctx.strokeStyle = 'rgba(0, 242, 255, 0.03)';
    ctx.lineWidth = 1;
    for (let x = 0; x < this.width; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.height); ctx.stroke();
    }
    for (let y = 0; y < this.height; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.width, y); ctx.stroke();
    }

    // Play area border
    ctx.strokeStyle = `rgba(0, 242, 255, ${0.3 + Math.sin(this.animFrame * 0.03) * 0.1})`;
    ctx.lineWidth = 2;
    ctx.shadowColor = '#00F2FF';
    ctx.shadowBlur = 10;
    ctx.strokeRect(1, 1, this.width - 2, this.height - 2);
    ctx.shadowBlur = 0;

    if (this.state === 'playing' || this.state === 'paused' || this.state === 'gameOver' || this.state === 'victory' || this.state === 'levelComplete') {
      this.renderGame(ctx);
    }

    ctx.restore();
  }

  renderGame(ctx: CanvasRenderingContext2D) {
    // Shield
    if (this.data.shieldActive) {
      ctx.strokeStyle = '#00F2FF';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#00F2FF';
      ctx.shadowBlur = 15;
      ctx.beginPath();
      ctx.moveTo(0, this.height - 5);
      ctx.lineTo(this.width, this.height - 5);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // Bricks
    for (const brick of this.bricks) {
      if (!brick.active) continue;
      this.renderBrick(ctx, brick);
    }

    // Paddle
    this.renderPaddle(ctx);

    // Balls
    for (const ball of this.balls) {
      if (!ball.active) continue;
      this.renderBall(ctx, ball);
    }

    // Powerups
    for (const pu of this.powerUps) {
      if (!pu.active) continue;
      this.renderPowerUp(ctx, pu);
    }

    // Lasers
    for (const laser of this.lasers) {
      if (!laser.active) continue;
      ctx.fillStyle = '#FF3131';
      ctx.shadowColor = '#FF3131';
      ctx.shadowBlur = 8;
      ctx.fillRect(laser.x, laser.y, laser.w, laser.h);
      ctx.shadowBlur = 0;
    }

    // Boss
    if (this.boss) this.renderBoss(ctx);

    // Particles
    for (const p of this.particles) {
      const alpha = p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Floating Texts
    for (const ft of this.floatingTexts) {
      const alpha = ft.life / ft.maxLife;
      ctx.fillStyle = ft.color;
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 12px Orbitron';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }

  renderBrick(ctx: CanvasRenderingContext2D, brick: Brick) {
    const hpRatio = brick.hp / brick.maxHp;
    ctx.fillStyle = brick.color;
    ctx.globalAlpha = 0.3 + hpRatio * 0.7;
    ctx.shadowColor = brick.glowColor;
    ctx.shadowBlur = 8;
    
    // Rounded rect
    const r = 3;
    ctx.beginPath();
    ctx.roundRect(brick.x, brick.y, brick.w, brick.h, r);
    ctx.fill();
    
    // Inner glow
    ctx.strokeStyle = brick.color;
    ctx.lineWidth = 1;
    ctx.stroke();
    
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;

    // HP indicator for strong bricks
    if (brick.maxHp > 1 && brick.type !== 'titanium') {
      ctx.fillStyle = '#050505';
      ctx.font = '10px Orbitron';
      ctx.textAlign = 'center';
      ctx.fillText(String(brick.hp), brick.x + brick.w / 2, brick.y + brick.h / 2 + 4);
    }

    // Type indicator
    if (brick.type === 'explosive') {
      ctx.fillStyle = '#FFD700';
      ctx.font = '10px Orbitron';
      ctx.textAlign = 'center';
      ctx.fillText('💥', brick.x + brick.w / 2, brick.y + brick.h / 2 + 4);
    } else if (brick.type === 'teleport') {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '10px Orbitron';
      ctx.textAlign = 'center';
      ctx.fillText('⚡', brick.x + brick.w / 2, brick.y + brick.h / 2 + 4);
    }
  }

  renderPaddle(ctx: CanvasRenderingContext2D) {
    if (this.paddleBroken && this.paddleBreakTimer > 40) return; // Completely gone during break

    const p = this.paddle;
    const skin = this.currentSkin;
    
    // Fade in during restructure
    let globalAlpha = 1;
    if (this.paddleBroken && this.paddleBreakTimer <= 40) {
      globalAlpha = (40 - this.paddleBreakTimer) / 40;
    }
    ctx.globalAlpha = globalAlpha;
    
    // Rainbow skin animates colors
    let startColor = skin.colors.start;
    let midColor = skin.colors.mid;
    let endColor = skin.colors.end;
    let glowColor = skin.glowColor;
    
    if (skin.id === 'rainbow') {
      const hue = (this.animFrame * 3) % 360;
      glowColor = `hsl(${hue}, 100%, 60%)`;
      startColor = `hsl(${hue}, 100%, 40%)`;
      midColor = `hsl(${(hue + 120) % 360}, 100%, 60%)`;
      endColor = `hsl(${(hue + 240) % 360}, 100%, 40%)`;
    }
    
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 15;
    
    const grad = ctx.createLinearGradient(p.x, p.y, p.x + p.w, p.y);
    grad.addColorStop(0, startColor);
    grad.addColorStop(0.5, midColor);
    grad.addColorStop(1, endColor);
    ctx.fillStyle = grad;
    
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.w, p.h, 4);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;

    // Laser indicators
    if (p.hasLaser) {
      const lc = skin.laserColor || '#FF3131';
      ctx.fillStyle = lc;
      ctx.shadowColor = lc;
      ctx.shadowBlur = 5;
      ctx.fillRect(p.x + 3, p.y + 2, 4, 4);
      ctx.fillRect(p.x + p.w - 7, p.y + 2, 4, 4);
      ctx.shadowBlur = 0;
    }
  }

  renderBall(ctx: CanvasRenderingContext2D, ball: Ball) {
    // Trail
    for (let i = 0; i < ball.trail.length; i++) {
      const alpha = (i / ball.trail.length) * 0.4;
      const size = ball.radius * (i / ball.trail.length);
      ctx.fillStyle = `rgba(0, 242, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(ball.trail[i].x, ball.trail[i].y, size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ball
    ctx.shadowColor = '#00F2FF';
    ctx.shadowBlur = 15;
    ctx.fillStyle = '#00F2FF';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fill();
    
    // Inner bright core
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  renderPowerUp(ctx: CanvasRenderingContext2D, pu: PowerUp) {
    const color = POWERUP_COLORS[pu.type];
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#050505';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    
    ctx.beginPath();
    ctx.roundRect(pu.x, pu.y, pu.w, pu.h, 6);
    ctx.fill();
    ctx.stroke();
    
    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    
    const cx = pu.x + pu.w / 2;
    const cy = pu.y + pu.h / 2;
    
    // Draw Icons instead of text where possible
    switch (pu.type) {
      case 'expand':
        ctx.fillRect(cx - 8, cy - 1, 16, 2);
        ctx.beginPath();
        ctx.moveTo(cx - 8, cy - 4); ctx.lineTo(cx - 12, cy); ctx.lineTo(cx - 8, cy + 4); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx + 8, cy - 4); ctx.lineTo(cx + 12, cy); ctx.lineTo(cx + 8, cy + 4); ctx.fill();
        break;
      case 'shrink':
        ctx.fillRect(cx - 4, cy - 1, 8, 2);
        ctx.beginPath();
        ctx.moveTo(cx - 4, cy - 4); ctx.lineTo(cx, cy); ctx.lineTo(cx - 4, cy + 4); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx + 4, cy - 4); ctx.lineTo(cx, cy); ctx.lineTo(cx + 4, cy + 4); ctx.fill();
        break;
      case 'multiball':
        ctx.beginPath(); ctx.arc(cx - 4, cy + 2, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + 4, cy + 2, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx, cy - 3, 3, 0, Math.PI * 2); ctx.fill();
        break;
      case 'laser':
        ctx.fillRect(cx - 1, cy - 7, 2, 14);
        ctx.fillRect(cx - 4, cy - 1, 8, 2);
        break;
      case 'slow':
        ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.stroke();
        ctx.fillRect(cx - 1, cy - 4, 2, 4);
        ctx.fillRect(cx - 1, cy - 1, 4, 2);
        break;
      case 'magnet':
        ctx.beginPath();
        ctx.arc(cx, cy - 2, 5, Math.PI, 0);
        ctx.lineWidth = 3; ctx.stroke(); ctx.lineWidth = 2;
        ctx.fillRect(cx - 5, cy - 2, 3, 5);
        ctx.fillRect(cx + 2, cy - 2, 3, 5);
        break;
      case 'shield':
        ctx.beginPath();
        ctx.moveTo(cx - 6, cy - 4);
        ctx.quadraticCurveTo(cx, cy - 6, cx + 6, cy - 4);
        ctx.lineTo(cx + 6, cy + 2);
        ctx.quadraticCurveTo(cx, cy + 8, cx - 6, cy + 2);
        ctx.closePath();
        ctx.fill();
        break;
      case 'life':
        ctx.font = 'bold 12px Orbitron';
        ctx.textAlign = 'center';
        ctx.fillText('♥', cx, cy + 4);
        break;
    }
  }

  renderBoss(ctx: CanvasRenderingContext2D) {
    if (!this.boss) return;
    const b = this.boss;

    // Body
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 20;
    const grad = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
    grad.addColorStop(0, b.color);
    grad.addColorStop(0.5, '#050505');
    grad.addColorStop(1, b.color);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // HP bar
    const hpW = b.w * 0.8;
    const hpX = b.x + (b.w - hpW) / 2;
    const hpY = b.y - 12;
    ctx.fillStyle = '#333';
    ctx.fillRect(hpX, hpY, hpW, 6);
    ctx.fillStyle = b.hp > b.maxHp * 0.3 ? b.color : '#FF3131';
    ctx.fillRect(hpX, hpY, hpW * (b.hp / b.maxHp), 6);

    // Name
    ctx.fillStyle = b.color;
    ctx.font = '10px Orbitron';
    ctx.textAlign = 'center';
    ctx.fillText(b.name, b.x + b.w / 2, hpY - 4);

    // Projectiles
    for (const proj of b.projectiles) {
      if (!proj.active) continue;
      ctx.fillStyle = '#FF3131';
      ctx.shadowColor = '#FF3131';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  // Game loop
  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    const loop = (time: number) => {
      if (!this.running) return;
      const dt = Math.min((time - this.lastTime) / 16.67, 3); // Cap at 3x speed
      this.lastTime = time;
      this.update(dt);
      this.render();
      this.animFrame = requestAnimationFrame(loop);
    };
    this.animFrame = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this.animFrame) cancelAnimationFrame(this.animFrame);
    stopMusic();
  }

  resize(w: number, h: number) {
    this.width = w;
    this.height = h;
    this.canvas.width = w;
    this.canvas.height = h;
  }
}
