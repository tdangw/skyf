# ASSET_TRACKER.md — Sổ theo dõi Tài nguyên Hình ảnh & Âm thanh

> **Mục đích:** Ghi nhận tập trung mọi tài nguyên hình ảnh, 3D model, texture, icon 2D, chân dung, font và âm thanh (SFX/BGM).
> Đồng bộ ID với `src/config/assetManifest.ts`.
> **Nguyên tắc:** Không ghi đè hay xóa mục đã hoàn thành — chỉ cập nhật trạng thái (`status`) và ghi chú.

---

## Quy ước Trạng thái & Độ ưu tiên

| Trạng thái (`status`) | Ý nghĩa |
| :--- | :--- |
| `ready-extracted` | Đã tách sẵn từ `reference/index.html`, dùng được ngay |
| `fallback-code` | Đang được đảm nhận bởi code (Three.js `ArtBuilder`, SVG, Web Audio synth) — chạy mượt, nâng cấp file thật sau |
| `needs-2d-ref` | Cần bạn gửi ảnh 2D tham chiếu (side/top/concept) để dựng 3D hoặc vẽ UI |
| `needs-file` | Chờ bổ sung file rời (`.ogg`/`.mp3`/`.webp`/`.glb`) |
| `upgraded-done` | Đã thay bằng tài nguyên thực tế chất lượng cao |

| Độ ưu tiên (`priority`) | Ý nghĩa |
| :--- | :--- |
| `BLOCKING` | **Phải có** trước khi triển khai tính năng tương ứng (code dừng chờ, không bịa chắp vá) |
| `NON_BLOCKING` | Đã có fallback sạch (code/synth/im lặng êm), game chạy bình thường khi thiếu file |

---

## 1. Tài nguyên gốc đã tách (M0)

| ID | Nhóm | Mốc | Trạng thái | Ưu tiên | Đường dẫn đích | Fallback / Ghi chú |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- |
| `font_russo` | `font` | `M0` | `ready-extracted` | `BLOCKING` | `src/assets/fonts/RussoOne-Regular.ttf` | Kèm giấy phép `OFL.txt` (SIL OFL 1.1) |
| `tex_clouds` | `texture` | `M0` | `ready-extracted` | `BLOCKING` | `src/assets/textures/clouds.webp` | Tách từ `cloudImage` dòng 698 bản gốc |

---

## 2. Mô hình 3D gốc (Code Procedural `ArtBuilder`)

| ID | Nhóm | Mốc | Trạng thái | Ưu tiên | Đường dẫn đích (khi nâng cấp `.glb`) | Fallback hiện tại |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- |
| `model_pilot_orc` | `model-3d` | `M0` | `fallback-code` | `NON_BLOCKING` | `public/assets/models/pilot_orc.glb` | `ArtBuilder` (`warDriver`) |
| `model_plane_jackal` | `model-3d` | `M0` | `fallback-code` | `NON_BLOCKING` | `public/assets/models/red_jackal.glb` | `ArtBuilder` (`aircraft(0)`) |
| `model_plane_yellowjacket` | `model-3d` | `M0` | `fallback-code` | `NON_BLOCKING` | `public/assets/models/yellowjacket.glb` | `ArtBuilder` (`aircraft(1)`) |
| `model_plane_irontusk` | `model-3d` | `M0` | `fallback-code` | `NON_BLOCKING` | `public/assets/models/iron_tusk.glb` | `ArtBuilder` (`aircraft(2)`) |
| `model_boss_dreadjaw` | `model-3d` | `M0` | `fallback-code` | `NON_BLOCKING` | `public/assets/models/dreadjaw.glb` | `ArtBuilder` (`flagship`) |
| `model_freighter` | `model-3d` | `M0` | `fallback-code` | `NON_BLOCKING` | `public/assets/models/freighter.glb` | `ArtBuilder` (`makeFreighter`) |
| `model_enemy_bandit` | `model-3d` | `M0` | `fallback-code` | `NON_BLOCKING` | `public/assets/models/bandit.glb` | `ArtBuilder` (`banditModel`) |
| `model_prop_turret` | `model-3d` | `M0` | `fallback-code` | `NON_BLOCKING` | `public/assets/models/flak_battery.glb` | `ArtBuilder` (`batteryModel`) |
| `model_prop_mine` | `model-3d` | `M0` | `fallback-code` | `NON_BLOCKING` | `public/assets/models/mine.glb` | `ArtBuilder` (`mineModel`) |

