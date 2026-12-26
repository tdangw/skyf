/**
 * @module core/SaveManager
 * @purpose Đọc/ghi an toàn bản lưu `localStorage`, tương thích ngược 3 key gốc và chuẩn bị schema v2 + CloudSyncAdapter.
 * @owns countStars, totalStars, createDefaultSaveV2, loadSaveData, persistSaveData, noopCloudSync.
 * @depends core/constants, config/missions, config/difficulties, types/game
 * @source reference/index.html:3883-3888, 5705-5728
 *
 * @invariants
 * - KHÔNG BAO GIỜ crash khi `localStorage` bị tắt, đầy bộ nhớ, hoặc JSON lỗi (bắt try/catch an toàn).
 * - `legacyRecords[id].bits` luôn nằm trong [0..7] -> số sao mỗi mission/difficulty trong [0..3].
 * - `profile.forge.pityBonus` luôn nằm trong [0..100].
 * - Khi khởi đầu mới (`createDefaultSaveV2`), `profile.inventory` rỗng và `profile.equipped` rỗng
 *   (tất cả 9 ô đều dùng bộ phận Mặc định vô hạn độ bền).
 *
 * @failureModes
 * - Nếu ghi đè JSON hỏng mà không validate field số nguyên dương -> tổng sao hoặc độ nhạy có thể NaN.
 */

import { LEGACY_SAVE_KEYS, SIM_CONSTANTS } from './constants';
import { MISSION_CONTRACTS } from '../config/missions';
import { DIFFICULTY_LEVELS } from '../config/difficulties';
import { clamp } from './math';
import type { CloudSyncAdapter, LegacyMissionRecord, SaveDataV2 } from '../types/game';

export const SAVE_V2_KEY = 'sky-raiders-save-v2';

function isNonNegativeSafeInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
}

/**
 * Đếm số sao (0..3) từ bitmask 3 bit gốc.
 */
