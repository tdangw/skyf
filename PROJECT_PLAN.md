# PROJECT_PLAN.md — Sky Raiders: Metal Storm HD

> **Tài liệu theo dõi tiến trình tổng hợp duy nhất trong dự án.**
> File này tuân thủ **nguyên tắc Append-Only (KHÔNG ghi đè, KHÔNG xóa mục đã có)**. Khi thực hiện bước nào, chỉ cập nhật **mã trạng thái**, bổ sung **ghi chú kết quả/bằng chứng** (nếu có), và thêm dòng mới vào **Nhật ký cập nhật** ở cuối file.

---

## 1. Quy ước mã trạng thái

| Mã | Ý nghĩa |
| :--- | :--- |
| `[TODO]` | Chưa bắt đầu |
| `[IN_PROGRESS]` | Đang thực hiện |
| `[BLOCKED]` | Đang bị chặn (ghi rõ lý do hoặc asset `BLOCKING` đang chờ) |
| `[DONE]` | Đã hoàn thành triển khai (chờ verify/test) |
| `[VERIFIED]` | Đã kiểm chứng thực tế (build/test/runtime pass) |
| `[DEFERRED]` | Chủ động hoãn sang giai đoạn sau |

### Quy tắc cập nhật bắt buộc
1. **Không xóa** bất kỳ mục checklist hoặc quyết định cũ nào.
2. Nếu thay đổi thiết kế, chuyển mục cũ sang `[DEFERRED]` (ghi rõ lý do) và **thêm mục mới** bên dưới.
3. Mọi file/module/hàm tạo mới trong `src/` phải tuân thủ chuẩn ghi chú `@purpose`, `@invariants`, `@failureModes`, `@pre`, `@post`, `@expectedState` + dùng `assertInvariant` (dev-only) cho bất biến quan trọng.
4. Mọi asset/audio thiếu file thật phải được đăng ký vào `ASSET_TRACKER.md` + `src/config/assetManifest.ts` và phân loại rõ `BLOCKING` hoặc `NON_BLOCKING`.

---

## 2. Thông tin dự án & Quyết định đã khóa cứng

| Hạng mục | Giá trị đã chốt |
| :--- | :--- |
| **Tên game** | Sky Raiders — Metal Storm HD (Action-Arcade Flight RPG) |
| **GitHub Remote** | `https://github.com/tdangw/skyf.git` |
| **Hosting** | Firebase Hosting (`DEFERRED` — cấu hình sau; M0 chỉ tạo file mẫu) |
| **Offline Output** | Build song song 1 file `dist-offline/index.html` (`vite-plugin-singlefile`) |
| **Stack** | Vite + TypeScript + Three.js `0.160.0` (cố định để giữ parity shader) + Vitest |
| **Chiến lược khởi tạo** | Dùng `reference/index.html` làm chuẩn tham chiếu (chỉ đọc), tách thành module sạch |
| **3 `localStorage` key gốc** | `sky-raiders-storm-v1`, `sky-raiders-brass-bay-v1-handling`, `sky-raiders-metal-storm-operations-v1` (giữ tương thích khi migrate sang Save `v2`) |
| **Tài nguyên nhân vật** | `HP` (Hull/Giáp), `MP` (Energy cho Active Skills), `EXP` (Level/SP), `Heat` (súng chính + `REDLINE`), `Boost` (động cơ) |
| **Tiền tệ** | `GOLD` (Brass Credits) + `SHARD` (`10 Mảnh` → `1 CRYSTAL` hoàn chỉnh) |
| **Flight mode đang dùng** | Cả bốn mission dùng `arena` bay tự do. `BLACK ACES` giữ gameplay gốc; `corridor` đã bị loại khỏi gameplay và code tại R1.8.9. Các mục R1.3/R1.4 dưới đây chỉ lưu lịch sử quyết định, không phải roadmap hay tính năng có thể bật. |
| **Trang bị máy bay** | 9 ô (`fuselage`, `wingLeft`, `wingRight`, `tail`, `engine`, `canopy`, `primaryWeapon`, `specialWeapon`, `core`) + 3 ô phụ kiện (`HP`, `MP`, `Coolant`) |
| **Độ bền** | Khởi đầu = 0 đồ lắp thêm (mọi ô mặc định vô hạn độ bền). Đồ lắp thêm có độ bền riêng; về `0%` = `Broken` (KHÔNG sửa được, chỉ Tái chế) → ô đó rơi về **Mặc định**. Giữa trận giữ tạm 50% chỉ số tới hết màn mới khóa. |
| **Cường hóa & Pity** | Có tỉ lệ thất bại, **không tụt cấp / không vỡ đồ** (chỉ mất phí + nguyên liệu). **`+1%` may mắn dùng chung toàn Lò rèn** (`forge.pityBonus`), reset về `0%` khi thành công (`effectiveChance = Math.min(100, baseChance + pityBonus)`). |
| **Mở rộng vật phẩm** | String ID bất biến (`defId`), `ItemInstance` chỉ lưu dữ liệu động, validator `dataIntegrity.test.ts`, dùng chung `visualKey` + tinting màu vật liệu |
| **Âm thanh** | Hybrid loader (ưu tiên file `.ogg/.mp3/.wav` → fallback Web Audio synth, timeout ngắn, không chặn loading, 4 bus: Master/BGM/SFX/UI) |
| **Visual Pipeline** | Code Three.js (`ArtBuilder`) cho phần silhouette/cel/FX; bạn gửi 2D ref → dựng 3D code; nâng cấp `.glb` sau qua `ModelRegistry` |

---

## 3. Checklist tiến trình phân cấp

### P0 — Khảo sát & Chốt thiết kế
- `[VERIFIED]` **P0.1** Kiểm tra workspace trống (`c:\Users\alitt\Downloads\My Project\skyf`).
- `[VERIFIED]` **P0.2** Tải bản gốc từ Vercel về `reference/index.html` (`1,541,170 bytes`, `6,575 dòng`).
- `[VERIFIED]` **P0.3** Phân tích cấu trúc `reference/index.html` (Three.js r160, 2 data URI: font `Russo` + `clouds.webp`, Blob audio worker, 3 key `localStorage`, license SIL OFL 1.1).
- `[DONE]` **P0.4** Chốt stack (Vite + TS + Three.js `0.160.0`), GitHub remote, Firebase để sau, build kép Web + Offline.
- `[DONE]` **P0.5** Chốt chuẩn ghi chú trạng thái đúng (`@purpose`, `@invariants`, `@failureModes`, `@pre/@post/@expectedState`) + `assertInvariant`.
- `[DONE]` **P0.6** Chốt thiết kế mở rộng Action-Arcade Flight RPG (Objective Engine, Skills, lính & Boss 3 cấp).
- `[DONE]` **P0.7** Chốt thiết kế nhân vật chính (HP/MP/EXP, tiền tệ, Shop, phụ kiện HP/MP, Mission Board tự do tăng dần độ khó + nhánh phụ).
- `[DONE]` **P0.8** Chốt giải phẫu 9 ô bộ phận máy bay, cánh trái/phải nhỏ/lớn (`PAIR BONUS`), công thức nguyên liệu logic, độ bền về `0%` → mặc định & tái chế, Forge Pity `+1%` dùng chung không tụt cấp.
- `[DONE]` **P0.9** Chốt chiến lược 2D → 3D, Audio hybrid chống treo & sổ theo dõi `ASSET_TRACKER.md`.
- `[DONE]` **P0.10** Tạo file theo dõi tổng hợp `PROJECT_PLAN.md` (append-only) trong dự án.

