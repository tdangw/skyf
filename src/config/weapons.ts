/**
 * @module config/weapons
 * @purpose Khai báo 4 vũ khí phụ (SWARM/TESLA/FIRE/HOOK), 2 tầng nâng cấp (3×3 = 9 tổ hợp) và hàm tính thông số bắn.
 * @owns SpecialWeaponDef, GunUpgradeDef, ArmamentStats, SPECIAL_WEAPONS, GUN_UPGRADES, computeArmament, isLoadedBlast.
 * @depends config/aircraft, core/assert
 * @source reference/index.html:3311-3316, 4980-5002
 *
 * @invariants
 * - `gunMod` và `ammoMod` thuộc {-1, 0, 1, 2} (-1 là chưa lắp).
 * - `delay`, `speed`, `dmg`, `heat` trả về từ `computeArmament` luôn > 0 và hữu hạn.
 * - `loadedBlast` chỉ kích hoạt ở mỗi loạt bắn thứ 4 khi `ammoMod === 1` (Blast Caps).
 *
 * @failureModes
 * - Nếu chia sai hệ số `delay` sẽ làm tốc độ bắn của Belt Drive hoặc Heavy Bore bị đảo ngược.
 */

import type { AircraftDef } from './aircraft';
import { assertFinite, assertInvariant } from '../core/assert';

export interface SpecialWeaponDef {
  id: 'swarm' | 'tesla' | 'fire' | 'hook';
  legacyIndex: 0 | 1 | 2 | 3;
  name: string;
  title: string;
  color: string;
  tint: number;
  cooldownSec: number;
  rangeMeters: number;
  /** Cosine góc khóa mục tiêu phía trước. */
  coneCos: number;
  tip: string;
  soundId: 'special_swarm' | 'special_tesla' | 'special_flame' | 'special_harpoon';
}

export interface GunUpgradeDef {
  id: string;
  tier: 0 | 1; // 0 = Mechanism (gun), 1 = Cartridge (ammo)
  index: 0 | 1 | 2;
  name: string;
  short: string;
  color: string;
  title: string;
  line: string;
  trade: string;
}

export interface ArmamentStats {
  gunMod: number;
  ammoMod: number;
  delaySec: number;
  bulletSpeedMult: number;
  damage: number;
  heatPerShot: number;
  sizeMult: number;
  color: number;
  tipColor: number;
}

export const SPECIAL_WEAPONS: readonly SpecialWeaponDef[] = [
  {
    id: 'swarm',
    legacyIndex: 0,
    name: 'SWARM',
    title: 'Rocket swarm',
    color: '#ffc032',
    tint: 0xffb822,
    cooldownSec: 4.8,
    rangeMeters: 570,
    coneCos: 0.768,
    tip: '6 GUIDED ROCKETS',
    soundId: 'special_swarm',
  },
  {
    id: 'tesla',
    legacyIndex: 1,
    name: 'TESLA',
    title: 'Tesla cannon',
    color: '#68e6ff',
    tint: 0x53ddff,
    cooldownSec: 5.4,
    rangeMeters: 342,
    coneCos: 0.89,
    tip: 'CHAIN STUN  /  340 M',
    soundId: 'special_tesla',
  },
  {
    id: 'fire',
    legacyIndex: 2,
    name: 'FIRE',
    title: 'Flamethrower',
    color: '#ff7640',
    tint: 0xff5821,
    cooldownSec: 3.85,
    rangeMeters: 129,
    coneCos: 0.925,
    tip: 'BURN CONE  /  130 M',
    soundId: 'special_flame',
  },
  {
    id: 'hook',
    legacyIndex: 3,
    name: 'HOOK',
    title: 'Magnetic harpoon',
    color: '#91ffa7',
    tint: 0x62ffa7,
    cooldownSec: 4.15,
    rangeMeters: 360,
    coneCos: 0.906,
    tip: 'REEL IN  /  360 M',
    soundId: 'special_harpoon',
  },
];

