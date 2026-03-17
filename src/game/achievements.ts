export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first_blood', name: 'FIRST BLOOD', description: 'Break your first brick', icon: '🧱' },
  { id: 'combo_master', name: 'COMBO MASTER', description: 'Reach x5 multiplier', icon: '🔥' },
  { id: 'boss_slayer', name: 'BOSS SLAYER', description: 'Defeat a boss', icon: '💀' },
  { id: 'unstoppable', name: 'UNSTOPPABLE', description: 'Clear a level without losing a life', icon: '🛡️' },
  { id: 'sharpshooter', name: 'SHARPSHOOTER', description: 'Reach x10 multiplier', icon: '🎯' },
  { id: 'power_hungry', name: 'POWER HUNGRY', description: 'Collect 5 powerups in one level', icon: '⚡' },
  { id: 'survivor', name: 'SURVIVOR', description: 'Reach level 20', icon: '🏅' },
  { id: 'perfectionist', name: 'PERFECTIONIST', description: 'Beat the game', icon: '👑' },
  { id: 'high_roller', name: 'HIGH ROLLER', description: 'Score 50,000 points', icon: '💎' },
  { id: 'neon_legend', name: 'NEON LEGEND', description: 'Score 100,000 points', icon: '🌟' },
];

const STORAGE_KEY = 'sphahBlastOrbitAchievements';
const OLD_STORAGE_KEY = 'neonBlastOrbitAchievements';
const VERY_OLD_STORAGE_KEY = 'neonArkanoidAchievements';

export function getUnlockedAchievements(): string[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(OLD_STORAGE_KEY) || localStorage.getItem(VERY_OLD_STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch { return []; }
}

export function unlockAchievement(id: string): boolean {
  const unlocked = getUnlockedAchievements();
  if (unlocked.includes(id)) return false;
  unlocked.push(id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(unlocked));
  return true;
}

export function isAchievementUnlocked(id: string): boolean {
  return getUnlockedAchievements().includes(id);
}
