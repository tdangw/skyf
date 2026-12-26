/**
 * @module systems/CorridorFlight
 * @purpose Giới hạn điều khiển ngang/dọc và tính tiến độ đường bay của mode corridor.
 * @owns CORRIDOR_FLIGHT, moveCorridorAxes, getCorridorProgress.
 * @depends core/assert
 *
 * @invariants X/Y luôn nằm trong hành lang; tiến độ luôn trong [0, 1].
 * @failureModes Giá trị đầu vào không hữu hạn bị chặn bằng invariant trong dev.
 * @pre Điều khiển đã chuẩn hóa trong [-1, 1], dt tính bằng giây.
 * @post Trả về vị trí X/Y mới và phần tiến độ tới Boss.
 * @expectedState Máy bay tự tiến theo -Z; người chơi chỉ né trên X/Y.
 */
import { assertInvariant } from '../core/assert';
import { clamp } from '../core/math';

export const CORRIDOR_FLIGHT = {
  halfWidth: 112,
  floorY: 24,
  ceilingY: 156,
  lateralSpeed: 71,
  verticalSpeed: 58,
  distanceToBoss: 3600,
} as const;

export function moveCorridorAxes(x: number, y: number, horizontal: number, vertical: number, dt: number) {
  assertInvariant([x, y, horizontal, vertical, dt].every(Number.isFinite), 'CorridorFlight.moveCorridorAxes', 'inputs must be finite');
  assertInvariant(dt >= 0, 'CorridorFlight.moveCorridorAxes', 'dt must be nonnegative');
  return {
    x: clamp(x + clamp(horizontal, -1, 1) * CORRIDOR_FLIGHT.lateralSpeed * dt, -CORRIDOR_FLIGHT.halfWidth, CORRIDOR_FLIGHT.halfWidth),
    y: clamp(y + clamp(vertical, -1, 1) * CORRIDOR_FLIGHT.verticalSpeed * dt, CORRIDOR_FLIGHT.floorY, CORRIDOR_FLIGHT.ceilingY),
  };
}

export function getCorridorProgress(startZ: number, currentZ: number, distance = CORRIDOR_FLIGHT.distanceToBoss): number {
  assertInvariant([startZ, currentZ, distance].every(Number.isFinite) && distance > 0, 'CorridorFlight.getCorridorProgress', 'Z positions must be finite and distance positive');
  return clamp((startZ - currentZ) / distance);
}

export function corridorSpawnPosition(playerX: number, playerY: number, playerZ: number, index: number, side: -1 | 1) {
  assertInvariant([playerX, playerY, playerZ, index].every(Number.isFinite) && index >= 0, 'CorridorFlight.corridorSpawnPosition', 'position and index must be finite');
  const lanes = [-48, 48, -86, 86, -18, 18];
  const heights = [-14, 14, -28, 28, 2, 20];
  return {
    x: clamp(playerX + lanes[index % lanes.length] * side, -CORRIDOR_FLIGHT.halfWidth + 12, CORRIDOR_FLIGHT.halfWidth - 12),
    y: clamp(playerY + heights[index % heights.length], CORRIDOR_FLIGHT.floorY + 8, CORRIDOR_FLIGHT.ceilingY - 8),
    z: playerZ - (230 + index * 42),
  };
}

export function isCorridorEnemyAhead(playerZ: number, enemyZ: number, safetyGap = 36): boolean {
  assertInvariant([playerZ, enemyZ, safetyGap].every(Number.isFinite) && safetyGap > 0, 'CorridorFlight.isCorridorEnemyAhead', 'positions must be finite and gap positive');
  return enemyZ <= playerZ - safetyGap;
}

export function selectCorridorApproachers(
  playerZ: number,
  enemies: readonly { id: number; z: number; alive: boolean }[],
  maxApproachers = 2,
  approachRange = 170,
): number[] {
  assertInvariant(Number.isFinite(playerZ) && Number.isSafeInteger(maxApproachers) && maxApproachers >= 0, 'CorridorFlight.selectCorridorApproachers', 'player Z and quota must be valid');
  return enemies
    .filter((enemy) => enemy.alive && Number.isFinite(enemy.z) && playerZ - enemy.z >= 36 && playerZ - enemy.z <= approachRange)
    .sort((a, b) => (playerZ - a.z) - (playerZ - b.z) || a.id - b.id)
    .slice(0, maxApproachers)
    .map((enemy) => enemy.id);
}
