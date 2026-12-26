/**
 * @module tests/obstacles
 * @purpose Verify obstacle spawning, hazard telegraphs, collision, and destructible pickup behavior.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CORRIDOR_OBSTACLE_POLICY, getObstacleClearance, ObstacleSystem } from '../systems/ObstacleSystem';

describe('ObstacleSystem', () => {
  it('keeps a clear lane at least three aircraft wingspans wide and spawns 380–520 m ahead', () => {
    expect(CORRIDOR_OBSTACLE_POLICY.spawnDistance).toBeGreaterThanOrEqual(CORRIDOR_OBSTACLE_POLICY.minSpawnDistance);
    expect(CORRIDOR_OBSTACLE_POLICY.spawnDistance).toBeLessThanOrEqual(CORRIDOR_OBSTACLE_POLICY.maxSpawnDistance);
    expect(getObstacleClearance(112, CORRIDOR_OBSTACLE_POLICY.lateralOffset, CORRIDOR_OBSTACLE_POLICY.maxObstacleRadius))
      .toBeGreaterThanOrEqual(CORRIDOR_OBSTACLE_POLICY.clearanceMultiplier * CORRIDOR_OBSTACLE_POLICY.maxAircraftWingspan);
  });

  it('telegraphs a corridor hazard before it becomes dangerous', () => {
    const scene = new THREE.Scene();
    const obstacles = new ObstacleSystem(THREE, scene);
    obstacles.reset(new THREE.Vector3(0, 80, 0));
    let warnings = 0;
    obstacles.tick(0, new THREE.Vector3(0, 80, 0), true, () => warnings++);
    obstacles.tick(0, new THREE.Vector3(0, 80, -640), true, () => warnings++);
    obstacles.tick(0, new THREE.Vector3(0, 80, -1280), true, () => warnings++);
    const approach = new THREE.Vector3(0, 92, -1525);
    obstacles.tick(.1, approach, true, () => warnings++);
    expect(warnings).toBe(1);
    expect(obstacles.collide(new THREE.Vector3(-58, 92, -1760))).toBeNull();
    obstacles.tick(1.2, approach, true, () => warnings++);
    expect(obstacles.collide(new THREE.Vector3(-58, 92, -1760))?.kind).toBe('hazard');
  });

  it('lets projectiles break debris and releases its scene object', () => {
    const scene = new THREE.Scene();
    const obstacles = new ObstacleSystem(THREE, scene);
    obstacles.reset(new THREE.Vector3(0, 80, 0));
    obstacles.tick(0, new THREE.Vector3(0, 80, 0), true, () => {});
    obstacles.tick(0, new THREE.Vector3(0, 80, -640), true, () => {});
    const from = new THREE.Vector3(58, 104, -1100);
    const to = new THREE.Vector3(58, 104, -1140);
    expect(obstacles.hitSegment(from, to, 25)?.destroyed).toBe(false);
    expect(obstacles.hitSegment(from, to, 60)?.destroyed).toBe(true);
    expect(scene.children).toHaveLength(0);
  });

  it('chains a fuel drum explosion through nearby debris', () => {
    const obstacles = new ObstacleSystem(THREE, new THREE.Scene());
    obstacles.reset(new THREE.Vector3(0, 80, 0));
    obstacles.tick(0, new THREE.Vector3(0, 80, -2560), true, () => {});
    const impact = obstacles.hitSegment(new THREE.Vector3(-58, 104, -3020), new THREE.Vector3(-58, 104, -3060), 60);
    expect(impact?.destroyed).toBe(true);
    expect(impact?.chainCount).toBe(2);
  });
});