---

### M0 — Nền móng kỹ thuật & Tách sạch `reference/index.html` (100% Parity)

#### M0.1 — Khởi tạo dự án & Build Pipeline
- `[VERIFIED]` **M0.1.1** Khởi tạo `package.json`, `tsconfig.json`, `.gitignore` và cài đặt `three@0.160.0`, `@types/three`, `vite`, `vite-plugin-singlefile`, `typescript`, `vitest`. *(Đã cài Node.js LTS `v26.15.1` + `npm 11.21.3` và `npm install` thành công: 53 packages.)*
- `[VERIFIED]` **M0.1.2** Cấu hình `vite.config.ts` (web bundle `dist/` cho Firebase Hosting) và `vite.config.offline.ts` (`dist-offline/index.html` single-file). *(Cả 2 build pass.)*
- `[VERIFIED]` **M0.1.3** Tạo `firebase.json` + `.firebaserc.example` (chưa kết nối project Firebase thật). *(JSON verified hợp lệ.)*
- `[DONE]` **M0.1.4** Tạo `.github/workflows/ci.yml` chạy `typecheck`, `test`, `build`, `build:offline`.
- `[VERIFIED]` **M0.1.5** Khởi tạo Git (nếu chưa có) và gắn remote `origin` → `https://github.com/tdangw/skyf.git`.

#### M0.2 — Tách Asset gốc & Lập sổ theo dõi Asset
- `[VERIFIED]` **M0.2.1** Tách font `Russo` base64 → `src/assets/fonts/RussoOne-Regular.ttf` và giữ nguyên giấy phép `src/assets/fonts/OFL.txt`. *(TTF `36,816 bytes`, magic `00 01 00 00`, SIL OFL 1.1 preserved.)*
- `[VERIFIED]` **M0.2.2** Tách texture `cloudImage` base64 → `src/assets/textures/clouds.webp`. *(WebP `377,202 bytes`, magic `RIFF..WEBP`.)*
- `[VERIFIED]` **M0.2.3** Tách CSS (dòng `8–334`) → `src/ui/styles/main.css` (dùng `@font-face` trỏ tới asset mới). *(Không còn base64 font trong CSS.)*
- `[DONE]` **M0.2.4** Tạo shell `index.html` sạch (giữ DOM ID gốc + comment bản quyền SIL OFL 1.1).
- `[DONE]` **M0.2.5** Tạo `ASSET_TRACKER.md` ở root và `src/config/assetManifest.ts` đồng bộ ID, trạng thái, `BLOCKING/NON_BLOCKING`, fallback.

#### M0.3 — Khung Core, Types, Contract & Unit Tests
- `[DONE]` **M0.3.1** Tạo `src/core/assert.ts` (`assertInvariant` dev-only).
- `[DONE]` **M0.3.2** Tạo `src/core/EventBus.ts` (typed event map cho Simulation ↔ Systems ↔ Audio ↔ UI).
- `[DONE]` **M0.3.3** Tạo `src/core/math.ts` & `src/core/constants.ts` (palette `#201A25`, `#FFF1D1`, `#FFBF20`, `#EF3618`, turquoise...).
- `[DONE]` **M0.3.4** Tạo `src/types/` (interfaces chuẩn cho `GameState`, `Aircraft`, `ItemDef`, `ItemInstance`, `PartSlot`, `MaterialDef`, `RecipeDef`, `ForgeState`, `SkillDef`, `ObjectiveDef`, `EnemyDef`, `BossPhaseDef`, `AudioManifest`, `SaveV2`).
- `[DONE]` **M0.3.5** Tạo `src/audio/AudioManifest.ts` (danh mục `SoundId` + fallback policy).
- `[DONE]` **M0.3.6** Tạo `src/config/materials.ts` (khung dữ liệu nguyên liệu vật lý: `scrap`, `aluminum`, `carbon`, `titanium`, `quartzGlass`, `brassCoil`, `fuelCell`, `barrelKit`, `servoKit`, `crystalShard`, `crystal`).
- `[DONE]` **M0.3.7** Viết `src/tests/dataIntegrity.test.ts` (kiểm tra trùng ID, foreign key, công thức tái chế, bất biến Forge Pity `+1%` & reset về `0%`).
- `[VERIFIED]` **M0.3.8** Chạy gate kiểm chứng M0.3: `npm run typecheck`, `npm test`, `npm run build`, `npm run build:offline`. *(PASS toàn bộ: `TYPECHECK=0`, `TEST=0` 8/8 passed, `BUILD=0` 566ms, `OFFLINE=0` 264ms → `dist-offline/index.html` 87.72 kB.)*

#### M0.4 — Tách toàn bộ logic `reference/index.html` sang Modules (Giữ 100% gameplay gốc)
- `[VERIFIED]` **M0.4.1** *Config & Save:* `config/aircraft.ts`, `config/weapons.ts`, `config/missions.ts`, `config/difficulties.ts`, `config/kits.ts`, `config/weather.ts`, `core/SaveManager.ts` (tương thích 3 key cũ + Save v2 migration). *(Test 14/14 passed, typecheck/build/offline pass.)*
- `[DONE]` **M0.4.2** *Engine:* `core/GameState.ts`, `engine/Renderer.ts`, `engine/GameLoop.ts` (`dt <= 1/90s`, adaptive pixelRatio). *(Còn `InputManager.ts`, `MouseFlight.ts`, `ObjectPool.ts` sẽ tách dần từ `runtime/legacyEngine.js`.)*
- `[VERIFIED]` **M0.4.2b** *Playable Baseline (Strangler Fig):* Tách toàn bộ runtime 3D gốc sang `src/runtime/legacyEngine.js` (`289 KB`, dùng `three@0.160.0` từ npm + `clouds.webp` qua Vite import + `main.css` + font `Russo`), nối vào `src/main.ts`. Build kép PASS (`dist/` + `dist-offline/index.html` `1.28 MB`, nhỏ hơn bản gốc `1.54 MB`).
- `[TODO]` **M0.4.3** *Audio:* `audio/audio.worker.ts` (tách `forgeSounds` có Blob fallback cho offline) & `audio/AudioEngine.ts` (hybrid file + synth, timeout ngắn, `missingCache`, 4 bus).
- `[DONE]` **M0.4.3a** Tạo `audio/AudioEngine.ts` với bus Master/Music/SFX/Ambience, shared compressor, API chỉnh mức âm lượng và pause/mute; nối SFX và engine/wind loop của runtime vào đúng bus. Worker/file fallback vẫn nằm trong M0.4.3.
- `[TODO]` **M0.4.4** *Rendering:* `shaders/celShader.ts`, `shaders/oceanShader.ts`, `shaders/fxShaders.ts`, `geometry/ArtBuilder.ts`, `models/ModelRegistry.ts`, `models/pilot.ts`, `models/aircraft.ts`, `models/enemies.ts`, `models/flagship.ts`, `models/structures.ts`, `environment/SkyAndWeather.ts`, `environment/Clouds.ts`, `environment/BrassBay.ts`, `effects/Particles.ts`, `effects/GunRangeFX.ts`.
- `[TODO]` **M0.4.5** *Gameplay:* `FlightPhysics.ts`, `CameraController.ts`, `WeaponSystem.ts`, `CombatSystem.ts`, `DestructionSystem.ts`, `CollisionSystem.ts`, `AISystem.ts`, `PursuitSystem.ts`, `MissionController.ts`.
- `[TODO]` **M0.4.6** *UI:* `icons/svgIcons.ts`, `HudCanvas.ts`, `HangarScreen.ts`, `MissionBoard.ts`, `GunRangePanel.ts`, `PauseAndResults.ts`, `OverlayManager.ts`, `main.ts`.