---

## 3. Tài nguyên 2D → 3D cho Bộ phận Máy bay & Boss mới (M3–M4)

| ID | Nhóm | Mốc | Trạng thái | Ưu tiên | Đường dẫn đích | Ghi chú cần bạn chuẩn bị |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- |
| `model_wing_small` | `model-3d` | `M3` | `needs-2d-ref` | `NON_BLOCKING` | `public/assets/models/wing_small.glb` | Tạm dùng biến thể procedural + tint màu (*Nhôm/Carbon/Titan*) |
| `model_wing_large` | `model-3d` | `M3` | `needs-2d-ref` | `NON_BLOCKING` | `public/assets/models/wing_large.glb` | Tạm dùng biến thể procedural + tint màu |
| `model_tail_twin` | `model-3d` | `M3` | `needs-2d-ref` | `NON_BLOCKING` | `public/assets/models/tail_twin.glb` | Có thể gửi phác thảo mặt bên + mặt trên |
| `model_canopy_optic` | `model-3d` | `M3` | `needs-2d-ref` | `NON_BLOCKING` | `public/assets/models/canopy_optic.glb` | Kính buồng lái quang học |
| `model_boss_megaboss` | `model-3d` | `M4` | `needs-2d-ref` | `BLOCKING` | `public/assets/models/megaboss.glb` | **Chờ 2D concept art** trước khi dựng Mega-Boss ở `M4.4` |
| `portrait_pilot_orc` | `portrait-2d` | `M3` | `needs-2d-ref` | `NON_BLOCKING` | `public/assets/portraits/pilot_orc.webp` | Chân dung phi công Orc cho Character Panel |
| `portrait_boss_redfang` | `portrait-2d` | `M4` | `needs-2d-ref` | `NON_BLOCKING` | `public/assets/portraits/red_fang.webp` | Chân dung boss |
| `portrait_boss_ironmaw` | `portrait-2d` | `M4` | `needs-2d-ref` | `NON_BLOCKING` | `public/assets/portraits/iron_maw.webp` | Chân dung boss |
| `portrait_boss_voltviper` | `portrait-2d` | `M4` | `needs-2d-ref` | `NON_BLOCKING` | `public/assets/portraits/volt_viper.webp` | Chân dung boss |

---

## 4. Icon 2D Nguyên liệu, Phụ kiện & Skill (M1–M3)

| ID | Nhóm | Mốc | Trạng thái | Ưu tiên | Đường dẫn đích | Fallback hiện tại |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- |
| `icons_materials_pack` | `icon-2d` | `M1` | `fallback-code` | `NON_BLOCKING` | `public/assets/icons/materials/*.webp` | SVG sắc nét theo palette (`scrap`, `aluminum`, `carbon`, `titanium`, `quartzGlass`, `brassCoil`, `fuelCell`, `barrelKit`, `servoKit`, `crystalShard`, `crystal`) |
| `icons_consumables_pack` | `icon-2d` | `M3` | `fallback-code` | `NON_BLOCKING` | `public/assets/icons/consumables/*.webp` | SVG (`hp_kit`, `mp_cell`, `coolant`) |
| `icons_skills_pack` | `icon-2d` | `M2` | `fallback-code` | `NON_BLOCKING` | `public/assets/icons/skills/*.webp` | SVG (`aegis`, `emp`, `repair`, `dash`, `overdrive`) |

---

## 5. Âm thanh (SFX & BGM) — Hybrid Loader chống treo khi thiếu file

