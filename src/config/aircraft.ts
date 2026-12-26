/**
 * @module config/aircraft
 * @purpose Khai báo 3 máy bay gốc (Red Jackal, Yellowjacket, Iron Tusk) với chỉ số khớp 100% bản gốc.
 * @owns AircraftDef, AIRCRAFT_ROSTER, AIRCRAFT_BY_ID.
 * @depends none
 * @source reference/index.html:1557-1561
 *
 * @invariants
 * - `armor`, `speed`, `turn`, `shotInterval`, `dmg`, `heatPerShot` luôn > 0 và hữu hạn.
 * - Index `legacyIndex` giữ đúng thứ tự 0..2 để khớp `model` & audio bank gốc.
 *
 * @failureModes
 * - Thay đổi `legacyIndex` sẽ làm lệch hình dáng 3D và âm thanh bắn của máy bay.
 */

export interface AircraftDef {
  id: 'red_jackal' | 'yellowjacket' | 'iron_tusk';
  legacyIndex: 0 | 1 | 2;
  name: string;
  gunLabel: string;
  paint: number;
  trim: number;
  armor: number;
  speed: number;
  turn: number;
  /** Khoảng cách giữa 2 phát bắn (giây). */
  shotInterval: number;
  dmg: number;
  heatPerShot: number;
  /** Mã model/wing kit gốc. */
  kit: number;
  /** Khóa tham chiếu trong `ASSET_MANIFEST` / `ModelRegistry`. */
  visualKey: string;
  soundId: 'gun_jackal' | 'gun_yellowjacket' | 'gun_irontusk';
}

export const AIRCRAFT_ROSTER: readonly AircraftDef[] = [
  {
    id: 'red_jackal',
    legacyIndex: 0,
    name: 'Red Jackal',
    gunLabel: 'Twin rattlers',
    paint: 0xf22c13,
    trim: 0xffbf17,
    armor: 110,
    speed: 66,
    turn: 1.59,
    shotInterval: 0.086,
    dmg: 9,
    heatPerShot: 4.35,
    kit: 0,
    visualKey: 'model_plane_jackal',
    soundId: 'gun_jackal',
  },
  {
    id: 'yellowjacket',
    legacyIndex: 1,
    name: 'Yellowjacket',
    gunLabel: 'Six-barrel gatling',
    paint: 0xffb908,
    trim: 0xf13915,
    armor: 84,
    speed: 79,
    turn: 1.87,
    shotInterval: 0.052,
    dmg: 6,
    heatPerShot: 2.77,
    kit: 3,
    visualKey: 'model_plane_yellowjacket',
    soundId: 'gun_yellowjacket',
  },
  {
    id: 'iron_tusk',
    legacyIndex: 2,
    name: 'Iron Tusk',
    gunLabel: 'Twin cannons',
    paint: 0x00b9b2,
    trim: 0xff811a,
    armor: 152,
    speed: 57,
    turn: 1.38,
    shotInterval: 0.294,
    dmg: 19,
    heatPerShot: 13,
    kit: 5,
    visualKey: 'model_plane_irontusk',
    soundId: 'gun_irontusk',
  },
];

export const AIRCRAFT_BY_ID: Readonly<Record<AircraftDef['id'], AircraftDef>> = {
  red_jackal: AIRCRAFT_ROSTER[0],
  yellowjacket: AIRCRAFT_ROSTER[1],
  iron_tusk: AIRCRAFT_ROSTER[2],
};
