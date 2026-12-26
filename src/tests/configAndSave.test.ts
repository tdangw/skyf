/**
 * @module tests/configAndSave.test
 * @purpose Kiểm chứng thông số gốc (aircraft/weapons/missions/difficulties/kits) và SaveManager v2 migration.
 */

import { describe, expect, it } from 'vitest';
import { AIRCRAFT_ROSTER } from '../config/aircraft';
import { SPECIAL_WEAPONS, GUN_UPGRADES, computeArmament, isLoadedBlast } from '../config/weapons';
import { MISSION_CONTRACTS, getPatrolTotal } from '../config/missions';
import { DIFFICULTY_LEVELS, CONTROL_PROFILES } from '../config/difficulties';
import { FLIGHT_KITS } from '../config/kits';
import { LEGACY_SAVE_KEYS } from '../core/constants';
import { countStars, createDefaultSaveV2, loadSaveData, persistSaveData, SAVE_V2_KEY, totalStars } from '../core/SaveManager';
import { GameStateManager } from '../core/GameState';
import { corridorSpawnPosition, getCorridorProgress, isCorridorEnemyAhead, moveCorridorAxes, selectCorridorApproachers } from '../systems/CorridorFlight';

function makeMemoryStorage(initial: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('Original Game Config Parity', () => {
  it('matches aircraft armor and weapons exactly', () => {
    expect(AIRCRAFT_ROSTER.map((a) => [a.name, a.armor])).toEqual([
      ['Red Jackal', 110],
      ['Yellowjacket', 84],
      ['Iron Tusk', 152],
    ]);
  });

  it('provides 4 special weapons and 9 playable gun/ammo combinations', () => {
    expect(SPECIAL_WEAPONS).toHaveLength(4);
    expect(GUN_UPGRADES[0]).toHaveLength(3);
    expect(GUN_UPGRADES[1]).toHaveLength(3);

    const jackal = AIRCRAFT_ROSTER[0];
    for (let g = 0; g <= 2; g++) {
      for (let a = 0; a <= 2; a++) {
        const stats = computeArmament(jackal, g, a);
        expect(stats.delaySec).toBeGreaterThan(0);
        expect(stats.damage).toBeGreaterThan(0);
        expect(stats.heatPerShot).toBeGreaterThan(0);
        expect(isLoadedBlast(stats, 4)).toBe(a === 1);
      }
    }
  });

  it('matches mission par times, patrol totals, difficulty lives, and kit costs', () => {
    expect(MISSION_CONTRACTS.map((m) => m.parSec)).toEqual([95, 45, 0, 66]);
    expect([getPatrolTotal(0), getPatrolTotal(1), getPatrolTotal(2)]).toEqual([9, 12, 15]);
    expect(DIFFICULTY_LEVELS.map((d) => [d.name, d.lives, d.maxAirborneEnemies])).toEqual([
      ['ROOKIE', 3, 5],
      ['RAIDER', 3, 7],
      ['ACE', 2, 9],
    ]);
    expect(FLIGHT_KITS.map((k) => [k.name, k.costStars])).toEqual([
      ['STOCK', 0],
      ['TURBO', 2],
      ['GYRO', 5],
      ['RACK', 9],
    ]);
    expect(CONTROL_PROFILES).toHaveLength(3);
    expect(MISSION_CONTRACTS.map((mission) => mission.flightMode)).toEqual(['arena', 'arena', 'arena', 'corridor']);
  });
});

describe('Flight mode state', () => {
  it('defaults to arena and can select corridor', () => {
    const state = new GameStateManager();
    expect(state.flightMode).toBe('arena');
    state.setFlightMode('corridor');
    expect(state.flightMode).toBe('corridor');
  });

  it('keeps corridor steering inside X/Y bounds and clamps boss progress', () => {
    expect(moveCorridorAxes(110, 155, 1, 1, 1)).toEqual({ x: 112, y: 156 });
    expect(moveCorridorAxes(-111, 25, -1, -1, 1)).toEqual({ x: -112, y: 24 });
    expect(getCorridorProgress(422, -478)).toBeCloseTo(.25);
    expect(getCorridorProgress(422, -4000)).toBe(1);
  });

  it('places corridor waves ahead of the player inside the flight lanes', () => {
    const spawn = corridorSpawnPosition(0, 48, 422, 0, 1);
    expect(spawn.z).toBeLessThan(422);
    expect(isCorridorEnemyAhead(422, spawn.z)).toBe(true);
    expect(isCorridorEnemyAhead(422, 390)).toBe(false);
  });

  it('limits close corridor approach to the two nearest living enemies ahead', () => {
    expect(selectCorridorApproachers(500, [
      { id: 3, z: 380, alive: true },
      { id: 2, z: 350, alive: true },
      { id: 1, z: 420, alive: true },
      { id: 4, z: 330, alive: false },
      { id: 5, z: 515, alive: true },
    ])).toEqual([1, 3]);
  });
});

describe('SaveManager v2 & Legacy Migration', () => {
  it('starts fresh with zero equipped aftermarket parts and zero pity', () => {
    const save = createDefaultSaveV2();
    expect(save.schemaVersion).toBe(2);
    expect(save.profile.inventory).toEqual([]);
    expect(save.profile.equipped).toEqual({});
    expect(save.profile.forge.pityBonus).toBe(0);
  });

  it('migrates legacy records and handling sensitivity safely', () => {
    const storage = makeMemoryStorage({
      [LEGACY_SAVE_KEYS.handling]: '2',
      [LEGACY_SAVE_KEYS.operations]: JSON.stringify({
        records: {
          '0-1': { bits: 7, best: 12000, time: 80, wins: 2 },
          '9-9': { bits: 7, best: 999, time: 1, wins: 1 }, // invalid index ignored
        },
      }),
    });
    const loaded = loadSaveData(storage);
    expect(loaded.sensitivity).toBe(2);
    expect(countStars(7)).toBe(3);
    expect(totalStars(loaded.legacyRecords)).toBe(3);
    expect(loaded.legacyRecords['9-9']).toBeUndefined();
  });

  it('persists and clamps pity bonus within [0, 100]', () => {
    const storage = makeMemoryStorage();
    const save = createDefaultSaveV2();
    save.profile.forge.pityBonus = 150;
    expect(persistSaveData(save, storage)).toBe(true);
    expect(storage.getItem(SAVE_V2_KEY)).toBeTruthy();

    const reloaded = loadSaveData(storage);
    expect(reloaded.profile.forge.pityBonus).toBe(100);
  });
});
