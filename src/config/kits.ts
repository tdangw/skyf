/**
 * @module config/kits
 * @purpose Khai báo 4 bộ Flight Kit mở khóa theo tổng số sao (0, 2, 5, 9).
 * @owns FlightKitDef, FLIGHT_KITS.
 * @depends none
 * @source reference/index.html:5699-5704
 *
 * @invariants
 * - `cost` tăng dần nghiêm ngặt: STOCK(0) < TURBO(2) < GYRO(5) < RACK(9).
 */

export interface FlightKitDef {
  id: 0 | 1 | 2 | 3;
  name: 'STOCK' | 'TURBO' | 'GYRO' | 'RACK';
  costStars: number;
  tip: string;
}

export const FLIGHT_KITS: readonly [FlightKitDef, FlightKitDef, FlightKitDef, FlightKitDef] = [
  { id: 0, name: 'STOCK', costStars: 0, tip: 'Standard flight kit' },
  { id: 1, name: 'TURBO', costStars: 2, tip: 'Boost recharges 40% faster' },
  { id: 2, name: 'GYRO', costStars: 5, tip: 'Roll cooldown reduced by 25%' },
  { id: 3, name: 'RACK', costStars: 9, tip: 'Special weapons reload 18% faster' },
];
