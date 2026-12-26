/** @module i18n/en
 * @purpose English translation table for the SKYFIRE interface.
 * @owns en.
 * @depends i18n/types
 * @invariants Matches every key in TranslationTable.
 * @failureModes Missing keys are caught at compile time.
 */
import type { TranslationTable } from './types';

export const en: TranslationTable = {
  languageName: 'English',
  takeOff: 'TAKE OFF',
  missions: 'MISSIONS',
  difficulty: 'DIFFICULTY',
  flightKit: 'FLIGHT KIT',
  backToHangar: 'BACK TO HANGAR',
  resume: 'RESUME',
  flyAgain: 'FLY AGAIN',
  paused: 'PAUSED',
  raidComplete: 'RAID COMPLETE',
  shotDown: 'SHOT DOWN',
  returnToHangar: 'RETURN TO HANGAR',
  sensitivity: 'Sensitivity',
  fire: 'Fire',
  special: 'Special',
  swap: 'SWAP',
  pursue: 'PURSUE',
  roll: 'ROLL',
  boost: 'BOOST',
  languageToggleLabel: 'Change language',
  fpsToggleLabel: 'Toggle FPS display',
  credits: 'Project credits',
  creditsTitle: 'PROJECT CREDITS',
  creditOrigin: 'Original project shared by',
  creditDevelopment: 'Further development by',
  viewSourcePost: 'View the original post on X ↗',
  close: 'CLOSE',
  settings: 'Settings',
  settingsTitle: 'SETTINGS',
  audio: 'AUDIO',
  masterVolume: 'Master volume',
  musicVolume: 'Music',
  sfxVolume: 'Sound effects',
  ambienceVolume: 'Ambience',
  settingsLanguage: 'Language',
  graphicsQuality: 'Graphics quality',
  settingsSensitivity: 'Control sensitivity',
  reduceEffects: 'Reduce motion and visual effects',
};