#### M0.5 — Kiểm chứng Parity M0 & Đẩy GitHub
- `[TODO]` **M0.5.1** Verify cảnh Hangar (Orc pilot, Red Jackal, Dreadjaw, test fire) khớp bản gốc.
- `[TODO]` **M0.5.2** Verify 4 mission gốc × 3 độ khó, 3 máy bay, 4 special, 9 combo upgrade, Gun Range, mouse/keyboard/touch, pause/restart, save/reload.
- `[TODO]` **M0.5.3** Verify cả `dist/` (preview server) lẫn `dist-offline/index.html` (mở trực tiếp offline).
- `[TODO]` **M0.5.4** Commit sạch và push mốc M0 lên `https://github.com/tdangw/skyf.git`.

---

### M1 — Objective Engine, Loot Drops, Pilot XP/Level & Save v2
- `[TODO]` **M1.1** Xây `systems/ObjectiveEngine.ts` hỗ trợ plugin ghép nối (`eliminate`, `collect_item`, `upgrade_gear`, `defeat_boss` + tương thích `escort`, `destroy_structure`, `gate_race`).
- `[TODO]` **M1.2** Xây `systems/LootSystem.ts` & 3D `WorldPickup` (EXP, GOLD, HP, MP, SHARD, nguyên liệu, blueprint) — tự hút gần + kéo bằng Harpoon.
- `[TODO]` **M1.3** Xây `systems/ProgressionSystem.ts` (Pilot `level`, `EXP`, `skillPoints`, `HP/MP/EXP`, `FinalStats` aggregation).
- `[TODO]` **M1.4** Nâng `SaveManager` lên `schemaVersion: 2` (migration an toàn từ 3 key cũ + fallback `unknown defId` + stub `CloudSyncAdapter`).
- `[TODO]` **M1.5** Chuyển đổi Mission Board sang dạng tự do có **Main Missions** (tăng độ khó dần) + **Side Contracts** (cày tiền/vật liệu/tinh thể) + nhiệm vụ nâng cấp/thu thập.
- `[TODO]` **M1.6** Test unit + runtime M1 (`dataIntegrity`, save migration, pickup, XP/level up).

---

### M2 — Active Skills (MP), Passive Tree & Roster lính mới
- `[TODO]` **M2.1** Xây `config/skills.ts` & `systems/SkillSystem.ts` (`MP`, cooldown, `CDR`, không trùng phím lái).
- `[TODO]` **M2.2** Triển khai đợt kỹ năng chủ động đầu tiên: `Aegis Dome`, `EMP Nova`, `Field Repair`, `Phase Dash`, `Overdrive Core`.
- `[TODO]` **M2.3** Xây 3 nhánh Passive Tree (`Striker`, `Ironclad`, `Tinkerer`) + `ui/SkillTreePanel.ts`.
- `[TODO]` **M2.4** Thêm **Perfect Roll (`GRAZE`)** (hồi Boost + MP + giảm Heat) và vùng nhiệt **`REDLINE` (80–95%)**.
- `[TODO]` **M2.5** Mở rộng `config/enemies.ts` & `AISystem` thêm các loại lính: `Sniper`, `Shielder`, `Repair Blimp`, `Swarm Locust`, `Minelayer`, `Heavy Gunship`.
- `[TODO]` **M2.6** Cập nhật `ASSET_TRACKER.md` cho SFX/icon skill & enemy mới.

---

### M3 — 9 ô Bộ phận Máy bay, Độ bền, Shop, Forge Pity & Phụ kiện HP/MP
- `[TODO]` **M3.1** Xây `config/equipment.ts` & `config/recipes.ts` đầy đủ 9 ô (`fuselage`, `wingLeft`, `wingRight`, `tail`, `engine`, `canopy`, `primaryWeapon`, `specialWeapon`, `core`) + biến thể **Cánh Nhỏ / Lớn** + `PAIR BONUS`.
- `[TODO]` **M3.2** Triển khai **Độ bền (Durability)** theo bộ phận trúng đạn + phạt rơi máy bay; `0%` giữ tạm 50% tới hết màn, về Hangar khóa `Broken` (chỉ Tái chế) & tự rơi về **Mặc định (vô hạn độ bền)**.
- `[TODO]` **M3.3** Xây `systems/CraftingSystem.ts`: chế tạo, cường hóa `+0 → +10` với **Forge Pity `+1%` dùng chung**, ghép `10 SHARD → 1 CRYSTAL`, tái chế (`Salvage` cả đồ `Broken`), khóa bảo vệ đồ quý (`Lock Item`).
- `[TODO]` **M3.4** Xây **Shop** (mua trang bị theo Tier, **Sửa lẻ / Sửa tất cả**, mua phụ kiện tiêu hao `Repair Kit HP`, `Energy Cell MP`, `Coolant Flush`) + `Quick Belt` dùng trong trận.
- `[TODO]` **M3.5** Xây giao diện **`ui/CharacterPanel.ts`**, **`ui/ShopPanel.ts`**, **`ui/ForgePanel.ts`** (có filter/sort/search, Item Diff Tooltip, thanh hiển thị `baseChance + pityBonus`).
- `[TODO]` **M3.6** Liên kết hình dáng 3D cơ bản theo `visualKey` + tinting (*Nhôm / Carbon / Titan*) trên máy bay Hangar & trong trận.
- `[TODO]` **M3.7** Viết test đầy đủ cho công thức Durability, Fallback Mặc định, Pity `+1%` (đặc biệt case đạt `100%` tuyệt đối), Salvage, Shop balance.

---

### M4 — Boss 3 cấp (`miniboss` / `boss` / `megaboss`)
- `[TODO]` **M4.1** Xây `systems/BossPhaseMachine.ts` (Phase transitions, telegraph, weakpoints, stun/interrupt bằng EMP/Tesla, breakup sequence).
- `[TODO]` **M4.2** Nâng cấp Boss gốc (`Dreadjaw MK-II` đa phase + `Black Aces` rework thành các chiến thuật riêng biệt).
- `[TODO]` **M4.3** Thêm **Mini-Boss** đầu tiên (rớt nguyên liệu Tier 2–3 + `SHARD`).
- `[TODO]` **M4.4** Thêm **Mega-Boss** đa tầng *(phối hợp phá mục tiêu + né telegraph + rớt `CRYSTAL` & Blueprint hiếm — kiểm tra `ASSET_TRACKER.md` nếu cần 2D concept art `BLOCKING`)*.
- `[TODO]` **M4.5** Xây `ui/BestiaryPanel.ts` (sổ tay quái/boss, điểm yếu, drop table).

---

