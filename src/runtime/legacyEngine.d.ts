import type * as THREE_NS from 'three';
import type { Locale } from '../i18n/types';
import type { LootReward } from '../systems/LootSystem';

export interface MountRuntimeOptions {
  THREE: typeof THREE_NS;
  cloudTextureUrl: string;
  thirdPartyLicenses: string;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onLootCollected: (reward: LootReward) => void;
}

/**
 * Khởi chạy runtime đầy đủ của SKYFIRE (được tách từ `reference/index.html`).
 * @expectedState Khởi tạo WebGLRenderer, Hangar 3D, AudioEngine, Input, 4 Mission và vòng lặp `requestAnimationFrame`.
 */
export function mountSkyRaidersRuntime(options: MountRuntimeOptions): Promise<void>;
