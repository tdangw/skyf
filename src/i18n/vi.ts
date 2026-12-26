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
  credits: 'Thông tin dự án',
  creditsTitle: 'GHI CÔNG DỰ ÁN',
  creditOrigin: 'Dự án gốc được chia sẻ bởi',
  creditDevelopment: 'Phát triển tiếp bởi',
  viewSourcePost: 'Xem bài chia sẻ gốc trên X ↗',
  close: 'ĐÓNG',
  settings: 'Cài đặt',
  settingsTitle: 'CÀI ĐẶT',
  audio: 'ÂM THANH',
  masterVolume: 'Âm lượng tổng',
  musicVolume: 'Nhạc',
  sfxVolume: 'Hiệu ứng âm thanh',
  ambienceVolume: 'Âm thanh môi trường',
  settingsLanguage: 'Ngôn ngữ',
  graphicsQuality: 'Chất lượng hình ảnh',
  settingsSensitivity: 'Độ nhạy điều khiển',
  reduceEffects: 'Giảm chuyển động và hiệu ứng hình ảnh',
};
