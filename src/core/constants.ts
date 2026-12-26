/**
 * @module core/constants
 * @purpose Tập trung bảng màu dieselpunk comic, đơn vị mô phỏng và các key localStorage gốc.
 * @owns PALETTE, SIM_CONSTANTS, LEGACY_SAVE_KEYS, FORGE_RULES.
 * @depends none
 * @source reference/index.html:466-468, 3496, 3883, 5705
 *
 * @invariants
 * - `MAX_SIM_SUBSTEP_SEC` <= 1/90 để tránh xuyên va chạm khi tụt FPS.
 * - Các chuỗi trong `LEGACY_SAVE_KEYS` KHÔNG được đổi tên để giữ tương thích save cũ.
 * - `SHARDS_PER_CRYSTAL` >= 1 và là số nguyên.
 *
 * @failureModes
 * - Đổi `LEGACY_SAVE_KEYS` sẽ khiến người chơi mất toàn bộ sao/điểm cao cũ.
 */

export const PALETTE = {
  ink: 0x201a25,
  inkHex: '#201a25',
  ivoryHex: '#fff1d1',
  goldHex: '#ffbf20',
  redHex: '#ef3618',
  turquoiseHex: '#10c6bf',
  steel: 0x47404b,
  snow: 0xffebbf,
  coral: 0xf3411c,
  sea: 0x10c6bf,
  lemon: 0xffbe19,
  glass: 0x19355a,
  ice: 0x97fff8,
} as const;

export const SIM_CONSTANTS = {
  /** Substep mô phỏng tối đa (giây): 1/90s theo đặc tả gốc. */
  MAX_SIM_SUBSTEP_SEC: 1 / 90,
  /** Giới hạn dt khung hình khi tab mất focus / lag nặng (giây). */
  MAX_FRAME_DT_SEC: 0.139,
  /** Số sao tối đa gốc: 4 mission × 3 độ khó × 3 sao. */
  LEGACY_MAX_STARS: 36,
  /** Ngưỡng nhiệt súng bắt đầu vùng rủi ro thưởng sát thương REDLINE. */
  REDLINE_HEAT_START: 0.8,
  REDLINE_HEAT_END: 0.95,
} as const;

export const LEGACY_SAVE_KEYS = {
  storm: 'sky-raiders-storm-v1',
  handling: 'sky-raiders-brass-bay-v1-handling',
  operations: 'sky-raiders-metal-storm-operations-v1',
} as const;

export const FORGE_RULES = {
  /** Số mảnh tinh thể ghép thành 1 tinh thể hoàn chỉnh. */
  SHARDS_PER_CRYSTAL: 10,
  /** Mỗi lần cường hóa trượt tăng thêm đúng +1% may mắn dùng chung toàn Lò rèn. */
  PITY_STEP_PERCENT: 1,
  /** Tỉ lệ hoàn nguyên liệu khi tái chế đồ còn nguyên / đã hỏng 0%. */
  SALVAGE_RETURN_RATIO: 0.4,
  BROKEN_SALVAGE_RETURN_RATIO: 0.25,
  /** Ngưỡng độ bền cảnh báo mòn / nguy hiểm (tỉ lệ 0..1). */
  DURABILITY_WORN_THRESHOLD: 0.5,
  DURABILITY_CRITICAL_THRESHOLD: 0.25,
  /** Khi độ bền chạm 0% giữa trận, tạm giữ 50% chỉ số cho tới hết màn. */
  BROKEN_MID_SORTIE_STAT_MULT: 0.5,
} as const;
