/**
 * @module engine/GameLoop
 * @purpose Cung cấp hàm chia bước mô phỏng cố định (`substep <= 1/90s`) bảo đảm va chạm ổn định.
 * @owns stepFixedSubsteps.
 * @depends core/constants, core/math, core/assert
 * @source reference/index.html:6390-6402
 *
 * @invariants
 * - Mỗi lần gọi `onSubstep(dt)` luôn nhận `0 < dt <= SIM_CONSTANTS.MAX_SIM_SUBSTEP_SEC` (`1/90s`).
 * - Tổng `delta` đầu vào được chặn trên bởi `SIM_CONSTANTS.MAX_FRAME_DT_SEC` để tránh xoáy lag.
 */

import { SIM_CONSTANTS } from '../core/constants';
import { clamp } from '../core/math';
import { assertInvariant } from '../core/assert';

export function stepFixedSubsteps(
  deltaSec: number,
  onSubstep: (dt: number) => void,
): number {
  const clamped = clamp(deltaSec, 0, SIM_CONSTANTS.MAX_FRAME_DT_SEC);
  if (clamped <= 0) return 0;

  const steps = Math.max(1, Math.ceil(clamped / SIM_CONSTANTS.MAX_SIM_SUBSTEP_SEC));
  const substepDt = clamped / steps;

  assertInvariant(
    substepDt > 0 && substepDt <= SIM_CONSTANTS.MAX_SIM_SUBSTEP_SEC + 1e-9,
    'engine/GameLoop.stepFixedSubsteps',
    `substepDt (${substepDt}) exceeded max ${SIM_CONSTANTS.MAX_SIM_SUBSTEP_SEC}`,
  );

  for (let i = 0; i < steps; i++) {
    onSubstep(substepDt);
  }
  return steps;
}
