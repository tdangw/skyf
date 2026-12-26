/**
 * @module audio/AudioManifest
 * @purpose Định nghĩa toàn bộ `SoundId` của game và chiến lược fallback an toàn khi thiếu file âm thanh rời.
 * @owns AudioBus, SoundId, SoundManifestEntry, AUDIO_MANIFEST, AUDIO_LOADER_POLICY.
 * @depends none
 *
 * @invariants
 * - Thiếu file audio KHÔNG BAO GIỜ được chặn khởi động game hoặc làm treo vòng lặp.
 * - Mỗi đường dẫn lỗi chỉ thử tải tối đa `MAX_LOAD_RETRIES` lần rồi cache vào `missingCache`.
 * - Khi build offline (`singlefile`), hệ thống ưu tiên fallback synth/silent ngay lập tức.
 *
 * @failureModes
 * - Nếu gọi fetch lặp vô hạn cho file chưa có sẽ gây lag mạng và spam Console.
 */

export type AudioBus = 'master' | 'bgm' | 'sfx' | 'ui';

export type SoundId =
  | 'gun_jackal'
  | 'gun_yellowjacket'
  | 'gun_irontusk'
  | 'special_swarm'
  | 'special_tesla'
  | 'special_flame'
  | 'special_harpoon'
  | 'fx_explosion'
  | 'fx_snap'
  | 'fx_alarm'
  | 'fx_flyby'
  | 'fx_pickup_loot'
  | 'fx_level_up'
  | 'fx_graze'
  | 'ui_click'
  | 'ui_forge_success'
  | 'ui_forge_fail'
  | 'ui_item_break'
  | 'skill_emp'
  | 'skill_aegis'
  | 'skill_repair'
  | 'bgm_hangar'
  | 'bgm_battle'
  | 'bgm_boss'
  | 'bgm_victory'
  | 'bgm_defeat';

export interface SoundManifestEntry {
  id: SoundId;
  bus: AudioBus;
  /** Đường dẫn tương đối tới file âm thanh rời (tùy chọn bổ sung sau). */
  externalUrl?: string;
  /** Chiến lược dự phòng bắt buộc khi thiếu file hoặc lỗi tải. */
  fallback: 'synth' | 'silent';
  loop?: boolean;
  defaultVolume: number;
}

export const AUDIO_LOADER_POLICY = {
  /** Timeout ngắn để không bao giờ treo khi mạng chậm hoặc thiếu file. */
  FETCH_TIMEOUT_MS: 2500,
  /** Chỉ thử 1 lần mỗi phiên, lỗi là đưa vào missingCache. */
  MAX_LOAD_RETRIES: 1,
} as const;

