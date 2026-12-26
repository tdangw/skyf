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
  missionComplete: 'MISSION COMPLETE!',
  missionFailed: 'MISSION FAILED',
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
  credits: 'Credits',
  creditsTitle: 'CREDITS',
  creditOrigin: 'ORIGINAL CONCEPT / PROTOTYPE',
  creditOriginalBy: 'Shared by',
  creditDevelopment: 'BUILD & EXTENSIONS',
  creditDeveloperBy: 'Developed by',
  creditLibraries: 'LIBRARIES & RESOURCES',
  viewSourcePost: 'VIEW ORIGINAL ↗',
  viewFullLicenses: 'VIEW FULL LICENSES',
  licensesTitle: 'THIRD-PARTY LICENSES',
  close: 'CLOSE',
  settings: 'Settings',
  settingsTitle: 'SETTINGS',
  settingsControls: 'CONTROLS & DISPLAY',
  audio: 'AUDIO',
  masterVolume: 'Master volume',
  musicVolume: 'Music',
  sfxVolume: 'Sound effects',
  ambienceVolume: 'Ambience',
  settingsLanguage: 'Language',
  graphicsQuality: 'Graphics quality',
  settingsSensitivity: 'Control sensitivity',
  reduceEffects: 'Reduce motion and visual effects',
  sensitivitySoft: 'SOFT',
  sensitivityBalanced: 'BALANCED',
  sensitivityQuick: 'QUICK',
};
