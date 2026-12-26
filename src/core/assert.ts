/**
 * @module core/assert
 * @purpose Cung cấp kiểm tra bất biến (invariant) ở chế độ dev để bắt lỗi đúng nguồn ngay lập tức.
 * @owns assertInvariant, assertFinite, assertRange.
 * @depends none
 *
 * @invariants
 * - Trong môi trường production (`import.meta.env.DEV === false`), hàm không ném lỗi để tránh sập game người chơi.
 * - Trong môi trường dev/test, mọi vi phạm trạng thái đúng ném `Error` kèm scope rõ ràng.
 *
 * @failureModes
 * - Nếu tắt strict mode hoặc bỏ qua test dev, lỗi NaN/soft-lock có thể lọt sang runtime.
 */

const IS_DEV =
  typeof import.meta !== 'undefined' &&
  typeof (import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV === 'boolean'
    ? Boolean((import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV)
    : true;

/**
 * Xác nhận một điều kiện trạng thái đúng phải luôn xảy ra.
 * @pre  `scope` là tên module/hàm ngắn gọn; `message` mô tả rõ điều gì sai.
 * @post Nếu `cond === false` trong dev/test -> ném lỗi ngay tại điểm phát sinh.
 * @expectedState Sau khi gọi thành công, TypeScript thu hẹp kiểu `cond` là true.
 */
export function assertInvariant(
  cond: boolean,
  scope: string,
  message: string,
): asserts cond {
  if (IS_DEV && !cond) {
    throw new Error(`[INVARIANT BROKEN] ${scope}: ${message}`);
  }
}

/**
 * Xác nhận một giá trị số là hữu hạn (không NaN, không ±Infinity).
 * @expectedState Trả về chính giá trị đó để có thể chuỗi hóa an toàn trong biểu thức.
 */
export function assertFinite(value: number, scope: string, label: string): number {
  assertInvariant(
    Number.isFinite(value),
    scope,
    `${label} must be finite, got ${String(value)}`,
  );
  return value;
}

/**
 * Xác nhận giá trị số nằm trong đoạn đóng [min, max].
 * @expectedState Trả về chính giá trị đó nếu hợp lệ.
 */
export function assertRange(
  value: number,
  min: number,
  max: number,
  scope: string,
  label: string,
): number {
  assertFinite(value, scope, label);
  assertInvariant(
    value >= min && value <= max,
    scope,
    `${label} must be within [${min}, ${max}], got ${value}`,
  );
  return value;
}
