export interface PaddleSkin {
  id: string;
  name: string;
  description: string;
  unlockCondition: string;
  colors: { start: string; mid: string; end: string };
  glowColor: string;
  laserColor?: string;
}

export const PADDLE_SKINS: PaddleSkin[] = [
  {
    id: 'default',
    name: 'NEON CYAN',
    description: 'The classic paddle',
    unlockCondition: 'Default',
    colors: { start: '#00A5CC', mid: '#00F2FF', end: '#00A5CC' },
    glowColor: '#00F2FF',
  },
  {
    id: 'magenta',
    name: 'MAGENTA BLAZE',
    description: 'Forged in neon fire',
    unlockCondition: 'Score 5,000 points',
    colors: { start: '#9900AA', mid: '#FF00E5', end: '#9900AA' },
    glowColor: '#FF00E5',
    laserColor: '#FF00E5',
  },
  {
    id: 'green',
    name: 'GREEN VIPER',
    description: 'Swift and deadly',
    unlockCondition: 'Reach level 10',
    colors: { start: '#1A8F00', mid: '#39FF14', end: '#1A8F00' },
    glowColor: '#39FF14',
    laserColor: '#39FF14',
  },
  {
    id: 'gold',
    name: 'GOLDEN DRAGON',
    description: 'Slayer of bosses',
    unlockCondition: 'Defeat a boss',
    colors: { start: '#B8860B', mid: '#FFD700', end: '#B8860B' },
    glowColor: '#FFD700',
    laserColor: '#FFD700',
  },
  {
    id: 'red',
    name: 'RED FURY',
    description: 'Fueled by combos',
    unlockCondition: 'Reach x5 multiplier',
    colors: { start: '#8B0000', mid: '#FF3131', end: '#8B0000' },
    glowColor: '#FF3131',
  },
  {
    id: 'rainbow',
    name: 'PRISMATIC',
    description: 'Master of all',
    unlockCondition: 'Beat the game',
    colors: { start: '#FF0000', mid: '#00FF00', end: '#0000FF' },
    glowColor: '#FFFFFF',
  },
];

const STORAGE_KEY_UNLOCKED = 'sphahBlastOrbitUnlockedSkins';
const OLD_STORAGE_KEY_UNLOCKED = 'neonBlastOrbitUnlockedSkins';
const VERY_OLD_STORAGE_KEY_UNLOCKED = 'neonArkanoidUnlockedSkins';
const STORAGE_KEY_SELECTED = 'sphahBlastOrbitSelectedSkin';
const OLD_STORAGE_KEY_SELECTED = 'neonBlastOrbitSelectedSkin';
const VERY_OLD_STORAGE_KEY_SELECTED = 'neonArkanoidSelectedSkin';

export function getUnlockedSkins(): string[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY_UNLOCKED) || localStorage.getItem(OLD_STORAGE_KEY_UNLOCKED) || localStorage.getItem(VERY_OLD_STORAGE_KEY_UNLOCKED);
    const unlocked = stored ? JSON.parse(stored) : ['default'];
    if (!unlocked.includes('default')) unlocked.unshift('default');
    return unlocked;
  } catch { return ['default']; }
}

export function unlockSkin(id: string): boolean {
  const unlocked = getUnlockedSkins();
  if (unlocked.includes(id)) return false;
  unlocked.push(id);
  localStorage.setItem(STORAGE_KEY_UNLOCKED, JSON.stringify(unlocked));
  return true;
}

export function getSelectedSkin(): string {
  return localStorage.getItem(STORAGE_KEY_SELECTED) || localStorage.getItem(OLD_STORAGE_KEY_SELECTED) || localStorage.getItem(VERY_OLD_STORAGE_KEY_SELECTED) || 'default';
}

export function setSelectedSkin(id: string) {
  localStorage.setItem(STORAGE_KEY_SELECTED, id);
}

export function getSkinById(id: string): PaddleSkin {
  return PADDLE_SKINS.find(s => s.id === id) || PADDLE_SKINS[0];
}