export const GUN_UPGRADES: readonly [
  readonly [GunUpgradeDef, GunUpgradeDef, GunUpgradeDef],
  readonly [GunUpgradeDef, GunUpgradeDef, GunUpgradeDef],
] = [
  [
    {
      id: 'heavy_bore',
      tier: 0,
      index: 0,
      name: 'HEAVY BORE',
      short: 'BORE',
      color: '#ffbe21',
      title: '+65% DAMAGE',
      line: '25% faster bullets',
      trade: '18% slower fire rate',
    },
    {
      id: 'belt_drive',
      tier: 0,
      index: 1,
      name: 'BELT DRIVE',
      short: 'BELT',
      color: '#ff7048',
      title: '+50% FIRE RATE',
      line: '20% less heat per shot',
      trade: 'Best in short bursts',
    },
    {
      id: 'scattergun',
      tier: 0,
      index: 2,
      name: 'SCATTERGUN',
      short: 'FAN',
      color: '#9cdd6e',
      title: '+2 SIDE SHOTS',
      line: 'Half damage per pellet',
      trade: 'Side shots reach 210 m',
    },
  ],
  [
    {
      id: 'arc_rounds',
      tier: 1,
      index: 0,
      name: 'ARC ROUNDS',
      short: 'ARC',
      color: '#67d7ff',
      title: 'CHAIN LIGHTNING',
      line: '65% to a second target',
      trade: 'Arcs up to 165 m',
    },
    {
      id: 'blast_caps',
      tier: 1,
      index: 1,
      name: 'BLAST CAPS',
      short: 'HE',
      color: '#ff8052',
      title: '4TH VOLLEY BLAST',
      line: '2.6× direct hit damage',
      trade: 'Splash within 88 m',
    },
    {
      id: 'frost_core',
      tier: 1,
      index: 2,
      name: 'FROST CORE',
      short: 'ICE',
      color: '#6cf2cf',
      title: '−65% HEAT',
      line: '15% more damage',
      trade: 'Longer bursts',
    },
  ],
];

/**
 * Tính thông số súng thực tế từ máy bay và cặp nâng cấp (tất cả 9 tổ hợp).
 * @pre  `gunMod`, `ammoMod` thuộc {-1, 0, 1, 2}.
 * @post Trả về thông số hữu hạn, dương; màu đạn ưu tiên Arc > Frost > Scatter > Belt > Default.
 */
export function computeArmament(
  aircraft: AircraftDef,
  gunMod = -1,
  ammoMod = -1,
): ArmamentStats {
  assertInvariant(gunMod >= -1 && gunMod <= 2, 'config/weapons.computeArmament', `invalid gunMod ${gunMod}`);
  assertInvariant(ammoMod >= -1 && ammoMod <= 2, 'config/weapons.computeArmament', `invalid ammoMod ${ammoMod}`);

  const bore = gunMod === 0;
  const belt = gunMod === 1;
  const cold = ammoMod === 2;

  const delaySec = aircraft.shotInterval / (bore ? 0.82 : belt ? 1.5 : 1);
  const bulletSpeedMult = bore ? 1.25 : 1;
  const damage = aircraft.dmg * (bore ? 1.65 : 1) * (cold ? 1.15 : 1);
  const heatPerShot = aircraft.heatPerShot * (belt ? 0.8 : 1) * (cold ? 0.35 : 1);

  assertFinite(delaySec, 'config/weapons.computeArmament', 'delaySec');
  assertFinite(damage, 'config/weapons.computeArmament', 'damage');
  assertFinite(heatPerShot, 'config/weapons.computeArmament', 'heatPerShot');

  return {
    gunMod,
    ammoMod,
    delaySec,
    bulletSpeedMult,
    damage,
    heatPerShot,
    sizeMult: bore ? 1.52 : belt ? 0.92 : 1,
    color: ammoMod === 0 ? 0x4aa7ff : cold ? 0x39ffd8 : gunMod === 2 ? 0xff8034 : belt ? 0xff5b24 : 0xffb629,
    tipColor: ammoMod === 0 ? 0xbcedff : cold ? 0xd5fff2 : 0xffed7d,
  };
}

/**
 * Kiểm tra xem loạt bắn thứ `volleyNumber` có kích hoạt nổ Blast Caps hay không.
 */
export function isLoadedBlast(load: Pick<ArmamentStats, 'ammoMod'>, volleyNumber: number): boolean {
  return load.ammoMod === 1 && volleyNumber % 4 === 0;
}
