/**
 * @module tests/loot
 * @purpose Verify loot pop, curved magnet pickup, and scene cleanup.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { LootSystem } from '../systems/LootSystem';

describe('LootSystem', () => {
  it('pops from the drop point, curves into the player, and collects once', () => {
    const scene = new THREE.Scene();
    const loot = new LootSystem(THREE, scene);
    const player = new THREE.Vector3(36, 0, 0);
    const collected: string[] = [];

    expect(loot.spawn({ kind: 'gold', amount: 3 }, new THREE.Vector3(), 2)).toBe(true);
    const pickup = scene.children[0];
    loot.tick(0.15, player, false, (reward) => collected.push(reward.kind));
    expect(pickup.position.y).toBeGreaterThan(0);

    for (let i = 0; i < 10; i++) loot.tick(0.1, player, false, (reward) => collected.push(reward.kind));
    expect(Math.abs(pickup.position.z)).toBeGreaterThan(0.1);

    loot.tick(0.6, player, false, (reward) => collected.push(reward.kind));
    expect(collected).toEqual(['gold']);
    expect(scene.children).toHaveLength(0);
  });
});