### M5 — Mở rộng Biome, Nâng cấp Hình ảnh/Âm thanh & Firebase
- `[TODO]` **M5.1** Thêm `config/biomes.ts` & biome mới (`Smelter Foundry` hoặc `Thunder Spire` có yếu tố môi trường ảnh hưởng gameplay).
- `[TODO]` **M5.2** Thay dần icon SVG / chân dung bằng **2D artwork vẽ tay** và model `.glb` nâng cấp qua `ModelRegistry` theo `ASSET_TRACKER.md`.
- `[TODO]` **M5.3** Bổ sung **file âm thanh rời (BGM + SFX)** vào `public/assets/audio/` và kiểm tra hybrid fallback.
- `[TODO]` **M5.4** Cấu hình **Firebase Hosting** (`.firebaserc`, GitHub Actions deploy tự động) và tùy chọn **Firebase Auth + Firestore Cloud Save** qua `CloudSyncAdapter`.
- `[VERIFIED]` **M5.5** Cấu hình deploy thủ công Firebase Hosting qua `npm run deploy` (build + deploy) hoặc Firebase CLI; giữ GitHub commit/push riêng, không dùng GitHub Actions để deploy Firebase. *(Deploy tới `skyfire-metal` thành công; URL trả HTTP 200.)*

---

### QA — Kiểm thử tổng hợp (Chạy lại ở mỗi mốc lớn)
- `[TODO]` **QA.1** Test `npm run typecheck` + `vitest run` + `npm run build` + `npm run build:offline`.
- `[TODO]` **QA.2** Test đầy đủ luồng Desktop (Mouse-only, Keyboard) & Mobile (Touch, Landscape & Portrait).
- `[TODO]` **QA.3** Test Pause / Focus loss / Restart / Offline (ngắt mạng) / Reload giữ save.
- `[TODO]` **QA.4** Test thiếu file audio/texture → không crash, không treo loading, fallback sạch.
- `[TODO]` **QA.5** Test hiệu năng FPS (dynamic resolution, object pool, `prefers-reduced-motion`).

---

## 4. Nhật ký cập nhật (Append-Only Progress Log)

| Thời gian | Mốc / Mã | Trạng thái | Ghi chú / Bằng chứng |
| :--- | :--- | :--- | :--- |
| 2026-12-26 | `P0.1–P0.3` | `[VERIFIED]` | Đã tải `reference/index.html` (`1,541,170 bytes`, `6,575 dòng`), xác định Three.js `r160`, 2 data URI (`Russo` font + `clouds.webp`), Blob audio worker, 3 key `localStorage`, SIL OFL 1.1. |
| 2026-12-26 | `P0.4–P0.9` | `[DONE]` | Đã chốt toàn bộ quyết định kiến trúc, RPG, nhân vật chính, độ bền, 9 ô bộ phận, nguyên liệu, Forge Pity `+1%` dùng chung, audio fallback và `ASSET_TRACKER.md`. |
| 2026-12-26 | `P0.10` | `[DONE]` | Khởi tạo `PROJECT_PLAN.md` (append-only, checklist phân cấp gắn mã trạng thái) trực tiếp trong workspace. Sẵn sàng bắt đầu `M0.1`. |
| 2026-12-26 | `M0.1–M0.3.7` | `[DONE]` | Tạo toàn bộ config (`package.json`, `tsconfig.json`, `vite.config.ts`, `vite.config.offline.ts`, `firebase.json`, `.firebaserc.example`, `.github/workflows/ci.yml`), init Git + remote `origin` (`https://github.com/tdangw/skyf.git`), tách thành công `RussoOne-Regular.ttf` (`36,816 B`), `OFL.txt`, `clouds.webp` (`377,202 B`), `main.css`, `index.html`, tạo `ASSET_TRACKER.md`, `src/config/assetManifest.ts`, `src/core/`, `src/types/`, `src/audio/AudioManifest.ts`, `src/config/materials.ts`, `src/tests/dataIntegrity.test.ts`, `src/main.ts`. Verify JSON/TTF/WebP/CSS/OFL pass bằng Python 3.13.17. |
| 2026-12-26 | `M0.3.8` | `[BLOCKED]` | Máy chưa có `node`/`npm` trong PATH (chỉ có Git `2.56.1` và Python `3.13.17`). Cần cài Node.js LTS rồi chạy `npm install`, `npm run typecheck`, `npm test`, `npm run build`, `npm run build:offline`. |
| 2026-12-26 | `M0.3.8` | `[VERIFIED]` | Đã cài Node.js LTS `v26.15.1` (`npm 11.21.3`) qua `winget`, `npm install` (53 packages, 14s). Pass toàn bộ gate: `typecheck` (0 lỗi), `vitest run` (8/8 passed), `build` (`dist/`, 566ms), `build:offline` (`dist-offline/index.html` 87.72 kB, 264ms). Đã mở khóa `M0.4`. |
| 2026-12-26 | `M0.4.1` | `[VERIFIED]` | Tách chính xác dữ liệu gốc từ `reference/index.html` sang `config/aircraft.ts`, `config/weapons.ts`, `config/missions.ts`, `config/difficulties.ts`, `config/kits.ts`, `config/weather.ts` và `core/SaveManager.ts` (migration 3 key cũ → Save v2, `noopCloudSync`). Thêm `src/tests/configAndSave.test.ts`. Gate pass: `typecheck=0`, `vitest=14/14 passed`, `build=0`, `offline=0`. (Còn `config/ai.ts` & `core/GameState.ts` sẽ tách cùng `M0.4.2`/`M0.4.5`.) |
| 2026-12-26 | `M0.4.2 / M0.4.2b` | `[VERIFIED]` | Tạo `core/GameState.ts`, `engine/Renderer.ts`, `engine/GameLoop.ts`, `src/vite-env.d.ts`, `src/runtime/legacyEngine.js` (`289 KB`) + `legacyEngine.d.ts`, nối vào `src/main.ts`. Game đã chạy full giao diện 3D gốc (Hangar + Orc + Dreadjaw + 4 Mission + Audio + HUD). Gate pass: `typecheck=0`, `vitest=14/14 passed`, `build=0` (`dist/` 1.27s, chunk `three` riêng), `offline=0` (`dist-offline/index.html` `1,278.08 kB`, 1.36s). |
| 2026-12-26 | `R1-PLAN` | `[DONE]` | Phân tích & bổ sung yêu cầu mới (append-only): đổi tên/phong cách (Skyfire...), chế độ `corridor` tiến thẳng tới Boss + địch bay qua mặt quay ngược tấn công, chướng ngại vật (thiên thạch/mảnh vỡ/thùng nổ), vật phẩm rơi + tự hút + Buff tạm thời (`+Damage`, `Shield`, `Wingman Drone`), đa ngôn ngữ `vi/en` (`src/i18n/`). Đã kiểm tra thực tế `RussoOne-Regular.ttf` **thiếu 13 ký tự tiếng Việt** (`ơ, ư, Ơ, Ư, ả, ạ, ế, ệ, ộ, ở, ử, ữ, ỹ`) → cần bổ sung font tiếng Việt local. Chờ người dùng chốt 4 câu hỏi trước khi bắt tay code R1/M1. |
| 2026-12-27 | `R1.1` | `[DONE]` | Đã chốt SKYFIRE; giữ dieselpunk ấm và bổ sung cyberpunk/neon cyan. Cập nhật logo canvas, title/metadata, package description và điểm nhấn HUD. Không thêm asset file ở phase này nên ASSET_TRACKER không đổi. |
| 2026-12-27 | `R1.1-REVISION` | `[DONE]` | Theo góp ý, thay wordmark cũ bằng biểu trưng vector SKYFIRE riêng (thép tối, lõi lửa, cánh cyan plasma), thêm favicon SVG, thiết kế lại launcher/nút và đồng bộ ASSET_TRACKER + assetManifest. Build web/offline pass; favicon được nhúng data URI để bản offline vẫn một file. |
| 2026-12-27 | `R1.2` | `[IN_PROGRESS]` | Đã thêm i18n `vi/en`, mặc định `vi`, lưu locale trong Save v2 và nút chuyển ngôn ngữ ở Hangar/Pause; thêm kiểm tra độ đầy đủ key dịch. `typecheck`, `build`, `build:offline` pass. Font local R1.2.2 đang BLOCKED vì DNS workspace không phân giải GitHub sau hai lần thử; đã để Tahoma fallback. Chưa chạy unit test. |
| 2026-12-27 | `R1.2.2` | `[DONE]` | Tìm thấy font người dùng cung cấp trong `Be_Vietnam_Pro.zip`; thêm Regular, Bold và OFL vào `src/assets/fonts/`, đăng ký asset manifest/tracker và nối local `@font-face`. |
| 2026-12-27 | `R1.2` | `[VERIFIED]` | Hoàn tất bản dịch UI tiếng Việt/Anh, lưu locale vào Save v2, nhúng Be Vietnam Pro Regular/Bold và kiểm tra map dịch. Gate pass: typecheck, 16/16 unit tests, web build và offline single-file build. |
| 2026-12-27 | `R1.3-DESIGN-APPROVED` | `[DEFERRED]` | Corridor đã được triển khai và thử, nhưng sau trải nghiệm người dùng yêu cầu BLACK ACES quay lại arena bay tự do vì môi trường không theo kịp quãng đường corridor và encounter khó tiêu diệt trong tầm bắn. Quyết định mới được ghi ở R1.8.6. |

