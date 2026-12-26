/**
 * @module tests/dataIntegrity.test
 * @purpose Tự động kiểm chứng tính toàn vẹn dữ liệu, ID bất biến, bất biến Forge Pity +1% và EventBus.
 */

import { describe, expect, it } from 'vitest';
import { MATERIAL_DEFS, MATERIAL_LIST } from '../config/materials';
import { ASSET_MANIFEST } from '../config/assetManifest';
import { AUDIO_MANIFEST, AUDIO_LOADER_POLICY } from '../audio/AudioManifest';
import { FORGE_RULES, SIM_CONSTANTS } from '../core/constants';
import { clamp, effectiveEnhanceChance, seededRng } from '../core/math';
import { TypedEventBus } from '../core/EventBus';
import { en } from '../i18n/en';
import { vi } from '../i18n/vi';
import { getLocale, setLocale, t, translateText } from '../i18n';

describe('Core Constants & Math Invariants', () => {
  it('enforces max simulation substep <= 1/90s', () => {
    expect(SIM_CONSTANTS.MAX_SIM_SUBSTEP_SEC).toBeLessThanOrEqual(1 / 90);
  });

  it('produces deterministic sequences for seededRng', () => {
    const a = seededRng(613);
    const b = seededRng(613);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('clamps values strictly into [low, high]', () => {
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(15, 0, 10)).toBe(10);
    expect(clamp(4, 0, 10)).toBe(4);
  });

  it('computes shared Forge Pity (+1% per fail, guaranteed at 100%)', () => {
    expect(FORGE_RULES.PITY_STEP_PERCENT).toBe(1);
    expect(effectiveEnhanceChance(80, 0)).toBe(80);
    expect(effectiveEnhanceChance(80, 19)).toBe(99);
    expect(effectiveEnhanceChance(80, 20)).toBe(100);
    expect(effectiveEnhanceChance(80, 50)).toBe(100);
  });
});

describe('Data Integrity (Materials, Assets, Audio)', () => {
  it('keeps Vietnamese and English translation keys complete and in sync', () => {
    expect(Object.keys(vi).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(vi) as Array<keyof typeof vi>) {
      expect(vi[key].trim().length).toBeGreaterThan(0);
      expect(en[key].trim().length).toBeGreaterThan(0);
    }
  });

  it('translates interface phrases while preserving proper names', () => {
    expect(translateText('WAVE 2   /   4 INBOUND', 'vi')).toBe('ĐỢT 2   /   4 ĐANG TỚI');
    expect(translateText('Protect the blue freighter. Shoot the bombers marked with a red diamond.', 'vi'))
      .toBe('Bảo vệ tàu hàng xanh. Bắn hạ oanh tạc cơ được đánh dấu hình thoi đỏ.');
    expect(translateText('SKY FREIGHT', 'vi')).toBe('SKY FREIGHT');
    expect(translateText('BLACK ACES', 'vi')).toBe('BLACK ACES');
    expect(translateText('METAL STORM', 'vi')).toBe('METAL STORM');
    expect(translateText('STORM', 'vi')).toBe('STORM');
    expect(translateText('TIME TRIAL', 'vi')).toBe('TIME TRIAL');
    expect(translateText('RAID', 'vi')).toBe('RAID');
    expect(translateText('BOUNTY', 'vi')).toBe('BOUNTY');
    expect(translateText('RAIDER', 'vi')).toBe('RAIDER');
    expect(translateText('ACE', 'vi')).toBe('ACE');
    expect(translateText('WAVE 2   /   4 INBOUND', 'en')).toBe('WAVE 2   /   4 INBOUND');
  });

  it('uses contextual translations for mission result headings', () => {
    const previousLocale = getLocale();
    try {
      setLocale('vi');
      expect(t('missionComplete')).toBe('NHIỆM VỤ HOÀN TẤT!');
      expect(t('missionFailed')).toBe('NHIỆM VỤ THẤT BẠI');
      expect(t('shotDown')).toBe('BỊ BẮN HẠ');

      setLocale('en');
      expect(t('missionComplete')).toBe('MISSION COMPLETE!');
      expect(t('missionFailed')).toBe('MISSION FAILED');
    } finally {
      setLocale(previousLocale);
    }
  });

  it('matches material dictionary keys with def.id and has valid tags/tiers', () => {
    const ids = new Set<string>();
    for (const [key, def] of Object.entries(MATERIAL_DEFS)) {
      expect(key).toBe(def.id);
      expect(ids.has(def.id)).toBe(false);
      ids.add(def.id);
      expect(def.tags.length).toBeGreaterThan(0);
      expect(def.tier).toBeGreaterThanOrEqual(1);
      expect(def.tier).toBeLessThanOrEqual(4);
    }
    expect(MATERIAL_LIST.length).toBe(ids.size);
  });

  it('has unique asset IDs and non-empty fallback descriptions', () => {
    const seen = new Set<string>();
    for (const entry of ASSET_MANIFEST) {
      expect(seen.has(entry.id)).toBe(false);
      seen.add(entry.id);
      expect(entry.targetPath.length).toBeGreaterThan(0);
      expect(entry.fallback.length).toBeGreaterThan(0);
    }
  });

  it('has valid audio manifest entries and bounded retry policy', () => {
    expect(AUDIO_LOADER_POLICY.FETCH_TIMEOUT_MS).toBeGreaterThan(0);
    expect(AUDIO_LOADER_POLICY.MAX_LOAD_RETRIES).toBe(1);
    for (const [key, entry] of Object.entries(AUDIO_MANIFEST)) {
      expect(key).toBe(entry.id);
      expect(entry.defaultVolume).toBeGreaterThanOrEqual(0);
      expect(entry.defaultVolume).toBeLessThanOrEqual(1);
      expect(['synth', 'silent']).toContain(entry.fallback);
    }
  });
});

describe('TypedEventBus', () => {
  it('delivers typed payloads and unsubscribes cleanly', () => {
    const bus = new TypedEventBus<{ ping: { count: number } }>();
    const received: number[] = [];
    const off = bus.on('ping', (p) => received.push(p.count));

    bus.emit('ping', { count: 1 });
    off();
    bus.emit('ping', { count: 2 });

    expect(received).toEqual([1]);
  });
});
