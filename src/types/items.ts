/**
 * @module types/items
 * @purpose Định nghĩa kiểu dữ liệu bất biến cho 9 ô bộ phận máy bay, vật liệu, công thức chế tạo và Forge Pity.
 * @owns PartSlot, WingSize, Rarity, MaterialTag, MaterialDef, ItemDef, ItemInstance, RecipeDef, ForgeState, ConsumableId.
 * @depends none
 *
 * @invariants
 * - Mọi ID (`defId`, `materialId`, `recipeId`) là chuỗi bất biến, KHÔNG dùng index mảng để lưu `localStorage`.
 * - `ItemInstance` chỉ lưu dữ liệu động; mọi chỉ số nền tính lại từ `ItemDef` để tránh hỏng save khi patch cân bằng.
 * - Bộ phận mặc định (Stock) không nằm trong inventory và có độ bền vô hạn.
 * - `ForgeState.pityBonus` dùng chung toàn Lò rèn, luôn nằm trong [0, 100], reset về 0 khi cường hóa thành công.
 *
 * @failureModes
 * - Nếu lưu `stats` trực tiếp vào `ItemInstance`, việc cân bằng game sau này sẽ gây lệch chỉ số giữa đồ cũ và đồ mới.
 */

export type PartSlot =
  | 'fuselage'
  | 'wingLeft'
  | 'wingRight'
  | 'tail'
  | 'engine'
  | 'canopy'
  | 'primaryWeapon'
  | 'specialWeapon'
  | 'core';

export type WingSize = 'small' | 'large';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type MaterialTag = 'metal' | 'composite' | 'optic' | 'energy' | 'mechanical' | 'catalyst';

export type ConsumableId = 'cons_hp_kit' | 'cons_mp_cell' | 'cons_coolant';

export interface StatModifiers {
  maxHP?: number;
  defense?: number;
  resist?: number;
  hpRegen?: number;
  maxMP?: number;
  mpRegen?: number;
  cooldownReduction?: number;
  skillPower?: number;
  attack?: number;
  fireRate?: number;
  critChance?: number;
  critDamage?: number;
  heatEfficiency?: number;
  speed?: number;
  turnRate?: number;
  boostCapacity?: number;
  boostRegen?: number;
  rollCooldown?: number;
  radarRange?: number;
  pickupRadius?: number;
  goldBonus?: number;
  dropLuck?: number;
}

export interface MaterialDef {
  id: string;
  name: string;
  tier: 1 | 2 | 3 | 4;
  tags: readonly MaterialTag[];
  /** Màu nhận diện pickup 3D và icon SVG fallback. */
  colorHex: string;
  description: string;
  sources: readonly string[];
}

export interface ItemDef {
  /** String ID bất biến — không đổi tên sau khi phát hành. */
  defId: string;
  name: string;
  slot: PartSlot;
  rarity: Rarity;
  tier: 1 | 2 | 3 | 4;
  /** Khóa hình dáng 3D dùng chung để dễ mở rộng mà không cần tạo .glb riêng ngay. */
  visualKey: string;
  /** Tông màu/vật liệu (aluminum/carbon/titanium/brass). */
  materialFinish: 'stock' | 'aluminum' | 'carbon' | 'titanium' | 'optic' | 'arc';
  /** Chỉ áp dụng cho ô `wingLeft` / `wingRight`. */
  wingSize?: WingSize;
  /** Mã dòng để xét bonus lắp đôi (`PAIR BONUS`). */
  pairFamily?: string;
  maxDurability: number;
  baseStats: StatModifiers;
  /** Tăng thêm trên mỗi cấp cường hóa `+1`. */
  enhanceStepStats: StatModifiers;
  buyPriceGold?: number;
  buyPriceCrystal?: number;
  salvageMaterials: ReadonlyArray<{ materialId: string; qty: number }>;
}

/**
 * Dữ liệu động của 1 món đồ thuộc sở hữu người chơi (được lưu vào Save v2).
 */
export interface ItemInstance {
  uid: string;
  defId: string;
  enhanceLevel: number;
  /** Độ bền hiện tại (0 = Hỏng / Broken — không sửa được, chỉ tái chế). */
  durability: number;
  /** Khóa chống tái chế/bán nhầm. */
  locked: boolean;
}

export interface RecipeDef {
  recipeId: string;
  outputDefId: string;
  outputQty: number;
  tier: 1 | 2 | 3 | 4;
  materials: ReadonlyArray<{ materialId: string; qty: number }>;
  goldFee: number;
  crystalCost: number;
  requiredBlueprintId?: string;
}

export interface ForgeState {
  /** Phần trăm may mắn tích lũy dùng chung toàn Lò rèn (+1% mỗi lần trượt, reset về 0 khi thành công). */
  pityBonus: number;
  totalAttempts: number;
  totalSuccesses: number;
}
