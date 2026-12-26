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
