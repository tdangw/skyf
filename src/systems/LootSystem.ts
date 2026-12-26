/**
 * @module systems/LootSystem
 * @purpose Tạo, cập nhật và thu gom các vật phẩm rơi 3D trong trận.
 * @owns LootKind, LootReward, LootPickup, LootSystem.
 * @depends three
 *
 * @invariants Mỗi pickup được thêm vào scene đúng một lần và được tháo khỏi scene khi thu gom hoặc dọn trận.
 * @failureModes Reward không hợp lệ hoặc vị trí không hữu hạn sẽ bị từ chối trước khi tạo mesh.
 * @pre Scene và namespace Three.js đã được khởi tạo.
 * @post Pickup hợp lệ có mesh 3D và reward bất biến cho tới khi được thu gom.
 * @expectedState Loot bật khỏi điểm rơi, ổn định rồi bay theo quỹ đạo cong về player trong pickup radius.
 */
import type * as THREE_NS from 'three';
import { assertInvariant } from '../core/assert';

export type LootKind = 'exp' | 'gold' | 'hp' | 'mp' | 'shard' | 'material' | 'blueprint' | 'buff_damage' | 'buff_shield' | 'buff_wingman';
export const LOOT_PICKUP_RADIUS = 42;
export interface LootReward {
  kind: LootKind;
  amount: number;
  id?: string;
}

interface LootPickup {
  readonly group: THREE_NS.Group;
  readonly reward: LootReward;
  readonly phase: number;
  readonly velocity: THREE_NS.Vector3;
  readonly magnetStart: THREE_NS.Vector3;
  readonly control1: THREE_NS.Vector3;
  readonly control2: THREE_NS.Vector3;
  readonly restY: number;
  readonly curveSide: number;
  curveX: number;
  curveZ: number;
  magnetized: boolean;
  magnetProgress: number;
  magnetDuration: number;
  age: number;
}

type Three = typeof THREE_NS;

const COLORS: Readonly<Record<LootKind, number>> = {
  exp: 0x67e8ff,
  gold: 0xffbf24,
  hp: 0xff533f,
  mp: 0x7f8cff,
  shard: 0x8af7ff,
  material: 0xb8c5d3,
  blueprint: 0x72ffc3,
  buff_damage: 0xff7048,
  buff_shield: 0x67d7ff,
  buff_wingman: 0x72ffc3,
};

export class LootSystem {
  private readonly pickups: LootPickup[] = [];

  constructor(private readonly THREE: Three, private readonly scene: THREE_NS.Scene) {}

