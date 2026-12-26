/**
 * @module core/math
 * @purpose Các hàm toán học thuần (không phụ thuộc Three.js) dùng chung cho mô phỏng, AI, Forge và test.
 * @owns clamp, mix, smoothstep, mod, damp, nearest, seededRng, effectiveEnhanceChance.
 * @depends core/assert
 * @source reference/index.html:440-448
 *
 * @invariants
 * - `clamp(x, l, h)` luôn trả về giá trị trong [l, h] với l <= h.
 * - `seededRng(seed)` phải xác định (deterministic) với cùng một seed đầu vào.
 * - `effectiveEnhanceChance(base, pity)` luôn nằm trong [0, 100].
 *
 * @failureModes
 * - Nếu `l > h` ở `clamp` hoặc `a === b` ở `smoothstep` sẽ gây hành vi sai hoặc NaN.
 */

import { assertInvariant, assertRange } from './assert';

export const PI = Math.PI;
export const TAU = Math.PI * 2;

export function clamp(x: number, low = 0, high = 1): number {
  assertInvariant(low <= high, 'core/math.clamp', `low (${low}) > high (${high})`);
  return Math.min(high, Math.max(low, x));
}

export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  assertInvariant(edge0 !== edge1, 'core/math.smoothstep', 'edge0 and edge1 must differ');
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function mod(n: number, m: number): number {
  assertInvariant(m !== 0, 'core/math.mod', 'modulus must be non-zero');
  return ((n % m) + m) % m;
}

export function damp(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * dt);
}

export function nearest(n: number, m: number): number {
  return mod(n + m / 2, m) - m / 2;
}

/**
 * Bộ sinh số giả ngẫu nhiên tất định (LCG 32-bit, giống hệt bản gốc).
 * @expectedState Mỗi lần gọi trả về số thực trong [0, 1).
 */
export function seededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Tính tỉ lệ thành công cường hóa thực tế có cộng dồn Pity dùng chung toàn Lò rèn.
 * @pre  0 <= baseChance <= 100 và 0 <= pityBonus <= 100
 * @post Trả về số nguyên/thực trong [0, 100]; khi đạt 100 bắt buộc đảm bảo thành công.
 * @expectedState Ví dụ: base=80, pity=19 -> 99; base=80, pity=20 -> 100.
 */
export function effectiveEnhanceChance(baseChance: number, pityBonus: number): number {
  assertRange(baseChance, 0, 100, 'core/math.effectiveEnhanceChance', 'baseChance');
  assertRange(pityBonus, 0, 100, 'core/math.effectiveEnhanceChance', 'pityBonus');
  return Math.min(100, baseChance + pityBonus);
}
