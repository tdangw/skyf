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
 * @expectedState Loot trên màn hình có thể thu bằng va chạm gần; chuyển động hút nam châm thuộc phase R1.5.2.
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
  baseY: number;
  readonly velocity: THREE_NS.Vector3;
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
    this.pickups.push({ group, reward: { ...reward }, phase: seed * 1.731, baseY: position.y, velocity: new this.THREE.Vector3(), age: 0 });
    return true;
  }

  tick(dt: number, playerPosition: THREE_NS.Vector3, corridor: boolean, onCollect: (reward: LootReward) => void): void {
    assertInvariant(Number.isFinite(dt) && dt >= 0, 'LootSystem.tick', 'dt must be finite and nonnegative');
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pickup = this.pickups[i];
      pickup.age += dt;
      pickup.group.rotation.y += dt * 1.2;
      pickup.group.position.y = pickup.baseY + Math.sin(pickup.age * 2.4 + pickup.phase) * 1.4;
      const toPlayer = playerPosition.clone().sub(pickup.group.position);
      const distance = toPlayer.length();
      if (corridor) pickup.group.position.z += Math.sign(playerPosition.z - pickup.group.position.z) * Math.min(12, Math.abs(playerPosition.z - pickup.group.position.z) * 0.025) * dt;
      if (distance <= LOOT_PICKUP_RADIUS && distance > 1e-4) {
        if (corridor) toPlayer.z *= 0.42;
        pickup.velocity.addScaledVector(toPlayer.normalize(), (24 + Math.max(0, LOOT_PICKUP_RADIUS - distance) * 4.2) * dt);
        pickup.velocity.clampLength(0, corridor ? 68 : 104);
        pickup.baseY += pickup.velocity.y * dt;
      } else {
        pickup.velocity.multiplyScalar(Math.exp(-3.2 * dt));
      }
      pickup.group.position.addScaledVector(pickup.velocity, dt);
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
