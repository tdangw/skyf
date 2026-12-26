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
  missionComplete: 'NHIỆM VỤ HOÀN TẤT!',
  missionFailed: 'NHIỆM VỤ THẤT BẠI',
  shotDown: 'BỊ BẮN HẠ',
  returnToHangar: 'VỀ CĂN CỨ',
  sensitivity: 'Độ nhạy',
  fire: 'Bắn',
  special: 'Đặc biệt',
  swap: 'ĐỔI',
  pursue: 'KHÓA MỤC TIÊU',
  roll: 'LỘN CÁNH',
  boost: 'TĂNG TỐC',
  languageToggleLabel: 'Đổi ngôn ngữ',
  fpsToggleLabel: 'Bật/tắt hiển thị FPS',
  credits: 'Credits',
  creditsTitle: 'CREDITS',
  creditOrigin: 'Ý TƯỞNG & NGUYÊN MẪU',
  creditOriginalBy: 'Chia sẻ bởi',
  creditDevelopment: 'PHÁT TRIỂN & MỞ RỘNG',
  creditDeveloperBy: 'Phát triển bởi',
  creditLibraries: 'THƯ VIỆN & TÀI NGUYÊN',
  viewSourcePost: 'XEM BÀI GỐC ↗',
  viewFullLicenses: 'XEM TOÀN VĂN GIẤY PHÉP',
  licensesTitle: 'GIẤY PHÉP BÊN THỨ BA',
  close: 'ĐÓNG',
  settings: 'Cài đặt',
  settingsTitle: 'CÀI ĐẶT',
  settingsControls: 'ĐIỀU KHIỂN & HIỂN THỊ',
  audio: 'ÂM THANH',
  masterVolume: 'Âm lượng tổng',
  musicVolume: 'Nhạc',
  sfxVolume: 'Hiệu ứng âm thanh',
  ambienceVolume: 'Âm thanh môi trường',
  settingsLanguage: 'Ngôn ngữ',
  graphicsQuality: 'Chất lượng hình ảnh',
  settingsSensitivity: 'Độ nhạy điều khiển',
  reduceEffects: 'Giảm chuyển động và hiệu ứng hình ảnh',
  sensitivitySoft: 'NHẸ',
  sensitivityBalanced: 'CÂN BẰNG',
  sensitivityQuick: 'NHANH',
};
