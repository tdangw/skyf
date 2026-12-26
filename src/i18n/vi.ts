/** @module i18n/vi
 * @purpose Bản dịch tiếng Việt cho giao diện SKYFIRE.
 * @owns vi.
 * @depends i18n/types
 * @invariants Tuân thủ đầy đủ TranslationTable.
 * @failureModes Khóa thiếu bị bắt ở compile-time.
 */
import type { TranslationTable } from './types';

export const vi: TranslationTable = {
  languageName: 'Tiếng Việt',
  takeOff: 'CẤT CÁNH',
  missions: 'NHIỆM VỤ',
  difficulty: 'ĐỘ KHÓ',
  flightKit: 'TRANG BỊ BAY',
  backToHangar: 'VỀ CĂN CỨ',
  resume: 'TIẾP TỤC',
  flyAgain: 'BAY LẠI',
  paused: 'TẠM DỪNG',
  raidComplete: 'NHIỆM VỤ HOÀN TẤT',
  shotDown: 'MÁY BAY BỊ HẠ',
  returnToHangar: 'VỀ CĂN CỨ',
  sensitivity: 'Độ nhạy',
  fire: 'Bắn',
  special: 'Đặc biệt',
  swap: 'ĐỔI',
  pursue: 'KHÓA MỤC TIÊU',
  roll: 'LĂN CÁNH',
  boost: 'TĂNG TỐC',
  languageToggleLabel: 'Đổi ngôn ngữ',
  fpsToggleLabel: 'Bật/tắt hiển thị FPS',
};
