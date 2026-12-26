/**
 * @module config/materials
 * @purpose Khai báo danh mục nguyên liệu chế tạo theo đúng tính chất vật lý (Nhôm/Carbon/Titan/Kính/Cuộn đồng/Tinh thể...).
 * @owns MATERIAL_DEFS, MATERIAL_LIST.
 * @depends types/items
 *
 * @invariants
 * - Mọi key trong `MATERIAL_DEFS` phải trùng khớp hoàn toàn với `def.id`.
 * - Mỗi nguyên liệu có `tier` trong [1..4] và ít nhất 1 `tag`.
 *
 * @failureModes
 * - Thêm nguyên liệu mới sai ID hoặc trùng ID sẽ bị `src/tests/dataIntegrity.test.ts` chặn ngay.
 */

import type { MaterialDef } from '../types/items';

export const MATERIAL_DEFS: Readonly<Record<string, MaterialDef>> = {
  scrap: {
    id: 'scrap',
    name: 'Scrap Iron',
    tier: 1,
    tags: ['metal'],
    colorHex: '#9fa4ad',
    description: 'Phế liệu sắt thép phổ biến dùng cho sửa chữa nhẹ và công thức cơ bản.',
    sources: ['All enemies', 'Structures', 'Salvage'],
  },
  aluminum: {
    id: 'aluminum',
    name: 'Aviation Aluminum',
    tier: 1,
    tags: ['metal'],
    colorHex: '#d9e3ec',
    description: 'Nhôm hàng không nhẹ, tối ưu cho cánh nhỏ, đuôi và khung kính.',
    sources: ['Hunter', 'Bomber', 'Side Contracts'],
  },
  carbon: {
    id: 'carbon',
    name: 'Carbon Fiber',
    tier: 2,
    tags: ['composite'],
    colorHex: '#4f5a68',
    description: 'Sợi carbon siêu nhẹ và bền nhiệt, dùng cho cánh tốc độ và thân nhẹ cao cấp.',
    sources: ['Sniper', 'Ace', 'Gate Crash'],
  },
  titanium: {
    id: 'titanium',
    name: 'Titanium Plate',
    tier: 3,
    tags: ['metal'],
    colorHex: '#8fb4c8',
    description: 'Hợp kim titan cực cứng, chịu va đập tốt cho thân nặng, cánh lớn và nòng pháo.',
    sources: ['Heavy Gunship', 'Mini-Boss', 'Boss'],
  },
  quartzGlass: {
    id: 'quartzGlass',
    name: 'Quartz Glass',
    tier: 1,
    tags: ['optic'],
    colorHex: '#97fff8',
    description: 'Kính thạch anh cường lực dùng cho kính buồng lái (canopy) và cảm biến ngắm.',
    sources: ['Radar Tower', 'Sniper', 'Supply Drone'],
  },
  brassCoil: {
    id: 'brassCoil',
    name: 'Brass Coil',
    tier: 1,
    tags: ['energy'],
    colorHex: '#ffbf20',
    description: 'Cuộn đồng dẫn điện cho động cơ, lõi năng lượng (core) và vũ khí Tesla/EMP.',
    sources: ['Shielder', 'Flak Battery', 'Tesla Drone'],
  },
  fuelCell: {
    id: 'fuelCell',
    name: 'Fuel Cell',
    tier: 1,
    tags: ['energy'],
    colorHex: '#ff7048',
    description: 'Tế bào nhiên liệu áp suất cao dùng cho động cơ phản lực, Flame và Boost.',
    sources: ['Fuel Depot', 'Bomber', 'Repair Blimp'],
  },
  barrelKit: {
    id: 'barrelKit',
    name: 'Precision Barrel Kit',
    tier: 2,
    tags: ['mechanical'],
    colorHex: '#e39b4f',
    description: 'Bộ nòng pháo và khóa đạn cơ khí cho vũ khí chính/phụ.',
    sources: ['Heavy Gunship', 'Flak Battery', 'Mini-Boss'],
  },
  servoKit: {
    id: 'servoKit',
    name: 'Control Servo Kit',
    tier: 1,
    tags: ['mechanical'],
    colorHex: '#c7d0b8',
    description: 'Khớp truyền động dùng cho cánh lái, đuôi và ngàm treo vũ khí (hardpoint).',
    sources: ['Elite Enemies', 'Hunter', 'Ace'],
  },
  crystalShard: {
    id: 'crystalShard',
    name: 'Crystal Shard',
    tier: 2,
    tags: ['catalyst'],
    colorHex: '#68e6ff',
    description: 'Mảnh tinh thể năng lượng; gom đủ 10 mảnh để ghép thành 1 Tinh thể hoàn chỉnh.',
    sources: ['Elite', 'Mini-Boss', 'Boss', 'Side Contracts'],
  },
  crystal: {
    id: 'crystal',
    name: 'Aether Crystal',
    tier: 3,
    tags: ['catalyst'],
    colorHex: '#b388ff',
    description: 'Tinh thể hoàn chỉnh bắt buộc cho chế tạo cao cấp, lõi năng lượng và cường hóa.',
    sources: ['Boss', 'Mega-Boss', 'Craft from 10 Shards'],
  },
};

export const MATERIAL_LIST: readonly MaterialDef[] = Object.values(MATERIAL_DEFS);
