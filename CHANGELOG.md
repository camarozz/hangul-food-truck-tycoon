# K-BITE TYCOON — CHANGELOG

Tài liệu này ghi nhận toàn bộ lịch sử phiên bản, thay đổi kiến trúc, cập nhật cơ chế gameplay và quá trình tái cấu trúc (Refactor) của dự án **K-BITE Tycoon** (`project: kbite`).

---

## [1.5.2] - 2026-12-02: UNIFIED RUST REDUCER (`kbite-core`), WASM PIPELINE & TAURI V2 DESKTOP
### Added
- **Unified Rust Reducer (`kbite-core/src/engine.rs`):** Chuyển toàn bộ game state machine và logic (`GameAction`, `step()`, `StepOutcome`) vào Rust Core với 64 unit tests và `ts-rs` 10.1 (`serde-compat`) tự xuất 57 hợp đồng TypeScript sang `05_Digital_Prototype/src/bindings/`.
- **Dual-Target Build & CI Pipeline:** Bổ sung `wasm-pack` build pipeline (`src/wasm.rs`, `scripts/ensure-wasm.mjs`, `scripts/watch-core.mjs`), root `package.json`, `scripts/vercel-build.sh`, `vercel.json`, và `.github/workflows/ci.yml`.
- **Tauri v2 Desktop Host (`src-tauri/`):** Thêm `cmd_init_state`, `cmd_get_state`, `cmd_step`, `cmd_import_save`, `cmd_export_save`, `tauri-plugin-single-instance`, dev disk hot-reload `gamedata.json`, release embedded JSON, app icons và cấu hình đóng gói NSIS.

### Changed
- **Frontend Thin Renderer:** Kết nối `DataContext`, `GameContext`, `ServingStation` hooks, `RestockStation`, `SettingsMenu`, `App.tsx`, và `types.ts` qua cầu nối đẳng cấu [`05_Digital_Prototype/src/lib/coreBridge.ts`](./05_Digital_Prototype/src/lib/coreBridge.ts) chạy Tauri IPC hoặc WebAssembly.
- **Documentation & Tooling Sync:** Cập nhật `05_Digital_Prototype/README.md`, sửa đường dẫn tương đối trong bộ 7 Trụ Cột (`01_..04_`), `.agents/skills/`, và `KBITE_context_brief.md` / `KBITE_handoff.md`.

---

## [1.5.2-dev] - 2026-11-05: CHUẨN HÓA KIẾN TRÚC CODEX 7 TRỤ CỘT, HANDOFF & AUDIT TỰ ĐỘNG
### Added
- **Kiến trúc Thư mục Codex Chuẩn Hóa:** Khởi tạo [`00_MASTER_CODEX_INDEX.md`](./00_MASTER_CODEX_INDEX.md), [`CHANGELOG.md`](./CHANGELOG.md), và 5 thư mục Trụ Cột:
  - `01_Core_GDD/` (Khôi phục và nâng cấp GDD + Master Codebase Architecture từ lịch sử Git).
  - `02_Economy_and_Progression/` (Sổ cái kinh tế, công thức, chợ đầu mối và hạn sử dụng).
  - `03_Korean_Curriculum_and_SOV/` (Đặc tả máy ngữ pháp SOV, tiểu từ, số Thuần Hàn/Hán-Hàn và kính ngữ).
  - `04_UX_and_Terminal_Bible/` (Đặc tả 8 chủ đề màu CRT và xe tải ASCII).
  - `06_External_and_Archive/_archive/` (Lưu trữ file nháp và phiên bản cũ theo kỷ luật `THMX`).
  - `07_Session_Handoff/` (`KBITE_working_principles.md`, `KBITE_context_brief.md`, `KBITE_handoff.md`, `sessions/`).
- **Công cụ Kiểm toán Tự động (`npm run audit`):** Bổ sung [`scripts/audit-data.mjs`](./scripts/audit-data.mjs) kết hợp `tsc --noEmit` để tự động đối chiếu tính toàn vẹn giữa `public/data/gamedata.json` và mã nguồn.
- **Skill Nội bộ & Cô lập AgentMemory:** Tạo [`.agents/skills/kbite-workflow/SKILL.md`](./.agents/skills/kbite-workflow/SKILL.md) và cô lập bộ nhớ dài hạn dưới định danh `project: "kbite"`.

