/**
 * @module config/assetManifest
 * @purpose Đồng bộ mã nguồn với `ASSET_TRACKER.md` — theo dõi tập trung mọi asset hình ảnh & âm thanh.
 * @owns AssetCategory, AssetStatus, AssetPriority, AssetEntry, ASSET_MANIFEST.
 * @depends none
 *
 * @invariants
 * - Mọi ID là duy nhất và không đổi sau khi sử dụng.
 * - Asset có `priority === 'BLOCKING'` và `status` chưa sẵn sàng phải được xử lý/chờ trước khi hoàn tất mốc tương ứng.
 * - Asset `NON_BLOCKING` luôn có cơ chế fallback an toàn trong code.
 *
 * @failureModes
 * - Thêm asset mới nhưng quên ghi vào `ASSET_TRACKER.md` sẽ gây lệch thông tin theo dõi.
 */

export type AssetCategory =
  | 'font'
  | 'texture'
  | 'model-3d'
  | 'icon-2d'
  | 'portrait-2d'
  | 'sfx'
  | 'bgm';

export type AssetStatus =
  | 'ready-extracted'
  | 'fallback-code'
  | 'needs-2d-ref'
  | 'needs-file'
  | 'upgraded-done';

export type AssetPriority = 'BLOCKING' | 'NON_BLOCKING';

export interface AssetEntry {
  id: string;
  category: AssetCategory;
  milestone: 'M0' | 'M1' | 'M2' | 'M3' | 'M4' | 'M5' | 'R1';
  status: AssetStatus;
  priority: AssetPriority;
  targetPath: string;
  fallback: string;
}

export const ASSET_MANIFEST: readonly AssetEntry[] = [
  {
    id: 'font_be_vietnam_pro',
    category: 'font',
    milestone: 'R1',
    status: 'ready-extracted',
    priority: 'BLOCKING',
    targetPath: 'src/assets/fonts/BeVietnamPro-Regular.ttf',
    fallback: 'SIL Open Font License in src/assets/fonts/BeVietnamPro-OFL.txt; Bold weight alongside',
  },
  {
    id: 'brand_skyfire_logo',
    category: 'icon-2d',
    milestone: 'R1',
    status: 'ready-extracted',
    priority: 'BLOCKING',
    targetPath: 'src/assets/brand/skyfire-logo.svg',
    fallback: 'Inline brand text in index.html alt label',
  },
  {
    id: 'brand_skyfire_icon',
    category: 'icon-2d',
    milestone: 'R1',
    status: 'ready-extracted',
    priority: 'BLOCKING',
    targetPath: 'src/assets/brand/skyfire-icon.svg',
    fallback: 'Browser default favicon',
  },
  {
    id: 'portrait_pilot_lyly',
    category: 'portrait-2d',
    milestone: 'M3',
    status: 'fallback-code',
    priority: 'NON_BLOCKING',
    targetPath: 'public/assets/portraits/pilot_lyly.webp',
    fallback: 'SVG portrait or initials until artwork is supplied',
  },
  {
    id: 'model_pilot_lyly',
    category: 'model-3d',
    milestone: 'M3',
    status: 'fallback-code',
    priority: 'NON_BLOCKING',
    targetPath: 'public/assets/models/pilot_lyly.glb',
    fallback: 'Procedural pilot model until an optimized GLB is supplied',
  },
  {
    id: 'font_russo',
    category: 'font',
    milestone: 'M0',
    status: 'ready-extracted',
    priority: 'BLOCKING',
    targetPath: 'src/assets/fonts/RussoOne-Regular.ttf',
    fallback: 'SIL OFL 1.1 included in src/assets/fonts/OFL.txt',
  },
  {
    id: 'tex_clouds',
    category: 'texture',
    milestone: 'M0',
    status: 'ready-extracted',
    priority: 'BLOCKING',
    targetPath: 'src/assets/textures/clouds.webp',
    fallback: 'Extracted from reference/index.html:698',
  },
  {
    id: 'model_pilot_orc',
    category: 'model-3d',
    milestone: 'M0',
    status: 'fallback-code',
    priority: 'NON_BLOCKING',
    targetPath: 'public/assets/models/pilot_orc.glb',
    fallback: 'ArtBuilder procedural warDriver',
  },
  {
    id: 'model_plane_jackal',
    category: 'model-3d',
    milestone: 'M0',
    status: 'fallback-code',
    priority: 'NON_BLOCKING',
    targetPath: 'public/assets/models/red_jackal.glb',
    fallback: 'ArtBuilder procedural aircraft(0)',
  },
  {
    id: 'model_plane_yellowjacket',
    category: 'model-3d',
    milestone: 'M0',
    status: 'fallback-code',
    priority: 'NON_BLOCKING',
    targetPath: 'public/assets/models/yellowjacket.glb',
    fallback: 'ArtBuilder procedural aircraft(1)',
  },
  {
    id: 'model_plane_irontusk',
    category: 'model-3d',
    milestone: 'M0',
    status: 'fallback-code',
    priority: 'NON_BLOCKING',
    targetPath: 'public/assets/models/iron_tusk.glb',
    fallback: 'ArtBuilder procedural aircraft(2)',
  },
  {
    id: 'model_boss_dreadjaw',
    category: 'model-3d',
    milestone: 'M0',
    status: 'fallback-code',
    priority: 'NON_BLOCKING',
    targetPath: 'public/assets/models/dreadjaw.glb',
    fallback: 'ArtBuilder procedural flagship',
  },
  {
    id: 'model_boss_megaboss',
    category: 'model-3d',
    milestone: 'M4',
    status: 'needs-2d-ref',
    priority: 'BLOCKING',
    targetPath: 'public/assets/models/megaboss.glb',
    fallback: 'Waiting for 2D concept art before implementing M4.4',
  },
  {
    id: 'sfx_core_guns',
    category: 'sfx',
    milestone: 'M0',
    status: 'fallback-code',
    priority: 'NON_BLOCKING',
    targetPath: 'public/assets/audio/sfx/gun_*.ogg',
    fallback: 'Web Audio 6-layer synth (forgeSounds)',
  },
  {
    id: 'sfx_engine_loop',
    category: 'sfx',
    milestone: 'M0',
    status: 'fallback-code',
    priority: 'NON_BLOCKING',
    targetPath: 'public/assets/audio/sfx/engine_*.ogg',
    fallback: 'Web Audio propeller/wind/boost synth',
  },
  {
    id: 'bgm_hangar',
    category: 'bgm',
    milestone: 'M5',
    status: 'needs-file',
    priority: 'NON_BLOCKING',
    targetPath: 'public/assets/audio/bgm/hangar.ogg',
    fallback: 'Silent graceful fallback',
  },
  {
    id: 'bgm_battle',
    category: 'bgm',
    milestone: 'M5',
    status: 'needs-file',
    priority: 'NON_BLOCKING',
    targetPath: 'public/assets/audio/bgm/battle.ogg',
    fallback: 'Silent graceful fallback',
  },
  {
    id: 'bgm_boss',
    category: 'bgm',
    milestone: 'M5',
    status: 'needs-file',
    priority: 'NON_BLOCKING',
    targetPath: 'public/assets/audio/bgm/boss.ogg',
    fallback: 'Silent graceful fallback',
  },
];
