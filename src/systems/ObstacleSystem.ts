/**
 * @module systems/ObstacleSystem
 * @purpose Spawn, animate and resolve corridor obstacles and warning hazards.
 * @owns ObstacleKind, ObstacleImpact, ObstacleSystem.
 * @depends three, core/assert, core/math
 *
 * @invariants Obstacles spawn 380–520 m ahead, leave a lane >= 3 aircraft wingspans, warn before hazards activate, and release GPU resources on removal.
 * @failureModes Invalid dt or non-finite positions trigger dev invariants; unavailable materials are not loaded from external files.
 * @pre A Three.js scene and live player position are available.
 * @post Tick advances corridor obstacles, projectile hits can destroy breakable objects, and collision queries return typed impacts.
 * @expectedState The corridor has steel pillars, debris/fuel hazards and telegraphed hazard rings.
 */
import type * as THREE_NS from 'three';
import { assertInvariant } from '../core/assert';
import { clamp } from '../core/math';

export type ObstacleKind = 'indestructible' | 'destructible' | 'hazard';

export const CORRIDOR_OBSTACLE_POLICY = {
  spawnDistance: 480,
  minSpawnDistance: 380,
  maxSpawnDistance: 520,
  spawnInterval: 640,
  lateralOffset: 58,
  maxObstacleRadius: 23,
  maxAircraftWingspan: 13.34,
  clearanceMultiplier: 3,
} as const;

export function getObstacleClearance(halfWidth: number, lateralOffset: number, radius: number): number {
  assertInvariant([halfWidth, lateralOffset, radius].every(Number.isFinite) && halfWidth > 0 && radius >= 0, 'ObstacleSystem.getObstacleClearance', 'corridor dimensions must be finite and valid');
  return Math.max(halfWidth + lateralOffset - radius, halfWidth - lateralOffset - radius);
}

export interface ObstacleImpact {
  id: number;
  kind: ObstacleKind;
  position: THREE_NS.Vector3;
  damage: number;
  destroyed: boolean;
  chainCount: number;
}

interface ObstacleEntry {
  id: number;
  kind: ObstacleKind;
  variant: 'pillar' | 'rock' | 'fuel' | 'hazard';
  group: THREE_NS.Group;
  position: THREE_NS.Vector3;
  radius: number;
  hp: number;
  age: number;
  warning: number;
  warned: boolean;
  active: boolean;
  lastHit: number;
}

type Three = typeof THREE_NS;

const WARN_DISTANCE = 235;
const HAZARD_TELEGRAPH_SEC = 1.2;

export class ObstacleSystem {
  private readonly entries: ObstacleEntry[] = [];
  private nextZ = 0;
  private serial = 0;
  private now = 0;

  constructor(private readonly THREE: Three, private readonly scene: THREE_NS.Scene) {
    assertInvariant(CORRIDOR_OBSTACLE_POLICY.spawnDistance >= CORRIDOR_OBSTACLE_POLICY.minSpawnDistance &&
      CORRIDOR_OBSTACLE_POLICY.spawnDistance <= CORRIDOR_OBSTACLE_POLICY.maxSpawnDistance,
    'ObstacleSystem.constructor', 'spawn distance must stay within the fairness range');
    assertInvariant(getObstacleClearance(112, CORRIDOR_OBSTACLE_POLICY.lateralOffset, CORRIDOR_OBSTACLE_POLICY.maxObstacleRadius) >=
      CORRIDOR_OBSTACLE_POLICY.clearanceMultiplier * CORRIDOR_OBSTACLE_POLICY.maxAircraftWingspan,
    'ObstacleSystem.constructor', 'the open lane must fit three aircraft wingspans');
  }

  reset(playerPosition: THREE_NS.Vector3): void {
    this.clear();
    this.now = 0;
    this.nextZ = playerPosition.z - CORRIDOR_OBSTACLE_POLICY.spawnDistance;
  }

