import { Brick, BrickType } from './types';

interface LevelDef {
  name: string;
  ballSpeedMult: number;
  layout: (canvasW: number, canvasH: number) => Brick[];
  isBoss?: boolean;
  bossName?: string;
}

const BRICK_W = 60;
const BRICK_H = 20;
const GAP = 2;

function makeBrick(
  col: number, row: number, type: BrickType,
  offsetX: number = 0, startY: number = 60
): Brick {
  const colors: Record<BrickType, [string, string]> = {
    normal: ['#00F2FF', '#00F2FF'],
    strong: ['#39FF14', '#39FF14'],
    titanium: ['#888888', '#AAAAAA'],
    explosive: ['#FF3131', '#FF3131'],
    teleport: ['#FF00E5', '#FF00E5'],
    moving: ['#FFD700', '#FFD700'],
  };
  const hp: Record<BrickType, number> = {
    normal: 1, strong: 2, titanium: 999, explosive: 1, teleport: 1, moving: 2,
  };
  const [color, glow] = colors[type];
  const x = offsetX + col * (BRICK_W + GAP);
  const y = startY + row * (BRICK_H + GAP);
  return {
    x, y, w: BRICK_W, h: BRICK_H,
    type, hp: hp[type], maxHp: hp[type],
    color, glowColor: glow, active: true,
    ...(type === 'moving' ? { moveDir: 1, moveSpeed: 1, moveRange: 100, originX: x } : {}),
  };
}

function gridLevel(rows: number, cols: number, types: BrickType[][], cw: number): Brick[] {
  const totalW = cols * (BRICK_W + GAP) - GAP;
  const ox = (cw - totalW) / 2;
  const bricks: Brick[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const type = types[r]?.[c] || 'normal';
      if (type === 'titanium' && Math.random() > 0.5) continue; // sparse titanium
      bricks.push(makeBrick(c, r, type, ox));
    }
  }
  return bricks;
}

function generateTypeGrid(rows: number, cols: number, fill: BrickType = 'normal'): BrickType[][] {
  return Array.from({ length: rows }, () => Array(cols).fill(fill));
}

export function getUnlockedLevel(): number {
  try {
    const stored = localStorage.getItem('sphahBlastOrbitUnlockedLevel') || localStorage.getItem('neonBlastOrbitUnlockedLevel') || '1';
    return parseInt(stored);
  } catch { return 1; }
}

export function setUnlockedLevel(lvl: number) {
  const current = getUnlockedLevel();
  if (lvl > current) {
    localStorage.setItem('sphahBlastOrbitUnlockedLevel', String(lvl));
  }
}

