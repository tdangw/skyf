/**
 * @module main
 * @purpose Điểm khởi chạy ứng dụng SKYFIRE — Metal Storm.
 * @owns bootstrap flow, CSS import, Three.js r160 injection, cloud texture URL injection, error display.
 * @depends ui/styles/main.css, assets/textures/clouds.webp, three, runtime/legacyEngine
 *
 * @invariants
 * - Nạp `three@0.160.0` từ npm (KHÔNG còn bản copy minified trong HTML).
 * - Nạp `clouds.webp` qua Vite asset import để hoạt động trên cả Firebase Hosting lẫn bản offline single-file.
 * - Hiển thị lỗi rõ ràng trên `#startError` nếu WebGL không khả dụng.
 */

import * as THREE from 'three';
import './ui/styles/main.css';
import cloudTextureUrl from './assets/textures/clouds.webp';
import thirdPartyLicenses from './assets/fonts/OFL.txt?raw';
import brandLogoUrl from './assets/brand/skyfire-logo.svg?url';
import brandIconSvg from './assets/brand/skyfire-icon.svg?raw';
import { mountSkyRaidersRuntime } from './runtime/legacyEngine.js';
import { loadSaveData, persistSaveData } from './core/SaveManager';
import type { LootReward } from './systems/LootSystem';

const save = loadSaveData();
const brandIconUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(brandIconSvg)}`;
const logo = document.getElementById('logo');
if (logo instanceof HTMLImageElement) logo.src = brandLogoUrl;
const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
if (icon) icon.href = brandIconUrl;

void mountSkyRaidersRuntime({
  THREE,
  cloudTextureUrl,
  thirdPartyLicenses,
  locale: save.locale,
  onLocaleChange: (locale) => {
    save.locale = locale;
    persistSaveData(save);
  },
  onLootCollected: (reward: LootReward) => {
    save.profile.materials ??= {};
    save.profile.blueprints ??= [];
    if (reward.kind === 'exp') save.profile.exp += reward.amount;
    else if (reward.kind === 'gold') save.profile.gold += reward.amount;
    else if (reward.kind === 'shard') save.profile.materials.crystalShard = (save.profile.materials.crystalShard ?? 0) + reward.amount;
    else if (reward.kind === 'material' && reward.id) save.profile.materials[reward.id] = (save.profile.materials[reward.id] ?? 0) + reward.amount;
    else if (reward.kind === 'blueprint' && reward.id && !save.profile.blueprints.includes(reward.id)) save.profile.blueprints.push(reward.id);
    persistSaveData(save);
  },
}).catch((error: unknown) => {
  console.error(error);
  const el = document.getElementById('startError');
  if (el) {
    el.hidden = false;
    el.textContent =
      'Unable to start SKYFIRE. Please check that WebGL is enabled. ' +
      (error instanceof Error ? error.message : String(error));
  }
});