| ID | Nhóm | Mốc | Trạng thái | Ưu tiên | Đường dẫn đích | Fallback hiện tại |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- |
| `sfx_core_guns` | `sfx` | `M0` | `fallback-code` | `NON_BLOCKING` | `public/assets/audio/sfx/gun_*.ogg` | Web Audio 6-layer synth (`forgeSounds`) |
| `sfx_engine_loop` | `sfx` | `M0` | `fallback-code` | `NON_BLOCKING` | `public/assets/audio/sfx/engine_*.ogg` | Web Audio propeller/wind/boost synth |
| `sfx_specials` | `sfx` | `M0` | `fallback-code` | `NON_BLOCKING` | `public/assets/audio/sfx/special_*.ogg` | Web Audio synth (Swarm, Tesla, Flame, Harpoon) |
| `sfx_combat_fx` | `sfx` | `M0` | `fallback-code` | `NON_BLOCKING` | `public/assets/audio/sfx/fx_*.ogg` | Web Audio synth (explosion, snap, alarm, flyby) |
| `sfx_pickup_loot` | `sfx` | `M1` | `fallback-code` | `NON_BLOCKING` | `public/assets/audio/sfx/pickup_loot.ogg` | Web Audio chime synth |
| `sfx_level_up` | `sfx` | `M1` | `fallback-code` | `NON_BLOCKING` | `public/assets/audio/sfx/level_up.ogg` | Web Audio brass fanfare synth |
| `sfx_forge_success` | `sfx` | `M3` | `fallback-code` | `NON_BLOCKING` | `public/assets/audio/sfx/forge_success.ogg` | Web Audio anvil + chime synth |
| `sfx_forge_fail` | `sfx` | `M3` | `fallback-code` | `NON_BLOCKING` | `public/assets/audio/sfx/forge_fail.ogg` | Web Audio muted clank synth |
| `sfx_item_break` | `sfx` | `M3` | `fallback-code` | `NON_BLOCKING` | `public/assets/audio/sfx/item_break.ogg` | Web Audio metal tear synth |
| `sfx_skill_emp` | `sfx` | `M2` | `fallback-code` | `NON_BLOCKING` | `public/assets/audio/sfx/skill_emp.ogg` | Web Audio electric discharge synth |
| `bgm_hangar` | `bgm` | `M5` | `needs-file` | `NON_BLOCKING` | `public/assets/audio/bgm/hangar.ogg` | Im lặng êm (silent fallback) |
| `bgm_battle` | `bgm` | `M5` | `needs-file` | `NON_BLOCKING` | `public/assets/audio/bgm/battle.ogg` | Im lặng êm (silent fallback) |
| `bgm_boss` | `bgm` | `M5` | `needs-file` | `NON_BLOCKING` | `public/assets/audio/bgm/boss.ogg` | Im lặng êm (silent fallback) |
| `bgm_victory` | `bgm` | `M5` | `needs-file` | `NON_BLOCKING` | `public/assets/audio/bgm/victory.ogg` | Im lặng êm (silent fallback) |
| `bgm_defeat` | `bgm` | `M5` | `needs-file` | `NON_BLOCKING` | `public/assets/audio/bgm/defeat.ogg` | Im lặng êm (silent fallback) |

## 6. Nhận diện thương hiệu SKYFIRE (R1)

| ID | Nhóm | Mốc | Trạng thái | Ưu tiên | Đường dẫn đích | Fallback / Ghi chú |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- |
| `brand_skyfire_logo` | `icon-2d` | `R1` | `ready-extracted` | `BLOCKING` | `src/assets/brand/skyfire-logo.svg` | Biểu trưng thép, lõi lửa cam và cánh plasma cyan; dùng trong launcher |
| `brand_skyfire_icon` | `icon-2d` | `R1` | `ready-extracted` | `BLOCKING` | `src/assets/brand/skyfire-icon.svg` | Icon vuông đồng bộ biểu trưng; favicon web và offline |
| `font_be_vietnam_pro` | `font` | `R1` | `ready-extracted` | `BLOCKING` | `src/assets/fonts/BeVietnamPro-Regular.ttf` | Kèm Bold weight và giấy phép `BeVietnamPro-OFL.txt`; fallback glyph tiếng Việt cho Russo One |

## 7. Pilot Roster (M3)

| ID | Nhóm | Mốc | Trạng thái | Ưu tiên | Đường dẫn đích | Fallback / Ghi chú |
| :--- | :--- | :-: | :--- | :--- | :--- | :--- |
| `portrait_pilot_lyly` | `portrait-2d` | `M3` | `fallback-code` | `NON_BLOCKING` | `public/assets/portraits/pilot_lyly.webp` | Chưa có ảnh; UI dùng portrait SVG/initials fallback, thêm artwork sau mà không đổi pilot config |
| `model_pilot_lyly` | `model-3d` | `M3` | `fallback-code` | `NON_BLOCKING` | `public/assets/models/pilot_lyly.glb` | Chưa có model; dùng procedural pilot fallback, nâng cấp qua ModelRegistry |