### Changed
- **Hợp nhất Dữ liệu Tĩnh (In-Progress trên nhánh `dev`):** Chuyển `recipes`, `ingredients`, `marketCatalog`, `customerDialogue`, `calendarEvents`, `sovWords` sang [`public/data/gamedata.json`](./public/data/gamedata.json) thông qua [`src/context/DataContext.tsx`](./src/context/DataContext.tsx).
- Di chuyển các file nháp ở thư mục gốc (`rewrite.js`, `keys.txt`) vào `06_External_and_Archive/_archive/`.

---

## [1.5.1c] - 2026-05-22: THE ARCHITECTURE & DATA UPDATE
### Added
- **Data Management:** Bổ sung tính năng Export (`.json`) và Import dữ liệu lưu game (`SaveData`) trong `SettingsMenu`.
- **Serving Modularization:** Tách `ServingStation.tsx` (từ >2.500 dòng) thành các sub-components và custom hooks chuyên biệt trong `src/components/serving/` (`AutomationEngine`, `InventoryPanel`, `OrderTicket`, `SceneStage`, `ShiftSummaryPopup`, `TutorialPanel`, `useCookingEngine`, `useCustomerSpawn`, `useGreeting`).

### Changed
- **Architecture:** Tách cấu hình công thức món ăn ra khỏi `constants.ts` sang JSON động và `DataContext`.
- **Stability:** Khắc phục xung đột biến và tối ưu hóa luồng tải dữ liệu khởi đầu.

---

## [1.5.0] - 2026-05-14: THE QUALITY CONTROL & PERSISTENCE UPDATE
### Added
- **Burger Construction Rules:** Bắt buộc thêm Cheese/Kimchi ở Pha 1 trước khi sang Pha 2 (Garnish).
- **Persistent Daily Market:** Lưu bộ nhớ đệm (cache) danh mục chợ theo ngày để chống việc tải lại trang làm đổi giá.
- **Korean Number Engine:** Nâng cấp thuật toán chuyển đổi số Thuần Hàn (`1–99`) và số Hán-Hàn (`1–999,999`).
- **Modernized Order Ticket UI:** Hiển thị phân cấp `"↳ GARNISH"` trực quan cho các đơn hàng phức tạp.

---

## [1.4.0] - THE AUDIO & FRESHNESS UPDATE
### Added
- **Audio Engine Singleton (`src/audioManager.ts`):** Quản lý âm thanh đa kênh, hiệu ứng SFX (nướng, chiên, thu ngân, đổ rác) và nhạc nền BGM chuyển đổi theo `GameState` (`BOOT`, `MENU`, `SERVING`, `ALBA`).
- **Spoilage Lock:** Chặn sử dụng nguyên liệu đã hỏng (`daysLeft === 0`) trong nấu ăn, nghiên cứu bếp và xuất xe.

---

## [1.3.0] - STATION OPTIMIZATION & LOGISTICS UPDATE
### Added
- **Contextual Grammar Filtering:** Ẩn các từ vựng không liên quan dựa trên món đang chế biến.
- **Spoilage Warning System:** Cảnh báo hạn sử dụng nguyên liệu theo 3 mức độ (Fresh / Warning / Critical Pulse).

---

## [1.1.0 – 1.2.0] - TUTORIAL & ONBOARDING UPDATE
### Added
- Hệ thống hướng dẫn 4 phần (Shop, Research, Kitchen, Market) kèm gợi ý từ vựng SOV thời gian thực.
- Điều chỉnh kho khởi đầu: `12 Bun, 10 Meat, 5 Soda, 5 Cheese, 5 Onion`.

---

## [1.0.40 – 1.0.44] - INITIAL RELEASE & PARK SECTOR
### Added
- Khởi tạo vòng lặp cốt lõi **K-BITE EXPRESS**, mở khóa khu vực `Park Sector (공원)` và hệ thống kiểm tra dung lượng kho.