---

## 5. Bổ sung phạm vi R1 (Append-Only — Không ghi đè mục cũ)

### R1.1 — Đổi tên & Khác biệt hóa Phong cách (`Rebrand & Visual Identity`)
- `[DONE]` **R1.1.1** Chốt tên thương hiệu mới (đề xuất: **SKYFIRE** / **SKYFORGE** / **CLOUDFIRE** / **ASHEN WINGS** / **FLARESTORM**).
- `[DONE]` **R1.1.2** Chốt bảng màu & phong cách khác biệt so với *Sky Raiders* (palette, logo canvas mới, khung HUD riêng, đề-can máy bay). *(Biểu trưng SVG riêng; launcher/nút thép tối, cam lửa, cyan plasma.)*
- `[DONE]` **R1.1.3** Cập nhật title, metadata, `package.json` description, logo và `ASSET_TRACKER.md`.
- `[DONE]` **R1.1.4** Tạo icon ứng dụng SKYFIRE dạng SVG và nhúng favicon tương thích cả web lẫn bản offline single-file.

### R1.2 — Đa ngôn ngữ Tiếng Việt / Tiếng Anh (`src/i18n/`)
- `[VERIFIED]` **R1.2.1** Kiểm tra glyph tiếng Việt trong `src/assets/fonts/RussoOne-Regular.ttf` → **thiếu 13 ký tự** (`ơ, ư, Ơ, Ư, ả, ạ, ế, ệ, ộ, ở, ử, ữ, ỹ`).
- `[DONE]` **R1.2.2** Thêm font tiếng Việt đậm cục bộ (ví dụ `Chakra Petch` / `Barlow Condensed` / `Be Vietnam Pro` OFL `.ttf`/`.woff2` vào `src/assets/fonts/` để chạy offline không lỗi dấu). *(Đã thêm Be Vietnam Pro Regular/Bold + OFL từ file bạn cung cấp; tải trực tuyến không còn cần thiết.)*
- `[DONE]` **R1.2.3** Xây `src/i18n/types.ts`, `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/i18n/index.ts` (`t(key, params)` + lưu `locale: 'vi' | 'en'` vào `SaveDataV2`).
- `[DONE]` **R1.2.4** Thêm nút chuyển ngôn ngữ **`VI | EN`** trên thanh công cụ Hangar & màn hình Pause.
- `[DONE]` **R1.2.5** Bổ sung test `i18n` vào `dataIntegrity.test.ts` (đảm bảo 100% key `en` và `vi` khớp nhau, không thiếu bản dịch).

### R1.3 — Chế độ màn chơi tiến về phía trước (`flightMode: 'corridor'`)
> **ARCHIVED / CHỈ LÀ LỊCH SỬ.** Các mục bên dưới ghi lịch sử thử nghiệm corridor. Không mission nào dùng mode này. Theo quyết định R1.8.9, runtime/config và test chuyên biệt đã được gỡ khỏi source; giữ phần mô tả lịch sử này theo nguyên tắc append-only. Không khôi phục corridor nếu người dùng chưa duyệt lại.
- `[DONE]` **R1.3.1** Mở rộng `flightMode: 'arena' | 'corridor'` trong `config/missions.ts` & `core/GameState.ts` (giữ `arena` cho màn tự do, thêm `corridor` kiểu bắn máy bay tiến thẳng về phía trước). *(Ba mission giữ arena; BLACK ACES được đánh dấu corridor. Runtime chọn mode theo mission; chuyển động corridor sẽ bật ở R1.3.2.)*
- `[DONE]` **R1.3.2** Bộ điều khiển hành lang `X/Y` tiến theo trục `-Z`: lạng lách mượt, roll/boost né đạn, thanh tiến trình quãng đường `0% → 100%` tới Boss. *(Thêm giới hạn trục, vận tốc né và tiến độ; controller sẽ bật sau khi R1.3.3 chặn spawn/đòn đánh từ sau lưng.)*
- `[DONE]` **R1.3.3** AI **`turnbackBehavior`** cho địch bay qua mặt: `despawn` | `u_turn_front` (vòng quay lại phía trước) | `flank_rear` (cảnh báo sau lưng + bắn rải rồi vọt lên lại), giới hạn số chiếc quay lại đồng thời để công bằng. *(BLACK ACES spawn wave trước mặt, cảnh báo wave, không có spawn/đòn đánh từ sau; địch phụ dư bị despawn. Phần `flank_rear` đã được thay bằng ràng buộc R1.3.7.)*
- `[DONE]` **R1.3.4** Chuyển cảnh mượt từ đoạn hành lang `100%` vào **Boss Phase Arena** trước mặt; hạ Boss là qua màn. *(Ở 100%, tiến độ khóa tại 100%, tốc độ tiến dừng và encounter cuối BLACK ACES được dựng phía trước, giữ linked escort/shield; hạ leader kết thúc mission.)*
- `[DEFERRED]` **R1.3.5** Chỉ mission 4 `BLACK ACES` dùng corridor; ba mission còn lại tiếp tục `arena` bay tự do như hiện tại. *(Quyết định corridor được hoãn tại R1.8.6; hiện cả bốn mission dùng arena.)*
- `[DONE]` **R1.3.6** Corridor giữ góc bám phía sau 3D hiện tại; máy bay tự tiến, người chơi chỉ điều khiển né theo X/Y trong giới hạn hành lang. Không có spawn hoặc sát thương từ sau lưng. *(Giữ `follow()` camera phía sau, hướng tiến -Z và controller khóa X/Y; wave spawn trước mặt, AI không bắn khi vượt qua phía sau.)*
- `[DONE]` **R1.3.7** Địch xuất hiện từng wave ở phía trước, giữ khoảng cách bắn giao tranh. Địch flank có thể vòng rộng nhưng phải quay lại phía trước; cảnh báo và giới hạn số địch áp sát đồng thời. Giữ encounter khiên escort/thủ lĩnh Black Aces hiện có ở wave cuối. *Làm rõ và thay thế phần “bắn rải phía sau” trong R1.3.3: địch không được spawn hoặc gây sát thương từ phía sau.* *(Giới hạn hai địch áp sát gần nhất; các địch còn lại giữ phía trước, wave cuối giữ linked escort/shield. Không có spawn hoặc gây sát thương từ sau.)*