export function getLevels(): LevelDef[] {
  const levels: LevelDef[] = [];

  const ZULU_BOSS_NAMES = [
    "Umqulusi", "Ingwe", "Indlovu", "Ukhozi", "Nyoka", "Bhubezi", "Shaka", "Cetshwayo", "Dingane", "Senzangakhona",
    "Mthunzi", "Sibusiso", "Lindiwe", "Thando", "Mandla", "Nomalanga", "Zanele", "Dumile", "Bheki", "Jabulani",
    "Khotso", "Lerato", "Musa", "Neo", "Oupa", "Pule", "Qubudula", "Rethabile", "Sizwe", "Thabo",
    "Unathi", "Vusi", "Wandile", "Xolani", "Yanda", "Zikhethele", "Amahle", "Bandile", "Cebile", "Dumisani",
    "Enzokuhle", "Fisani", "Gugulethu", "Hlengiwe", "Inyoni", "Jabulile", "Khanyisile", "Lungile", "Mbali", "Nandi"
  ];

  function getZuluBossName(level: number): string {
    const index = (level / 10) - 1;
    return ZULU_BOSS_NAMES[index % ZULU_BOSS_NAMES.length];
  }

  for (let i = 1; i <= 500; i++) {
    const isBoss = i % 10 === 0;
    const ballSpeedMult = Math.min(3.5, 1 + (i * 0.01)); // Max speed mult 3.5 at level 250+

    if (isBoss) {
      const bossName = getZuluBossName(i);
      levels.push({
        name: bossName.toUpperCase(),
        ballSpeedMult: ballSpeedMult,
        isBoss: true,
        bossName: bossName,
        layout: (cw) => {
          const rows = Math.min(6, 3 + Math.floor(i / 100));
          const cols = Math.min(12, 6 + Math.floor(i / 50));
          const types = generateTypeGrid(rows, cols);
          // Add difficulty to boss arena
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              if (Math.random() < 0.3) types[r][c] = 'strong';
              if (i > 100 && Math.random() < 0.1) types[r][c] = 'titanium';
            }
          }
          return gridLevel(rows, cols, types, cw);
        },
      });
      continue;
    }

    // Milestone layouts
    let layoutFunc: (cw: number) => Brick[];

    if (i === 1) {
      layoutFunc = (cw) => gridLevel(4, 8, generateTypeGrid(4, 8), cw);
    } else if (i === 5 || (i > 30 && i % 30 === 5)) {
      layoutFunc = (cw) => {
        const bricks: Brick[] = [];
        const baseRows = Math.min(10, 6 + Math.floor(i / 50));
        const baseCols = Math.min(14, 10 + Math.floor(i / 100));
        const totalW = baseCols * (BRICK_W + GAP);
        const ox = (cw - totalW) / 2;
        for (let r = 0; r < baseRows; r++) {
          const count = baseCols - r * 2;
          if (count <= 0) break;
          const start = r;
          for (let c = 0; c < count; c++) {
            const type: BrickType = (r < 2 && i > 50) ? 'strong' : 'normal';
            bricks.push(makeBrick(start + c, r, type, ox));
          }
        }
        return bricks;
      };
    } else if (i === 10 || (i > 30 && i % 30 === 10)) {
      layoutFunc = (cw) => {
        const rows = 8;
        const cols = 10;
        const types = generateTypeGrid(rows, cols);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if ((r % 2 === 0 && c % 3 === 0) || (r % 2 !== 0 && (c + 1) % 3 === 0)) {
              types[r][c] = 'titanium';
            } else if (Math.random() < 0.2) {
              types[r][c] = 'strong';
            }
          }
        }
        return gridLevel(rows, cols, types, cw);
      };
    } else if (i === 15 || (i > 30 && i % 30 === 15)) {
      layoutFunc = (cw) => {
        const rows = 6;
        const cols = 8;
        const types = generateTypeGrid(rows, cols, 'moving');
        return gridLevel(rows, cols, types, cw);
      };
    } else if (i === 20 || (i > 30 && i % 30 === 20)) {
      layoutFunc = (cw) => {
        const rows = 6;
        const cols = 8;
        const types = generateTypeGrid(rows, cols, 'teleport');
        return gridLevel(rows, cols, types, cw);
      };
    } else if (i === 25 || (i > 30 && i % 30 === 25)) {
      layoutFunc = (cw) => {
        const rows = 6;
        const cols = 8;
        const types = generateTypeGrid(rows, cols);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if ((r + c) % 4 === 0) types[r][c] = 'explosive';
          }
        }
        return gridLevel(rows, cols, types, cw);
      };
    } else {
      // Mixed AI-style procedural logic
      layoutFunc = (cw) => {
        const rows = Math.min(12, 5 + Math.floor(i / 40));
        const cols = Math.min(12, 8 + Math.floor(i / 60));
        const types = generateTypeGrid(rows, cols);
        
        const probStrong = Math.min(0.5, 0.1 + (i / 500));
        const probExplosive = Math.min(0.2, 0.05 + (i / 1000));
        const probMoving = Math.min(0.3, 0.05 + (i / 800));
        const probTeleport = Math.min(0.2, 0.02 + (i / 1000));
        const probTitanium = Math.min(0.15, 0.01 + (i / 1200));

        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const rng = Math.random();
            if (rng < probTitanium) types[r][c] = 'titanium';
            else if (rng < probTitanium + probTeleport) types[r][c] = 'teleport';
            else if (rng < probTitanium + probTeleport + probMoving) types[r][c] = 'moving';
            else if (rng < probTitanium + probTeleport + probMoving + probExplosive) types[r][c] = 'explosive';
            else if (rng < probTitanium + probTeleport + probMoving + probExplosive + probStrong) types[r][c] = 'strong';
          }
        }
        return gridLevel(rows, cols, types, cw);
      };
    }

    levels.push({
      name: `SECTOR ${i}`,
      ballSpeedMult: ballSpeedMult,
      layout: layoutFunc,
    });
  }

  return levels;
}
