/**
 * @module types/game
 * @purpose Định nghĩa các hợp đồng kiểu dữ liệu lõi cho vòng lặp game, nhiệm vụ ghép nối, Boss 3 cấp, kỹ năng và Save v2.
 * @owns GamePhase, SkyMode, DifficultyId, EnemyTier, EnemyRole, ObjectiveDef, BossPhaseDef, SkillDef, CloudSyncAdapter, SaveDataV2.
 * @depends types/items
 *
 * @invariants
 * - `SaveDataV2.schemaVersion` luôn >= 2 và giữ nguyên bản sao dữ liệu cũ khi migrate từ 3 key gốc.
 * - `BossPhaseDef.hpThresholdRatio` giảm dần nghiêm ngặt trong (0, 1].
 * - `ObjectiveDef` là discriminated union theo trường `kind` để TypeScript kiểm tra đủ mọi nhánh.
 *
 * @failureModes
 * - Thêm loại `ObjectiveDef` mới mà quên xử lý ở `ObjectiveEngine` sẽ bị bắt ngay bởi TypeScript exhaustive check.
 */

import type { ConsumableId, ForgeState, ItemInstance, PartSlot } from './items';
import type { Locale } from '../i18n/types';

export type GamePhase = 'title' | 'launch' | 'battle' | 'pause' | 'win' | 'lost';

export type SkyMode = 'AUTO SKY' | 'SUNSET' | 'STORM' | 'NIGHT' | 'DAY';
export type FlightMode = 'arena' | 'corridor';

export type DifficultyId = 0 | 1 | 2; // 0: Rookie, 1: Raider, 2: Ace

export type EnemyTier = 'minion' | 'elite' | 'miniboss' | 'boss' | 'megaboss';

export type EnemyRole =
  | 'hunter'
  | 'bomber'
  | 'rammer'
  | 'ace'
  | 'flak_turret'
  | 'shielder'
  | 'sniper'
  | 'minelayer'
  | 'repair_blimp'
  | 'swarm_locust'
  | 'heavy_gunship';

export type ObjectiveDef =
  | { id: string; kind: 'eliminate'; label: string; targetCount: number; filterRole?: EnemyRole }
  | { id: string; kind: 'collect_item'; label: string; materialId: string; targetCount: number }
  | { id: string; kind: 'upgrade_gear'; label: string; targetEnhanceLevel: number; slot?: PartSlot }
  | { id: string; kind: 'destroy_structure'; label: string; structureKind: string; targetCount: number }
  | { id: string; kind: 'defeat_boss'; label: string; bossId: string; bossTier: 'miniboss' | 'boss' | 'megaboss' }
  | { id: string; kind: 'escort'; label: string; durationSec: number; minHullRatio: number }
  | { id: string; kind: 'gate_race'; label: string; gateCount: number }
  | { id: string; kind: 'reach_zone'; label: string; zoneId: string; holdSec: number }
  | { id: string; kind: 'survive_time'; label: string; durationSec: number };

export interface BossPhaseDef {
  phaseIndex: number;
  label: string;
  /** Ngưỡng HP (tỉ lệ 0..1) kích hoạt phase này. */
  hpThresholdRatio: number;
  telegraphSec: number;
  attackPatternId: string;
  weakpointIds: readonly string[];
  interruptibleBy: readonly ('emp' | 'tesla' | 'harpoon')[];
}

export interface SkillDef {
  id: string;
  name: string;
  kind: 'active' | 'passive';
  branch?: 'striker' | 'ironclad' | 'tinkerer';
  mpCost: number;
  cooldownSec: number;
  maxRank: number;
  description: string;
}

export interface LegacyMissionRecord {
  bits: number;
  best: number;
  time: number;
  wins: number;
}

export interface SaveDataV2 {
  schemaVersion: 2;
  locale: Locale;
  /** Bản ghi gốc của 4 mission × 3 độ khó (tương thích `sky-raiders-metal-storm-operations-v1`). */
  legacyRecords: Record<string, LegacyMissionRecord>;
  sensitivity: 0 | 1 | 2;
  muted: boolean;
  skyModeIndex: number;
  profile: {
    level: number;
    exp: number;
    skillPoints: number;
    gold: number;
    crystals: number;
    materials: Record<string, number>;
    consumables: Record<ConsumableId, number>;
    blueprints: string[];
    unlockedSkills: Record<string, number>;
    inventory: ItemInstance[];
    /** Ô không có uid -> tự động dùng đồ Mặc định (Stock, vô hạn độ bền). */
    equipped: Partial<Record<PartSlot, string>>;
    forge: ForgeState;
  };
}

/**
 * Giao diện adapter rỗng để sau này nối Firebase Auth / Firestore mà không sửa SaveManager.
 */
export interface CloudSyncAdapter {
  readonly enabled: boolean;
  pull(): Promise<SaveDataV2 | null>;
  push(data: SaveDataV2): Promise<void>;
}