  spawn(reward: LootReward, position: THREE_NS.Vector3, seed = this.pickups.length): boolean {
    if (!Number.isSafeInteger(reward.amount) || reward.amount <= 0 || !position.toArray().every(Number.isFinite)) return false;
    const group = new this.THREE.Group();
    const color = COLORS[reward.kind];
    const core = new this.THREE.Mesh(
      new this.THREE.OctahedronGeometry(reward.kind === 'blueprint' ? 1.7 : 1.24, 0),
      new this.THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.72, metalness: 0.34, roughness: 0.28 }),
    );
    const halo = new this.THREE.Mesh(
      new this.THREE.TorusGeometry(2.15, 0.095, 5, 18),
      new this.THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.78 }),
    );
    halo.rotation.x = Math.PI / 2;
    group.add(core, halo);
    group.position.copy(position);
    group.userData.reward = { ...reward };
    this.scene.add(group);
    const phase = seed * 1.731;
    const velocity = new this.THREE.Vector3(Math.sin(phase) * 7, 16 + (Math.abs(seed) % 3) * 1.2, Math.cos(phase) * 7);
    this.pickups.push({
      group,
      reward: { ...reward },
      phase,
      velocity,
      magnetStart: new this.THREE.Vector3(),
      control1: new this.THREE.Vector3(),
      control2: new this.THREE.Vector3(),
      restY: position.y,
      curveSide: Math.cos(phase) < 0 ? -1 : 1,
      curveX: 0,
      curveZ: 0,
      magnetized: false,
      magnetProgress: 0,
      magnetDuration: 0,
      age: 0,
    });
    return true;
  }

  tick(dt: number, playerPosition: THREE_NS.Vector3, corridor: boolean, onCollect: (reward: LootReward) => void): void {
    assertInvariant(Number.isFinite(dt) && dt >= 0, 'LootSystem.tick', 'dt must be finite and nonnegative');
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pickup = this.pickups[i];
      pickup.age += dt;
      pickup.group.rotation.y += dt * 1.2;
      if (pickup.magnetized) {
        pickup.magnetProgress = Math.min(1, pickup.magnetProgress + dt / pickup.magnetDuration);
        const t = pickup.magnetProgress;
        const u = 1 - t;
        const a = u * u * u;
        const b = 3 * u * u * t;
        const c = 3 * u * t * t;
        const d = t * t * t;
        pickup.control1.set(pickup.magnetStart.x + pickup.curveX, pickup.magnetStart.y + (corridor ? 12 : 8), pickup.magnetStart.z + pickup.curveZ);
        pickup.control2.set(playerPosition.x + pickup.curveX * 0.22, playerPosition.y + 3, playerPosition.z + pickup.curveZ * 0.22);
        pickup.group.position.set(
          a * pickup.magnetStart.x + b * pickup.control1.x + c * pickup.control2.x + d * playerPosition.x,
          a * pickup.magnetStart.y + b * pickup.control1.y + c * pickup.control2.y + d * playerPosition.y,
          a * pickup.magnetStart.z + b * pickup.control1.z + c * pickup.control2.z + d * playerPosition.z,
        );
      } else if (pickup.age < 1.05) {
        pickup.velocity.y -= 38 * dt;
        pickup.group.position.addScaledVector(pickup.velocity, dt);
        if (pickup.group.position.y < pickup.restY) {
          pickup.group.position.y = pickup.restY;
          if (pickup.velocity.y < -2) {
            pickup.velocity.y *= -0.29;
            pickup.velocity.x *= 0.48;
            pickup.velocity.z *= 0.48;
          } else {
            pickup.velocity.set(0, 0, 0);
          }
        }
      } else {
        pickup.velocity.set(0, 0, 0);
        pickup.group.position.y = pickup.restY + Math.sin(pickup.age * 2.4 + pickup.phase) * 0.5;
        if (corridor) {
          const dz = playerPosition.z - pickup.group.position.z;
          pickup.group.position.z += Math.sign(dz) * Math.min(12, Math.abs(dz) * 0.025) * dt;
        }
        const dx = playerPosition.x - pickup.group.position.x;
        const dy = playerPosition.y - pickup.group.position.y;
        const dz = playerPosition.z - pickup.group.position.z;
        const distance = Math.hypot(dx, dy, dz);
        if (distance <= LOOT_PICKUP_RADIUS && distance > 1e-4) {
          pickup.magnetized = true;
          pickup.magnetStart.copy(pickup.group.position);
          const horizontal = Math.hypot(dx, dz) || 1;
          const curve = (corridor ? 16 : 12) * pickup.curveSide;
          pickup.curveX = (-dz / horizontal) * curve;
          pickup.curveZ = (dx / horizontal) * curve;
          pickup.magnetProgress = 0;
          pickup.magnetDuration = Math.max(0.2, Math.min(0.62, distance / (corridor ? 88 : 112)));
        }
      }
      if (pickup.group.position.distanceToSquared(playerPosition) <= 8.5 ** 2) {
        onCollect({ ...pickup.reward });
        this.removeAt(i);
      } else if (pickup.age > 26 || pickup.group.position.distanceToSquared(playerPosition) > 1200 ** 2) {
        this.removeAt(i);
      }
    }
  }

  clear(): void {
    while (this.pickups.length) this.removeAt(this.pickups.length - 1);
  }

  private removeAt(index: number): void {
    const { group } = this.pickups[index];
    this.scene.remove(group);
    group.traverse((object) => {
      if (object instanceof this.THREE.Mesh) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      }
    });
    this.pickups.splice(index, 1);
  }
}
