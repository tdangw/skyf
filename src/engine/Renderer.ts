/**
 * @module engine/Renderer
 * @purpose Khởi tạo và quản lý Three.js WebGLRenderer kèm giới hạn độ phân giải thích ứng (adaptive resolution).
 * @owns createGameRenderer, computeAdaptivePixelRatio.
 * @depends core/math
 * @source reference/index.html:458-462, 6432-6440
 *
 * @invariants
 * - `ratio` trả về từ `computeAdaptivePixelRatio` luôn nằm trong [minRatio, topRatio] và > 0.
 * - Không bao giờ cấp buffer vượt quá 2,650,000 pixels để giữ FPS ổn định trên màn hình HiDPI.
 */

import * as THREE from 'three';
import { clamp } from '../core/math';

export function createGameRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.autoClear = true;
  return renderer;
}

/**
 * Tính tỉ lệ pixelRatio thích ứng dựa trên FPS đo được trong cửa sổ thời gian.
 */
export function computeAdaptivePixelRatio(
  currentRatio: number,
  fps: number,
  devicePixelRatioValue: number,
  width: number,
  height: number,
): number {
  const safeArea = Math.max(1, width * height);
  const top = Math.min(devicePixelRatioValue, 1.53, Math.sqrt(2_650_000 / safeArea));
  const step = fps < 46 ? -0.114 : fps > 58 ? 0.06 : 0;
  return clamp(currentRatio + step, Math.min(top, 0.59), top);
}