  tick(
    dt: number,
    playerPosition: THREE_NS.Vector3,
    corridor: boolean,
    onWarning: () => void,
  ): void {
    assertInvariant(Number.isFinite(dt) && dt >= 0, 'ObstacleSystem.tick', 'dt must be finite and nonnegative');
    if (!corridor) return;
    this.now += dt;
    while (this.nextZ >= playerPosition.z - CORRIDOR_OBSTACLE_POLICY.spawnDistance) {
      this.spawn(this.nextZ);
      this.nextZ -= CORRIDOR_OBSTACLE_POLICY.spawnInterval;
    }
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const obstacle = this.entries[i];
      obstacle.age += dt;
      obstacle.group.rotation.y += dt * (obstacle.kind === 'destructible' ? .34 : .12);
      if (obstacle.kind === 'hazard') {
        const distance = playerPosition.z - obstacle.position.z;
        if (!obstacle.warned && distance >= 0 && distance <= WARN_DISTANCE) {
          obstacle.warned = true;
          obstacle.warning = HAZARD_TELEGRAPH_SEC;
          onWarning();
        }
        if (obstacle.warned && obstacle.warning > 0) {
          obstacle.warning = Math.max(0, obstacle.warning - dt);
          obstacle.active = obstacle.warning === 0;
        }
        const mesh = obstacle.group.children[0];
        const material = mesh instanceof this.THREE.Mesh ? mesh.material : undefined;
        const basic = Array.isArray(material) ? material[0] : material;
        if (basic && 'opacity' in basic) basic.opacity = obstacle.active ? .94 : .34 + .28 * Math.sin(this.now * 8);
      }
      if (obstacle.position.z > playerPosition.z + 120 || obstacle.position.z < playerPosition.z - 1050) this.removeAt(i);
    }
  }

  hitSegment(from: THREE_NS.Vector3, to: THREE_NS.Vector3, damage: number): ObstacleImpact | null {
    const segment = to.clone().sub(from), lengthSq = segment.lengthSq();
    for (const obstacle of this.entries) {
      if (obstacle.kind !== 'destructible') continue;
      const t = lengthSq ? clamp(obstacle.position.clone().sub(from).dot(segment) / lengthSq) : 0;
      const closest = from.clone().addScaledVector(segment, t);
      if (closest.distanceToSquared(obstacle.position) > (obstacle.radius + 2) ** 2) continue;
      obstacle.hp -= damage;
      if (obstacle.hp > 0) return { id: obstacle.id, kind: obstacle.kind, position: obstacle.position.clone(), damage: 0, destroyed: false, chainCount: 0 };
      const chainCount = this.detonate(obstacle);
      return { id: obstacle.id, kind: obstacle.kind, position: obstacle.position.clone(), damage: 0, destroyed: true, chainCount };
    }
    return null;
  }

  collide(playerPosition: THREE_NS.Vector3, playerRadius = 8.5): ObstacleImpact | null {
    for (let i = 0; i < this.entries.length; i++) {
      const obstacle = this.entries[i];
      if (obstacle.kind === 'hazard' && !obstacle.active) continue;
      if (this.now - obstacle.lastHit < .67 || playerPosition.distanceToSquared(obstacle.position) > (obstacle.radius + playerRadius) ** 2) continue;
      obstacle.lastHit = this.now;
      const impact: ObstacleImpact = {
        id: obstacle.id,
        kind: obstacle.kind,
        position: obstacle.position.clone(),
        damage: obstacle.kind === 'hazard' ? 22 : obstacle.kind === 'indestructible' ? 18 : 24,
        destroyed: obstacle.kind === 'destructible',
        chainCount: 0,
      };
      if (impact.destroyed) impact.chainCount = this.detonate(obstacle);
      return impact;
    }
    return null;
  }

  clear(): void {
    while (this.entries.length) this.removeAt(this.entries.length - 1);
  }

  private spawn(z: number): void {
    const kind: ObstacleKind = (this.serial % 3 === 0) ? 'indestructible' : (this.serial % 3 === 1) ? 'destructible' : 'hazard';
    const variant: ObstacleEntry['variant'] = kind === 'indestructible' ? 'pillar' : kind === 'hazard' ? 'hazard' : this.serial % 2 ? 'rock' : 'fuel';
    const side = this.serial % 2 === 0 ? -1 : 1;
    const position = new this.THREE.Vector3(side * CORRIDOR_OBSTACLE_POLICY.lateralOffset, [82, 104, 92][this.serial % 3], z);
    const group = new this.THREE.Group();
    let geometry: THREE_NS.BufferGeometry;
    let material: THREE_NS.Material;
    let radius: number;
    if (kind === 'indestructible') {
      geometry = new this.THREE.CylinderGeometry(13, 17, 106, 6, 1);
      material = new this.THREE.MeshStandardMaterial({ color: 0x5e5965, metalness: .72, roughness: .39 });
      radius = 19;
    } else if (variant === 'rock') {
      geometry = new this.THREE.IcosahedronGeometry(15, 1);
      material = new this.THREE.MeshStandardMaterial({ color: 0x9c6747, emissive: 0x321a11, metalness: .35, roughness: .83, flatShading: true });
      radius = 16;
    } else if (variant === 'fuel') {
      geometry = new this.THREE.CylinderGeometry(11, 11, 22, 10, 1);
      material = new this.THREE.MeshStandardMaterial({ color: 0xff7048, emissive: 0x4a160d, metalness: .63, roughness: .43 });
      radius = 13;
    } else {
      geometry = new this.THREE.TorusGeometry(21, 2.1, 7, 28);
      material = new this.THREE.MeshBasicMaterial({ color: 0xff684a, transparent: true, opacity: .34 });
      radius = 23;
    }
    const mesh = new this.THREE.Mesh(geometry, material);
    if (kind === 'indestructible') mesh.rotation.z = .08;
    if (kind === 'hazard') mesh.rotation.x = Math.PI / 2;
    group.add(mesh);group.position.copy(position);this.scene.add(group);
    this.entries.push({ id: ++this.serial, kind, variant, group, position, radius, hp: kind === 'destructible' ? (variant === 'fuel' ? 56 : 70) : Infinity,
      age: 0, warning: 0, warned: false, active: false, lastHit: -Infinity });
    if (variant === 'fuel') {
      const debrisPosition = position.clone().add(new this.THREE.Vector3(25, 15, -31));
      const debris = new this.THREE.Group();
      const shard = new this.THREE.Mesh(new this.THREE.IcosahedronGeometry(10, 0),
        new this.THREE.MeshStandardMaterial({ color: 0x8f7460, metalness: .38, roughness: .77, flatShading: true }));
      debris.add(shard);debris.position.copy(debrisPosition);this.scene.add(debris);
      this.entries.push({ id: this.serial + 10000, kind: 'destructible', variant: 'rock', group: debris, position: debrisPosition,
        radius: 11, hp: 35, age: 0, warning: 0, warned: false, active: false, lastHit: -Infinity });
    }
  }

  private detonate(origin: ObstacleEntry): number {
    const pending = [origin], removed = new Set<ObstacleEntry>();
    while (pending.length) {
      const current = pending.pop()!;
      if (removed.has(current)) continue;
      removed.add(current);
      for (const other of this.entries) {
        if (other.kind === 'destructible' && !removed.has(other) && current.position.distanceToSquared(other.position) <= 82 ** 2) pending.push(other);
      }
    }
    for (const obstacle of removed) this.removeAt(this.entries.indexOf(obstacle));
    return removed.size;
  }

  private removeAt(index: number): void {
    const { group } = this.entries[index];
    this.scene.remove(group);
    group.traverse((object) => {
      if (object instanceof this.THREE.Mesh) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      }
    });
    this.entries.splice(index, 1);
  }
}