export const AUDIO_MANIFEST: Readonly<Record<SoundId, SoundManifestEntry>> = {
  gun_jackal: { id: 'gun_jackal', bus: 'sfx', externalUrl: '/assets/audio/sfx/gun_jackal.ogg', fallback: 'synth', defaultVolume: 0.9 },
  gun_yellowjacket: { id: 'gun_yellowjacket', bus: 'sfx', externalUrl: '/assets/audio/sfx/gun_yellowjacket.ogg', fallback: 'synth', defaultVolume: 0.85 },
  gun_irontusk: { id: 'gun_irontusk', bus: 'sfx', externalUrl: '/assets/audio/sfx/gun_irontusk.ogg', fallback: 'synth', defaultVolume: 0.95 },
  special_swarm: { id: 'special_swarm', bus: 'sfx', externalUrl: '/assets/audio/sfx/special_swarm.ogg', fallback: 'synth', defaultVolume: 0.9 },
  special_tesla: { id: 'special_tesla', bus: 'sfx', externalUrl: '/assets/audio/sfx/special_tesla.ogg', fallback: 'synth', defaultVolume: 0.9 },
  special_flame: { id: 'special_flame', bus: 'sfx', externalUrl: '/assets/audio/sfx/special_flame.ogg', fallback: 'synth', defaultVolume: 0.85 },
  special_harpoon: { id: 'special_harpoon', bus: 'sfx', externalUrl: '/assets/audio/sfx/special_harpoon.ogg', fallback: 'synth', defaultVolume: 0.88 },
  fx_explosion: { id: 'fx_explosion', bus: 'sfx', externalUrl: '/assets/audio/sfx/fx_explosion.ogg', fallback: 'synth', defaultVolume: 0.95 },
  fx_snap: { id: 'fx_snap', bus: 'sfx', externalUrl: '/assets/audio/sfx/fx_snap.ogg', fallback: 'synth', defaultVolume: 0.8 },
  fx_alarm: { id: 'fx_alarm', bus: 'sfx', externalUrl: '/assets/audio/sfx/fx_alarm.ogg', fallback: 'synth', defaultVolume: 0.6 },
  fx_flyby: { id: 'fx_flyby', bus: 'sfx', externalUrl: '/assets/audio/sfx/fx_flyby.ogg', fallback: 'synth', defaultVolume: 0.65 },
  fx_pickup_loot: { id: 'fx_pickup_loot', bus: 'sfx', externalUrl: '/assets/audio/sfx/pickup_loot.ogg', fallback: 'synth', defaultVolume: 0.7 },
  fx_level_up: { id: 'fx_level_up', bus: 'ui', externalUrl: '/assets/audio/sfx/level_up.ogg', fallback: 'synth', defaultVolume: 0.85 },
  fx_graze: { id: 'fx_graze', bus: 'sfx', externalUrl: '/assets/audio/sfx/graze.ogg', fallback: 'synth', defaultVolume: 0.75 },
  ui_click: { id: 'ui_click', bus: 'ui', externalUrl: '/assets/audio/sfx/ui_click.ogg', fallback: 'synth', defaultVolume: 0.5 },
  ui_forge_success: { id: 'ui_forge_success', bus: 'ui', externalUrl: '/assets/audio/sfx/forge_success.ogg', fallback: 'synth', defaultVolume: 0.85 },
  ui_forge_fail: { id: 'ui_forge_fail', bus: 'ui', externalUrl: '/assets/audio/sfx/forge_fail.ogg', fallback: 'synth', defaultVolume: 0.8 },
  ui_item_break: { id: 'ui_item_break', bus: 'sfx', externalUrl: '/assets/audio/sfx/item_break.ogg', fallback: 'synth', defaultVolume: 0.9 },
  skill_emp: { id: 'skill_emp', bus: 'sfx', externalUrl: '/assets/audio/sfx/skill_emp.ogg', fallback: 'synth', defaultVolume: 0.9 },
  skill_aegis: { id: 'skill_aegis', bus: 'sfx', externalUrl: '/assets/audio/sfx/skill_aegis.ogg', fallback: 'synth', defaultVolume: 0.8 },
  skill_repair: { id: 'skill_repair', bus: 'sfx', externalUrl: '/assets/audio/sfx/skill_repair.ogg', fallback: 'synth', defaultVolume: 0.8 },
  bgm_hangar: { id: 'bgm_hangar', bus: 'bgm', externalUrl: '/assets/audio/bgm/hangar.ogg', fallback: 'silent', loop: true, defaultVolume: 0.45 },
  bgm_battle: { id: 'bgm_battle', bus: 'bgm', externalUrl: '/assets/audio/bgm/battle.ogg', fallback: 'silent', loop: true, defaultVolume: 0.5 },
  bgm_boss: { id: 'bgm_boss', bus: 'bgm', externalUrl: '/assets/audio/bgm/boss.ogg', fallback: 'silent', loop: true, defaultVolume: 0.55 },
  bgm_victory: { id: 'bgm_victory', bus: 'bgm', externalUrl: '/assets/audio/bgm/victory.ogg', fallback: 'silent', loop: false, defaultVolume: 0.6 },
  bgm_defeat: { id: 'bgm_defeat', bus: 'bgm', externalUrl: '/assets/audio/bgm/defeat.ogg', fallback: 'silent', loop: false, defaultVolume: 0.55 },
};