### R1.4 — Chướng ngại vật trên không (`Obstacles`)
> **ARCHIVED WITH R1.3.** ObstacleSystem từng chỉ chạy trong corridor và đã được gỡ ở R1.8.9; nội dung bên dưới chỉ là lịch sử, không phải gameplay milestone đang chờ làm.
- `[DONE]` **R1.4.1** Xây `systems/ObstacleSystem.ts` với 3 loại: `indestructible` (trụ thép/vách đá/xác tàu), `destructible` (thiên thạch/mảnh vỡ/thùng nhiên liệu nổ dây chuyền → rớt loot), `hazard` (sét/luồng lửa báo trước). *(Tích hợp pillar, debris, fuel drum có chain reaction, hazard telegraph 1,2 giây, collision và loot scrap vào corridor.)*
- `[DONE]` **R1.4.2** Ràng buộc công bằng: khe hở tối thiểu `>= 3×` sải cánh máy bay, spawn đủ xa (`>= 380–520 m`) để luôn né/phá kịp. *(Obstacle policy đặt spawn 480 m, clearance lớn nhất để vượt qua obstacle là 147 m so với yêu cầu 40,02 m cho aircraft wingspan 13,34 m; có invariant và test.)*

### R1.5 — Vật phẩm rơi ra, Tự hút (`Magnet`) & Vật phẩm Buff trong trận
- `[DONE]` **R1.5.1** Triển khai `systems/LootSystem.ts` + 3D `WorldPickup` (EXP, GOLD, HP, MP, SHARD, nguyên liệu, blueprint) hiển thị trong arena và sẵn sàng cho corridor. *(Địch rơi loot 3D; thu bằng va chạm, lưu EXP/GOLD/nguyên liệu/mảnh/blueprint vào Save v2; HP hồi giáp, MP giảm nhiệt. Nhánh chuyển động corridor đã có trong API; sẽ được nối vào flightMode ở R1.3.)*
- `[DONE]` **R1.5.2** Cơ chế **Auto-Magnet**: bay vào bán kính `pickupRadius` → vật phẩm tự tăng tốc hút về máy bay + âm thanh `fx_pickup_loot` (riêng `corridor` trôi chậm theo trục `Z` và hút rộng `X/Y`). *(LootSystem tăng tốc pickup trong bán kính 42 m, có giới hạn tốc độ; corridor giảm tốc độ Z và ưu tiên hút X/Y. Âm thanh pickup dùng synth `latch` sẵn có qua ID `fx_pickup_loot`.)*
- `[DONE]` **R1.5.3** Thêm **Combat Buff Pickups** tạm thời trong trận: *(Ba buff chính đã có pickup, hiệu lực tạm thời và icon vật phẩm riêng. Buff Damage cộng tầng đến +75%, Shield hấp thụ sát thương, Wingman bay kẹp cánh tự bắn.)*
  - `buff_damage` (`+Damage` / Overcharge tạm thời, có thể cộng tầng tạm)
  - `buff_shield` (`Shield / Aegis` hấp thụ sát thương & bảo vệ độ bền trang bị)
  - `buff_wingman` (`Wingman Drone` — máy bay con bay kẹp cánh tự bắn phụ)
  - `buff_magnet` *(gợi ý)*: hút toàn bộ loot đang có trên màn hình
  - `buff_rapid` *(gợi ý)*: tăng tốc bắn + giảm heat tạm thời
- `[DONE]` **R1.5.4** HUD hiển thị icon + thanh thời gian buff đang hoạt động & badge `Lv` súng tạm. *(HUD vẽ icon riêng cho Overcharge/Aegis/Wingman, đồng hồ đếm ngược và thanh thời lượng; Overcharge hiển thị badge `GUN Lv 1–3`.)*

### R1.6 — Thụ hưởng vào tiến trình M1 & M3 (lộ trình ưu tiên đề xuất)
- `[DEFERRED]` **R1.6.1** *(Historical corridor playtest sample)* Đã từng ghép loot/buff với **R1.3/R1.4 corridor** cho BLACK ACES. Corridor đã bị loại khỏi gameplay tại R1.8.6; loot/buff arena vẫn giữ nguyên.
- `[DEFERRED]` **R1.6.2** Nhảy thẳng từ R1.5 sang M3 Shop/Forge được hoãn để hoàn thành dữ liệu/progression M1 trước. Shop, Forge và Character Panel vẫn là mục tiêu M3, không bị hủy.

