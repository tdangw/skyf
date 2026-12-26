/**
 * @module core/EventBus
 * @purpose Kênh giao tiếp một chiều giúp Simulation, Systems, Audio và UI không import chéo lẫn nhau.
 * @owns TypedEventBus, GameEventMap.
 * @depends none
 *
 * @invariants
 * - Handler lỗi không được làm treo toàn bộ vòng lặp nếu không cần thiết (dev vẫn thấy lỗi rõ).
 * - Gọi unsubscribe() luôn gỡ đúng listener đã đăng ký, tránh rò rỉ bộ nhớ khi đổi màn.
 *
 * @failureModes
 * - Quên gọi unsubscribe() khi destroy panel UI sẽ làm phát sự kiện lặp nhiều lần.
 */

export interface GameEventMap {
  'state:changed': { from: string; to: string };
  'enemy:killed': { enemyId: string; tier: 'minion' | 'elite' | 'miniboss' | 'boss' | 'megaboss'; role: string };
  'structure:destroyed': { structureId: string; kind: string };
  'pickup:collected': { itemId: string; qty: number; kind: 'exp' | 'gold' | 'hp' | 'mp' | 'shard' | 'material' | 'blueprint' };
  'player:damaged': { amount: number; slotHit?: string; lifeLost: boolean };
  'player:levelUp': { newLevel: number; skillPointsGained: number };
  'roll:graze': { boostRestored: number; mpRestored: number; heatReduced: number };
  'boss:phaseChanged': { bossId: string; phaseIndex: number; label: string };
  'boss:shieldDown': { bossId: string };
  'forge:enhanced': { uid: string; defId: string; success: boolean; newLevel: number; pityBonus: number };
  'item:broken': { uid: string; defId: string; slot: string };
  'audio:play': { soundId: string; volume?: number; pan?: number; pitch?: number };
  'hud:callout': { text: string; durationSec: number };
}

type Listener<T> = (payload: T) => void;

export class TypedEventBus<Events extends object> {
  private listeners = new Map<keyof Events, Set<Listener<unknown>>>();

  /**
   * Đăng ký lắng nghe một sự kiện và trả về hàm hủy đăng ký.
   * @expectedState Listener chỉ nhận payload đúng kiểu đã khai báo trong `Events`.
   */
  on<K extends keyof Events>(event: K, listener: Listener<Events[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as Listener<unknown>);
    return () => {
      set?.delete(listener as Listener<unknown>);
    };
  }

  /**
   * Phát sự kiện tới toàn bộ listener đang hoạt động.
   * @expectedState Mọi listener hiện có tại thời điểm gọi đều được kích hoạt theo thứ tự đăng ký.
   */
  emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const listener of set) {
      (listener as Listener<Events[K]>)(payload);
    }
  }

  /**
   * Xóa toàn bộ listener (dùng khi reset game hoặc cleanup test).
   */
  clear(): void {
    this.listeners.clear();
  }
}

export const gameEvents = new TypedEventBus<GameEventMap>();
