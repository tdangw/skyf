/**
 * @module config/difficulties
 * @purpose Khai báo 3 độ khó (Rookie, Raider, Ace) và 3 cấu hình độ nhạy điều khiển (Soft, Balanced, Quick).
 * @owns DifficultyDef, ControlProfile, DIFFICULTY_LEVELS, CONTROL_PROFILES, AIR_LIMIT_BY_DIFFICULTY.
 * @depends none
 * @source reference/index.html:3878-3882, 5694-5698, 5870
 *
 * @invariants
 * - `lives` >= 1; `lockSec === 0` nghĩa là hỗ trợ pursuit liên tục (Rookie).
 * - `AIR_LIMIT_BY_DIFFICULTY` tương ứng [5, 7, 9] máy bay địch đồng thời tối đa.
 */

export interface DifficultyDef {
  id: 0 | 1 | 2;
  name: 'ROOKIE' | 'RAIDER' | 'ACE';
  tip: string;
  lives: number;
  lockSec: number;
  restSec: number;
  damageMult: number;
  armorMult: number;
  reloadMult: number;
  repairMult: number;
  pointsMult: number;
  lockConeCos: number;
  maxAirborneEnemies: 5 | 7 | 9;
}

export interface ControlProfile {
  id: 0 | 1 | 2;
  label: 'Soft' | 'Balanced' | 'Quick';
  yaw: number;
  pitch: number;
  fine: number;
}

export const DIFFICULTY_LEVELS: readonly [DifficultyDef, DifficultyDef, DifficultyDef] = [
  {
    id: 0,
    name: 'ROOKIE',
    tip: 'Full pursuit  /  Light fire  /  ×0.75',
    lives: 3,
    lockSec: 0,
    restSec: 0,
    damageMult: 0.68,
    armorMult: 0.87,
    reloadMult: 1.27,
    repairMult: 1,
    pointsMult: 0.75,
    lockConeCos: 0.949,
    maxAirborneEnemies: 5,
  },
  {
    id: 1,
    name: 'RAIDER',
    tip: '4s pursuit  /  3 planes  /  ×1.0',
    lives: 3,
    lockSec: 4,
    restSec: 3,
    damageMult: 1,
    armorMult: 1.05,
    reloadMult: 0.97,
    repairMult: 0.48,
    pointsMult: 1,
    lockConeCos: 0.974,
    maxAirborneEnemies: 7,
  },
  {
    id: 2,
    name: 'ACE',
    tip: '2.5s pursuit  /  2 planes  /  ×1.5',
    lives: 2,
    lockSec: 2.5,
    restSec: 4,
    damageMult: 1.18,
    armorMult: 1.16,
    reloadMult: 0.79,
    repairMult: 0.26,
    pointsMult: 1.5,
    lockConeCos: 0.984,
    maxAirborneEnemies: 9,
  },
];

export const CONTROL_PROFILES: readonly [ControlProfile, ControlProfile, ControlProfile] = [
  { id: 0, label: 'Soft', yaw: 0.62, pitch: 0.852, fine: 0.347 },
  { id: 1, label: 'Balanced', yaw: 0.735, pitch: 1.024, fine: 0.443 },
  { id: 2, label: 'Quick', yaw: 0.884, pitch: 1.247, fine: 0.535 },
];
