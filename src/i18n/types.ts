/**
 * @module i18n/types
 * @purpose Khai báo locale và tập khóa bản dịch được hỗ trợ trong UI.
 * @owns Locale, TranslationKey, TranslationTable.
 * @depends none
 *
 * @invariants Mỗi locale phải cung cấp chính xác mọi khóa trong TranslationTable.
 * @failureModes Thiếu khóa sẽ bị TypeScript và kiểm tra khởi tạo bắt lỗi.
 */

export type Locale = 'vi' | 'en';

export interface TranslationTable {
  languageName: string;
  takeOff: string;
  missions: string;
  difficulty: string;
  flightKit: string;
  backToHangar: string;
  resume: string;
  flyAgain: string;
  paused: string;
  missionComplete: string;
  missionFailed: string;
  shotDown: string;
  returnToHangar: string;
  sensitivity: string;
  fire: string;
  special: string;
  swap: string;
  pursue: string;
  roll: string;
  boost: string;
  languageToggleLabel: string;
  fpsToggleLabel: string;
  credits: string;
  creditsTitle: string;
  creditOrigin: string;
  creditOriginalBy: string;
  creditDevelopment: string;
  creditDeveloperBy: string;
  creditLibraries: string;
  viewSourcePost: string;
  viewFullLicenses: string;
  licensesTitle: string;
  close: string;
  settings: string;
  settingsTitle: string;
  settingsControls: string;
  audio: string;
  masterVolume: string;
  musicVolume: string;
  sfxVolume: string;
  ambienceVolume: string;
  settingsLanguage: string;
  graphicsQuality: string;
  settingsSensitivity: string;
  reduceEffects: string;
  sensitivitySoft: string;
  sensitivityBalanced: string;
  sensitivityQuick: string;
}

export type TranslationKey = keyof TranslationTable;
