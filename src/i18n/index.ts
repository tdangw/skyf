/**
 * @module i18n/index
 * @purpose Cung cấp tra cứu bản dịch an toàn cho hai locale vi/en.
 * @owns t, TRANSLATIONS.
 * @depends i18n/types, i18n/vi, i18n/en, core/assert
 *
 * @invariants Hai bảng dịch có tập khóa bằng nhau.
 * @failureModes Khóa dịch bị thiếu sẽ ném lỗi trong dev và dùng tiếng Anh dự phòng ở production.
 * @pre key thuộc TranslationKey.
 * @post Trả về chuỗi của locale được chọn.
 * @expectedState Mọi key được khai báo có bản dịch ở cả hai locale.
 */
import { assertInvariant } from '../core/assert';
import { en } from './en';
import { vi } from './vi';
import type { Locale, TranslationKey, TranslationTable } from './types';

export type { Locale, TranslationKey } from './types';
export const TRANSLATIONS: Readonly<Record<Locale, TranslationTable>> = { vi, en };
let activeLocale: Locale = 'vi';

const viKeys = Object.keys(vi).sort();
const enKeys = Object.keys(en).sort();
assertInvariant(viKeys.join('|') === enKeys.join('|'), 'i18n', 'vi and en keys must match');

export function setLocale(locale: Locale): void {
  activeLocale = locale;
}

export function getLocale(): Locale {
  return activeLocale;
}

export function t(key: TranslationKey, params: Record<string, string | number> = {}): string {
  const template = TRANSLATIONS[activeLocale][key] ?? TRANSLATIONS.en[key];
  return template.replace(/\{([\w]+)\}/g, (token, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : token,
  );
}
