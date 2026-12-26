/**
 * @module core/GameState
 * @purpose Quản lý trạng thái vòng đời game tập trung và phát sự kiện chuyển trạng thái qua EventBus.
 * @owns GameStateManager.
 * @depends core/EventBus, types/game
 *
 * @invariants
 * - `phase` luôn thuộc tập {'title','launch','battle','pause','win','lost'}.
 * - Mọi chuyển đổi phase đều phát sự kiện `'state:changed'` để Audio/Input/UI đồng bộ reset input.
 */

import type { FlightMode, GamePhase } from '../types/game';
import { gameEvents } from './EventBus';

export class GameStateManager {
  private currentPhase: GamePhase = 'title';
  private currentFlightMode: FlightMode = 'arena';

  get phase(): GamePhase {
    return this.currentPhase;
  }

  get flightMode(): FlightMode {
    return this.currentFlightMode;
  }

  setFlightMode(next: FlightMode): void {
    this.currentFlightMode = next;
  }

  /**
   * Chuyển sang phase mới nếu khác phase hiện tại và thông báo qua EventBus.
   * @expectedState Không phát sự kiện thừa khi `next === currentPhase`.
   */
  setPhase(next: GamePhase): void {
    if (this.currentPhase === next) return;
    const from = this.currentPhase;
    this.currentPhase = next;
    gameEvents.emit('state:changed', { from, to: next });
  }
}

export const gameState = new GameStateManager();
