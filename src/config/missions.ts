/**
 * @module config/missions
 * @purpose Khai báo 4 nhiệm vụ gốc (Metal Storm, Gate Crash, Sky Freight, Black Aces) và đội hình tuần tra theo độ khó.
 * @owns ContractStepDef, MissionContractDef, MISSION_CONTRACTS, LEGACY_PATROLS, getPatrolTotal.
 * @depends types/game
 * @source reference/index.html:5684-5693, 5864-5878
 *
 * @invariants
 * - Tổng số địch tuần tra Metal Storm: Rookie = 9, Raider = 12, Ace = 15.
 * - `parSec`: Metal Storm = 95, Gate Crash = 45, Sky Freight = 0 (dùng 70% hull), Black Aces = 66.
 */

import type { DifficultyId, FlightMode } from '../types/game';

export interface ContractStepDef {
  title: string;
  subtitle: string;
  targetCount: number;
}

export interface MissionContractDef {
  id: 'metal_storm' | 'gate_crash' | 'sky_freight' | 'black_aces';
  legacyIndex: 0 | 1 | 2 | 3;
  name: string;
  kind: 'RAID' | 'TIME TRIAL' | 'ESCORT' | 'BOUNTY';
  flightMode: FlightMode;
  color: string;
  brief: string;
  /** Thời gian chuẩn để đạt sao thứ 3 (0 nghĩa là dùng điều kiện riêng như hull >= 70%). */
  parSec: number;
  steps: readonly ContractStepDef[];
}

export const MISSION_CONTRACTS: readonly MissionContractDef[] = [
  {
    id: 'metal_storm',
    legacyIndex: 0,
    name: 'METAL STORM',
    kind: 'RAID',
    flightMode: 'arena',
    color: '#ffb328',
    brief: 'Break the patrol, silence the flak and tear Dreadjaw apart.',
    parSec: 95,
    steps: [
      { title: 'BREAK THE PATROL', subtitle: 'Clear all three patrol waves', targetCount: 0 },
      { title: 'SILENCE THE FLAK', subtitle: 'Knock out three gun batteries', targetCount: 3 },
      { title: 'DREADJAW ENGINES', subtitle: 'Destroy four airship engines', targetCount: 4 },
      { title: 'DREADJAW CORE', subtitle: 'Destroy the exposed reactor', targetCount: 1 },
    ],
  },
  {
    id: 'gate_crash',
    legacyIndex: 1,
    name: 'GATE CRASH',
    kind: 'TIME TRIAL',
    flightMode: 'arena',
    color: '#4de6cc',
    brief: 'Fly through 12 gold gates. Each gate adds time. Boost on the straights.',
    parSec: 45,
    steps: [
      { title: 'GATE CRASH', subtitle: 'Fly through the gold gates', targetCount: 4 },
      { title: 'BANK & BURN', subtitle: 'Follow the gates over the islands', targetCount: 4 },
      { title: 'FINAL SPRINT', subtitle: 'Boost through the last four gates', targetCount: 4 },
    ],
  },
  {
    id: 'sky_freight',
    legacyIndex: 2,
    name: 'SKY FREIGHT',
    kind: 'ESCORT',
    flightMode: 'arena',
    color: '#80d7ff',
    brief: 'Protect the blue freighter. Shoot the bombers marked with a red diamond.',
    parSec: 0,
    steps: [
      { title: 'LIFT OFF', subtitle: 'Defend the freighter from bombers', targetCount: 1 },
      { title: 'CROSSFIRE', subtitle: 'Stop the pincer attack', targetCount: 1 },
      { title: 'HOME STRETCH', subtitle: 'Protect the cargo until docking', targetCount: 1 },
    ],
  },
  {
    id: 'black_aces',
    legacyIndex: 3,
    name: 'BLACK ACES',
    kind: 'BOUNTY',
    flightMode: 'corridor',
    color: '#ff7853',
    brief: 'Shoot the linked escorts to drop each ace’s shield, then hunt the leader.',
    parSec: 66,
    steps: [
      { title: 'RED FANG', subtitle: 'Break the shield by shooting the escort', targetCount: 1 },
      { title: 'IRON MAW', subtitle: 'Destroy both shield escorts', targetCount: 1 },
      { title: 'VOLT VIPER', subtitle: 'Watch for reserve escorts', targetCount: 1 },
    ],
  },
];

// Pilot role indices: 0=HUNTER, 1=BOMBER, 2=RAMMER, 3=ACE (matches reference/index.html:5864)
export const LEGACY_ROLE_HUNTER = 0;
export const LEGACY_ROLE_BOMBER = 1;
export const LEGACY_ROLE_RAMMER = 2;
export const LEGACY_ROLE_ACE = 3;

export const LEGACY_PATROLS: Readonly<Record<DifficultyId, readonly (readonly number[])[]>> = {
  0: [
    [LEGACY_ROLE_HUNTER, LEGACY_ROLE_BOMBER, LEGACY_ROLE_RAMMER, LEGACY_ROLE_HUNTER],
    [LEGACY_ROLE_HUNTER, LEGACY_ROLE_ACE, LEGACY_ROLE_BOMBER],
    [LEGACY_ROLE_HUNTER, LEGACY_ROLE_ACE],
  ],
  1: [
    [LEGACY_ROLE_HUNTER, LEGACY_ROLE_BOMBER, LEGACY_ROLE_RAMMER, LEGACY_ROLE_HUNTER, LEGACY_ROLE_HUNTER],
    [LEGACY_ROLE_ACE, LEGACY_ROLE_HUNTER, LEGACY_ROLE_BOMBER, LEGACY_ROLE_HUNTER],
    [LEGACY_ROLE_HUNTER, LEGACY_ROLE_ACE, LEGACY_ROLE_RAMMER],
  ],
  2: [
    [LEGACY_ROLE_HUNTER, LEGACY_ROLE_BOMBER, LEGACY_ROLE_RAMMER, LEGACY_ROLE_HUNTER, LEGACY_ROLE_ACE, LEGACY_ROLE_HUNTER],
    [LEGACY_ROLE_ACE, LEGACY_ROLE_HUNTER, LEGACY_ROLE_BOMBER, LEGACY_ROLE_HUNTER, LEGACY_ROLE_ACE],
    [LEGACY_ROLE_HUNTER, LEGACY_ROLE_ACE, LEGACY_ROLE_RAMMER, LEGACY_ROLE_BOMBER],
  ],
};

/**
 * Tổng số máy bay địch trong 3 wave tuần tra Metal Storm theo độ khó.
 * @expectedState Rookie -> 9, Raider -> 12, Ace -> 15.
 */
export function getPatrolTotal(difficulty: DifficultyId): number {
  return LEGACY_PATROLS[difficulty].reduce((sum, wave) => sum + wave.length, 0);
}