### R1.7 — FPS Overlay & Ignore Rules
- `[TODO]` **R1.7.1** Thêm đồng hồ FPS nhẹ, bật/tắt bằng nút UI và phím backtick (`), giữ trạng thái hiển thị khi chuyển giữa Hangar/Pause/gameplay.
- `[VERIFIED]` **R1.7.2** Rà soát `.antigravityignore` để bỏ qua dependency, output build, lockfile và log không cần đưa vào ngữ cảnh. *(Đã có cấu hình `node_modules/`, `package-lock.json`, `dist/`, `build/`, `.vite/`, `.git/` và log npm/yarn.)*

### Quy ước bản dịch (bổ sung R1.2)
- Giữ nguyên tiếng Anh với tên chế độ/nhiệm vụ, tên độ khó và tên riêng trong game (ví dụ: `RAID`, `TIME TRIAL`, `ESCORT`, `BOUNTY`, `ROOKIE`, `RAIDER`, `ACE`, `BLACK ACES`, `DREADJAW`).
- Giữ nguyên thuật ngữ chuyên ngành và nhãn sản phẩm đã được chọn bằng tiếng Anh, gồm `Credits`, `Settings`, `Shop`, `Forge`, `Three.js`, tên license và tên riêng; không dịch thành từ tiếng Việt nếu làm mất cách gọi chuẩn.
- Dịch nhãn mô tả, mục tiêu, hướng dẫn và nội dung thông thường sang tiếng Việt theo đúng ngữ cảnh.

### Nhật ký bổ sung (Append-Only)
| 2026-12-26 | `R1.5.1` | `[DONE]` | Thêm `systems/LootSystem.ts`, pickup 3D rơi từ địch cho loại EXP/GOLD/HP/MP/SHARD/nguyên liệu/blueprint, thu bằng va chạm và lưu phần thưởng tiến trình vào Save v2. Gate pass: `typecheck`, 16/16 test, web build, offline build. Tích hợp corridor sẽ nối ở R1.3. |
| 2026-12-26 | `R1.5.2` | `[DONE]` | Thêm Auto-Magnet bán kính 42 m với gia tốc và tốc độ tối đa; corridor có trôi Z chậm và ưu tiên lực hút X/Y. Pickup phát `fx_pickup_loot` bằng synth cục bộ. Gate pass: `typecheck`, 16/16 test, web build, offline build. |
| 2026-12-26 | `R1.5.3` | `[DONE]` | Thêm Combat Buff Pickup Overcharge (tối đa +75% damage, cộng tầng), Aegis (tối đa 120 shield HP, 12 giây mỗi lần nhặt) và Wingman Drone (12 giây, tự bắn mục tiêu gần). Gate pass: `typecheck`, 16/16 test, web build, offline build. |
| 2026-12-26 | `R1.5.4` | `[DONE]` | Thêm HUD icon và thanh thời gian còn lại cho ba buff; Overcharge hiển thị `GUN Lv 1–3`. Gate pass: `typecheck`, 16/16 test, web build, offline build. |
| 2026-12-26 | `R1.3.1` | `[DONE]` | Khai báo `FlightMode` arena/corridor trong mission config, core state và runtime; chỉ BLACK ACES chọn corridor. Test mode map và GameStateManager. Gate pass: `typecheck`, 17/17 test, web build, offline build. |
| 2026-12-26 | `R1.3.2` | `[DONE]` | Thêm `systems/CorridorFlight.ts` với chuyển động X/Y giới hạn và tiến độ 0–100%; nối controller/HUD vào runtime, chờ R1.3.3 bật cùng encounter phía trước. Test bounds/progress. Gate pass: `typecheck`, 18/18 test, web build, offline build. |
| 2026-12-26 | `R1.3.3` | `[DONE]` | BLACK ACES spawn wave phía trước, cảnh báo wave và giữ địch trong vùng phía trước; `u_turn_front` quay lại phía trước, địch phụ vượt quota bị despawn, không phát đạn khi nằm sau. Gate pass: `typecheck`, 19/19 test, web build, offline build. |
| 2026-12-26 | `R1.3.4` | `[DONE]` | Khi tiến độ corridor đạt 100%, dừng tiến, dựng wave cuối BLACK ACES phía trước với escort/shield; hạ leader kết thúc mission. Gate pass: `typecheck`, 19/19 test, web build, offline build. |
| 2026-12-26 | `R1.3.5` | `[VERIFIED]` | Kiểm tra cấu hình mode cho đủ bốn mission: METAL STORM/GATE CRASH/SKY FREIGHT giữ arena, BLACK ACES dùng corridor. Gate pass: 19/19 test, web/offline build. |
| 2026-12-26 | `R1.3.6` | `[DONE]` | Giữ camera bám sau, tiến tự động -Z và né X/Y có giới hạn; spawn/AI giữ quy tắc phía trước. Gate pass: `typecheck`, 19/19 test, web build, offline build. |
| 2026-12-26 | `R1.3.7` | `[DONE]` | Giới hạn hai địch áp sát cùng lúc, giữ các địch khác phía trước; cảnh báo wave và linked escort/shield ở wave cuối được giữ. Gate pass: `typecheck`, 20/20 test, web build, offline build. |
| 2026-12-26 | `R1.4.1` | `[DONE]` | Thêm `ObstacleSystem.ts` với indestructible pillar, destructible rock/fuel drum (chain reaction + scrap loot), và hazard có telegraph; chỉ hoạt động trong corridor. Gate pass: `typecheck`, 23/23 test, web build, offline build. |
| 2026-12-26 | `R1.4.2` | `[DONE]` | Khóa spawn distance 480 m (range 380–520 m) và kiểm tra lane clearance 147 m >= 3× wingspan tối đa 13,34 m; thêm invariant và test. Gate pass: `typecheck`, 24/24 test, web build, offline build. |
| 2026-12-26 | `R1.6.1` | `[DONE]` | Hoàn thành corridor sample BLACK ACES với R1.3/R1.4 và đủ loot, magnet, buff, wingman từ R1.5. Gate pass: `typecheck`, 24/24 test, web build, offline build. |

### R1.8 — Mobile Input, Loot Motion, Settings & Credits (đã chốt hướng)
- `[DONE]` **R1.8.1** Sửa input touch đa điểm: mỗi pointer có trạng thái riêng, `pointerup/cancel/lostpointercapture` chỉ thả đúng nút và nhiều pointer cùng một action không làm phím nhả sớm. `typecheck` và 24/24 test pass; kiểm thử thiết bị mobile thực tế vẫn thuộc QA.2.
- `[DONE]` **R1.8.2** Loot bật/nảy bằng impulse và gravity có damping, sau 1,05 giây mới vào pickup radius thì hút theo cubic Bezier; tái sử dụng vector điều khiển theo pickup, chuyển động dựa trên `dt`. `typecheck` và 25/25 test pass.
- `[DONE]` **R1.8.3** Thêm panel Credits/About song ngữ: ghi nhận dự án gốc của @vib3coded và phát triển tiếp bởi tdangw, có link bài X và không tuyên bố license. `typecheck` và 25/25 test pass.
- `[DONE]` **R1.8.4** Thêm Settings song ngữ, lưu lựa chọn: Master/Music/SFX/Ambience, ngôn ngữ, độ nhạy, chất lượng render (Low/Balanced/High) và giảm hiệu ứng; nối volume sliders vào AudioEngine buses. Music bus sẵn sàng nhưng BGM còn chờ M5.3. `typecheck`, 25/25 test, web build và offline build pass.
- `[DONE]` **R1.8.5** Sửa lỗi BLACK ACES/corridor: đổi `{x,y,z}` từ `corridorSpawnPosition` thành `THREE.Vector3` trước khi gọi `spawnPlane`/`enemy`, tránh `pos.clone is not a function`. `typecheck`, 25/25 test và web build pass.
- `[DONE]` **R1.8.6** Khôi phục riêng `BLACK ACES` về bay tự do như bản gốc. Corridor implementation/config đã được gỡ khỏi source ở R1.8.9; ba mission arena khác không đổi.
- `[DONE]` **R1.8.7** Đồng bộ lại popup Settings/Credits theo khung UI game, gọn cho mobile, mỗi popup một nút X. Credits dùng nhãn Original Concept / Prototype và Build & Extensions; bổ sung Three.js MIT, Russo One SIL OFL 1.1 cùng modal toàn văn lấy từ notice đã đóng gói. Typecheck, 25/25 test, web/offline build pass.
- `[DONE]` **R1.8.8** Đồng bộ BLACK ACES thành arena ở cả config và runtime legacy để khôi phục bay lượn tự do. Nút pursuit mobile nằm bên phải và chạm để bật/tắt; bật giữ trạng thái qua điều khiển joystick, tắt khi pause/blur. Nút PC cũng bật/tắt và giữ trạng thái qua các lượt khóa/hồi chiêu, vẫn cho phép tắt trong cooldown; bàn phím F vẫn giữ để pursuit. Thời lượng khóa và hồi chiêu tiếp tục theo độ khó trên mọi thiết bị. Typecheck, test và build đã xác minh.
- `[VERIFIED]` **R1.8.9** Vì roadmap không có kế hoạch dùng corridor, gỡ nhánh corridor khỏi runtime/config/types/tests, cùng `CorridorFlight`, `ObstacleSystem` và các nhánh loot chỉ dành cho corridor. Giữ mục R1.3/R1.4/R1.6 cũ làm lịch sử append-only và ghi rõ trạng thái archived. Chuẩn hóa tiêu đề popup sang `CREDITS`; giữ nguyên thuật ngữ chuyên ngành, tên chế độ và tên riêng theo quy ước dịch. Gate pass: typecheck, 17/17 tests, web build và offline build.
- `[VERIFIED]` **R1.8.10** Popup kết quả dùng `MISSION COMPLETE!`, detail giữ nguyên tên `BLACK ACES` và câu kết ngắn; bỏ loadout và note trùng `BEST`, giữ Time/Kills/Score/Best cùng tiêu chí sao mở khóa. Heading co theo viewport, text cân dòng; card kết quả có giới hạn chiều cao/cuộn an toàn. Đã rà các popup còn lại: dùng responsive scale và giới hạn chiều cao. Gate pass: typecheck, web build, offline build.

### M3 bổ sung — Pilot Roster & Character Selection (đã chốt hướng)
- `[TODO]` **M3.8** Cho chọn phi công ở Hangar và lưu lựa chọn; mỗi phi công có passive modifier riêng theo các nhóm Speed, Damage, HP và MP. Khai báo dữ liệu trong config để cân bằng mà không gắn chỉ số vào model.
- `[TODO]` **M3.8.1** Thêm Lyly (nữ) làm phi công đầu tiên theo hướng art có thể thay thế; hiện dùng procedural/SVG fallback, chưa chặn gameplay vì chưa có ảnh. Đăng ký portrait/model key để có thể thay asset sau mà không đổi logic chọn phi công.
- `[TODO]` **M3.8.2** Khi thay asset, tải theo registry với fallback, giới hạn kích thước texture/model và kiểm tra FPS trên mobile; ảnh Lyly sẽ bổ sung khi người dùng cung cấp/tạo sau.

### Thứ tự triển khai sau khi chốt
> Danh sách dưới đây là thứ tự lịch sử trước khi các phase R1.8 hoàn thành. Xem “Roadmap đang hoạt động” ngay sau đây để biết thứ tự hiện tại.
1. R1.8.1 mobile touch input.
2. R1.8.2 loot bounce và curved magnet.
3. R1.8.3 Credits/About và R1.8.4 Settings.
4. M1 progression/data trước khi nối Shop/Forge tại M3; sau đó triển khai M3.8 roster cùng Character Panel.

### Roadmap đang hoạt động (nguồn chuẩn)
1. Bắt đầu **M1.1 Objective Engine**.
2. Hoàn thiện **M1.2–M1.6**: tích hợp loot/progression, XP/cấp, save/migration, mission board và kiểm chứng.
3. Tiếp tục **M3.1–M3.7**: equipment, durability, Forge, Shop và giao diện quản lý.
4. Triển khai **M3.8 pilot roster**: chọn phi công ở Hangar và stat modifier; Lyly dùng fallback cho tới khi có artwork. Chưa tự chốt con số modifier của Lyly.
5. BLACK ACES giữ `arena` tự do. Corridor/R1.3/R1.4 không nằm trong roadmap active.

### Nhật ký bổ sung (Append-Only)
| 2026-12-26 | `R1.8 / M3.8 / ASSET` | `[TODO]` | Ghi nhận yêu cầu đã chốt: touch lock+fire đa điểm, loot bounce+curved magnet, Settings đầy đủ, Credits cho @vib3coded và tdangw, phi công có modifier riêng, Lyly là phi công nữ đầu tiên với asset fallback cho tới khi có ảnh. Nguồn: https://x.com/vib3coded/status/2134755055027061119; giấy phép chưa xác minh. |
| 2026-12-26 | `R1.8.1` | `[DONE]` | Tách trạng thái mobile touch theo pointer; xử lý pointerup/cancel/lost capture idempotently và giữ key đến khi pointer cuối cùng của action được thả. `npm run typecheck` pass, `npm test -- --run` 24/24 pass. Chưa xác minh trên thiết bị vật lý. |
| 2026-12-26 | `R1.8.2` | `[DONE]` | Thêm loot pop/bounce có gravity + damping, sau đó cubic Bezier curved magnet trong pickup radius; thêm regression test cho nảy, đường cong và thu đúng một lần. `npm run typecheck` pass, `npm test -- --run` 25/25 pass. |
| 2026-12-26 | `R1.8.3` | `[DONE]` | Thêm panel Credits/About song ngữ ở Hangar, liên kết @vib3coded và bài nguồn X, ghi further development by tdangw. `npm run typecheck` pass, `npm test -- --run` 25/25 pass. |
| 2026-12-26 | `M0.4.3a` | `[DONE]` | Thêm AudioEngine mixer 4 bus và chuyển runtime sound effects sang SFX, engine/wind/prop sang Ambience; giữ default master mix gần mức cũ. `npm run typecheck` pass, `npm test -- --run` 25/25 pass. |
| 2026-12-26 | `R1.8.4` | `[DONE]` | Thêm Settings panel song ngữ với 4 volume buses, lưu local preferences, ngôn ngữ, độ nhạy, render quality cap và reduced effects; web/offline build pass, typecheck pass, test 25/25 pass. BGM sẽ dùng Music bus khi M5.3 thêm nhạc. |
| 2026-12-26 | `R1.8.5` | `[DONE]` | Sửa BLACK ACES corridor wave spawn: convert lane coordinate object sang Three.js Vector3 trước khi truyền vào `spawnPlane`, loại lỗi `pos.clone is not a function`. `npm run typecheck`, 25/25 test, `npm run build` pass. |
| 2026-12-26 | `R1.8.6` | `[DONE]` | Sau phản hồi playtest, đổi riêng BLACK ACES về arena bay tự do; test mission map xác nhận cả bốn mission là arena. Corridor code và phase trước vẫn được giữ để tránh mất công việc đã commit. |
| 2026-12-26 | `PLAN-REBASE` | `[DONE]` | Đặt lại nguồn chuẩn kế hoạch: mọi mission dùng arena; corridor/R1.3/R1.4 và corridor sample R1.6 được đánh dấu archived/deferred, không bật lại nếu chưa được duyệt. Hướng tiếp tục là M1 progression rồi M3 Shop/Forge/Character Panel; giữ nguyên lịch sử và code đã commit. |
| 2026-12-26 | `R1.8.7` | `[DONE]` | Làm lại popup Settings/Credits cho mobile theo style popup game; bỏ nút đóng dưới, giữ X trên; thêm role credits và mở full MIT/OFL notices trong modal. `typecheck`, 25/25 test, web/offline build pass. |
| 2026-12-26 | `R1.8.9` | `[VERIFIED]` | Gỡ mode không còn trong roadmap khỏi runtime/config/types/tests, bỏ `CorridorFlight`/`ObstacleSystem` và các nhánh loot chỉ dùng cho mode đó; giữ các ghi chép trước đây làm lịch sử. Chuẩn hóa popup title thành `CREDITS`. Gate pass: typecheck, 17/17 test, web build và offline build. |
| 2026-12-26 | `R1.8.10` | `[VERIFIED]` | Chuẩn hóa popup thắng về `MISSION COMPLETE!`, dùng `BLACK ACES WIPED OUT.` khi hoàn thành BLACK ACES, bỏ dòng loadout và ghi chú trùng stat; giới hạn title/card theo viewport và giữ nguyên responsive behavior các popup khác. Gate pass: typecheck, web build, offline build. |
| 2026-12-26 | `M5.5` | `[BLOCKED]` | Thêm `npm run deploy` để build rồi deploy Firebase Hosting; cấu hình `.firebaserc` cục bộ trỏ tới `skyfire-metal` (bị `.gitignore` loại khỏi GitHub). `npm run build` pass. Firebase CLI chạy được qua `npx`, nhưng chưa có tài khoản được đăng nhập; cần `npx firebase-tools login` trước khi deploy. Giữ deploy Firebase độc lập với GitHub branch/push như yêu cầu. |
| 2026-12-26 | `M5.5` | `[VERIFIED]` | Sau khi người dùng đăng nhập Firebase CLI, `npm run deploy` build thành công và deploy Hosting tới `skyfire-metal`; `https://skyfire-metal.web.app` trả HTTP 200. Bổ sung `.firebase/` vào `.gitignore` để loại cache CLI khỏi Git. |

