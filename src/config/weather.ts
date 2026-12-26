/**
 * @module config/weather
 * @purpose Khai báo 5 chế độ bầu trời / ánh sáng (bao gồm override thủ công).
 * @owns SKY_MODES, nextSkyModeIndex.
 * @depends types/game
 * @source reference/index.html:4162-4170
 */

import type { SkyMode } from '../types/game';

export const SKY_MODES: readonly SkyMode[] = ['AUTO SKY', 'SUNSET', 'STORM', 'NIGHT', 'DAY'];

export function nextSkyModeIndex(currentIndex: number): number {
  return (currentIndex + 1) % SKY_MODES.length;
}