export function countStars(bits: number): number {
  return (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
}

/**
 * Tính tổng số sao trên toàn bộ bản ghi mission gốc (tối đa 36).
 */
export function totalStars(records: Readonly<Record<string, LegacyMissionRecord>>): number {
  const sum = Object.values(records).reduce((acc, rec) => acc + countStars(rec.bits), 0);
  return Math.min(SIM_CONSTANTS.LEGACY_MAX_STARS, sum);
}

/**
 * Tạo bản lưu mặc định `schemaVersion: 2` (khởi đầu: 0 đồ lắp thêm, mọi ô là Mặc định vô hạn độ bền).
 */
export function createDefaultSaveV2(): SaveDataV2 {
  return {
    schemaVersion: 2,
    locale: 'vi',
    legacyRecords: {},
    sensitivity: 1,
    muted: false,
    skyModeIndex: 0,
    profile: {
      level: 1,
      exp: 0,
      skillPoints: 0,
      gold: 0,
      crystals: 0,
      materials: {},
      consumables: {
        cons_hp_kit: 0,
        cons_mp_cell: 0,
        cons_coolant: 0,
      },
      blueprints: [],
      unlockedSkills: {},
      inventory: [],
      equipped: {},
      forge: {
        pityBonus: 0,
        totalAttempts: 0,
        totalSuccesses: 0,
      },
    },
  };
}

/**
 * Làm sạch bản ghi mission gốc từ JSON bất kỳ.
 */
function sanitizeLegacyRecords(raw: unknown): Record<string, LegacyMissionRecord> {
  const out: Record<string, LegacyMissionRecord> = {};
  if (!raw || typeof raw !== 'object') return out;
  const map = raw as Record<string, Partial<LegacyMissionRecord>>;

  for (let i = 0; i < MISSION_CONTRACTS.length; i++) {
    for (let j = 0; j < DIFFICULTY_LEVELS.length; j++) {
      const id = `${i}-${j}`;
      const r = map[id];
      if (
        r &&
        isNonNegativeSafeInt(r.bits) &&
        isNonNegativeSafeInt(r.best) &&
        isNonNegativeSafeInt(r.time) &&
        isNonNegativeSafeInt(r.wins) &&
        r.bits <= 7
      ) {
        out[id] = { bits: r.bits, best: r.best, time: r.time, wins: r.wins };
      }
    }
  }
  return out;
}

/**
 * Đọc bản lưu v2; nếu chưa có thì tự động migrate dữ liệu từ 3 key gốc của `reference/index.html`.
 */
export function loadSaveData(storage: Storage | undefined = safeLocalStorage()): SaveDataV2 {
  const base = createDefaultSaveV2();
  if (!storage) return base;

  try {
    const rawV2 = storage.getItem(SAVE_V2_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<SaveDataV2>;
      if (parsed && parsed.schemaVersion === 2 && parsed.profile) {
        return {
          ...base,
          locale: parsed.locale === 'en' ? 'en' : 'vi',
          legacyRecords: sanitizeLegacyRecords(parsed.legacyRecords),
          sensitivity: parsed.sensitivity === 0 || parsed.sensitivity === 1 || parsed.sensitivity === 2 ? parsed.sensitivity : 1,
          muted: Boolean(parsed.muted),
          skyModeIndex: isNonNegativeSafeInt(parsed.skyModeIndex) ? parsed.skyModeIndex % 5 : 0,
          profile: {
            ...base.profile,
            ...parsed.profile,
            level: Math.max(1, isNonNegativeSafeInt(parsed.profile.level) ? parsed.profile.level : 1),
            exp: isNonNegativeSafeInt(parsed.profile.exp) ? parsed.profile.exp : 0,
            skillPoints: isNonNegativeSafeInt(parsed.profile.skillPoints) ? parsed.profile.skillPoints : 0,
            gold: isNonNegativeSafeInt(parsed.profile.gold) ? parsed.profile.gold : 0,
            crystals: isNonNegativeSafeInt(parsed.profile.crystals) ? parsed.profile.crystals : 0,
            inventory: Array.isArray(parsed.profile.inventory) ? parsed.profile.inventory : [],
            equipped: parsed.profile.equipped && typeof parsed.profile.equipped === 'object' ? parsed.profile.equipped : {},
            forge: {
              pityBonus: clamp(Number(parsed.profile.forge?.pityBonus ?? 0), 0, 100),
              totalAttempts: isNonNegativeSafeInt(parsed.profile.forge?.totalAttempts) ? parsed.profile.forge.totalAttempts : 0,
              totalSuccesses: isNonNegativeSafeInt(parsed.profile.forge?.totalSuccesses) ? parsed.profile.forge.totalSuccesses : 0,
            },
          },
        };
      }
    }

    // Fallback migrate từ 3 key gốc
    const rawOps = storage.getItem(LEGACY_SAVE_KEYS.operations);
    if (rawOps) {
      const parsedOps = JSON.parse(rawOps) as { records?: unknown };
      base.legacyRecords = sanitizeLegacyRecords(parsedOps?.records);
    }
    const rawHandling = storage.getItem(LEGACY_SAVE_KEYS.handling);
    if (rawHandling === '0' || rawHandling === '1' || rawHandling === '2') {
      base.sensitivity = Number(rawHandling) as 0 | 1 | 2;
    }
  } catch {
    return base;
  }

  return base;
}

/**
 * Lưu bản ghi v2 (trả về true nếu thành công, false nếu trình duyệt chặn/đầy bộ nhớ).
 */
export function persistSaveData(
  data: SaveDataV2,
  storage: Storage | undefined = safeLocalStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_V2_KEY, JSON.stringify(data));
    storage.setItem(LEGACY_SAVE_KEYS.handling, String(data.sensitivity));
    return true;
  } catch {
    return false;
  }
}

function safeLocalStorage(): Storage | undefined {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Adapter đồng bộ đám mây mặc định (chưa bật Firebase — sẽ nối ở mốc M5.4).
 */
export const noopCloudSync: CloudSyncAdapter = {
  enabled: false,
  async pull() {
    return null;
  },
  async push() {
    // No-op until Firebase Auth/Firestore is configured.
  },
};
