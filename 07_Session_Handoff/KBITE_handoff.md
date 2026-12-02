# K-BITE TYCOON — SỔ BÀN GIAO (HANDOFF / HANDOVER)

**Cách dùng:**
- **Mở phiên mới:** nói `"đọc handoff"` → AI đọc [`KBITE_working_principles.md`](./KBITE_working_principles.md) + [`KBITE_context_brief.md`](./KBITE_context_brief.md) + mục mới nhất dưới đây, đồng thời gọi `memory_lesson_recall(project: "kbite")`, rồi tóm tắt ngắn gọn trạng thái để bạn xác nhận.
- **Kết thúc phiên:** nói `"handover"` → AI chạy `cd 05_Digital_Prototype && npm run audit`, thêm mục bàn giao mới lên đầu file này, lưu log chi tiết vào `sessions/`, cập nhật `KBITE_context_brief.md`, `00_MASTER_CODEX_INDEX.md`, `CHANGELOG.md` và `agentmemory` (`project: "kbite"`).
- Giữ 5–10 mục gần nhất; mục cũ chuyển vào `sessions/_archive_handoff.md`.

---

## [2026-12-02] Phiên 03 — Unified Rust Reducer (`kbite-core` v1.5.2), `wasm-pack` Pipeline, Tauri v2 NSIS & Đồng Bộ GitHub (`dev` + `main`)
**Quyết định đã chốt:**
- **Toolchain (`GNU` thuần):** Dùng `stable-x86_64-pc-windows-gnu` + WinLibs MinGW-w64 + `wasm32-unknown-unknown` + `wasm-pack 0.15.1` (không dùng MSVC). `src-tauri/Cargo.toml` giữ `crate-type = ["staticlib", "rlib"]` (tránh lỗi MinGW `"export ordinal too large"` khi link `cdylib`).
- **Kiến trúc Unified Reducer (1A + 2A):** `kbite-core/src/engine.rs` sở hữu 100% state & transition qua `step(data, state, GameAction) -> StepOutcome`; xuất 57 hợp đồng TypeScript (`ts-rs` 10.1 `serde-compat`) sang `05_Digital_Prototype/src/bindings/`.
- **Web WASM + Tauri v2 Runtime:** `src/lib/coreBridge.ts` nối nối đồng bộ & tuần tự (`connectCore()`) xuống Tauri IPC (`cmd_step`, hot-reload disk JSON ở dev, embedded JSON ở release, atomic AppData save) hoặc WASM (`wasm_step` + `localStorage`). React giữ UI CRT, âm thanh (`audioManager.ts`), và hiệu ứng đồng hồ 300ms / thanh kiên nhẫn 60fps.
- **Build & CI/Deploy Pipeline:** Bổ sung `scripts/ensure-wasm.mjs`, `scripts/watch-core.mjs`, root `package.json`, `scripts/vercel-build.sh`, `vercel.json`, `.github/workflows/ci.yml`, icon `app-icon.png` + `src-tauri/icons/`.

---

## [2026-11-05] Phiên 02 — Triển Khai Kiến Trúc Dual-Target (`kbite-core` WASM + Tauri v2 + `ts-rs`) & Dọn Sạch Nợ Kỹ Thuật Phase 0
**Quyết định đã chốt:**
- **Toolchain:** Dùng **Rust GNU (`stable-x86_64-pc-windows-gnu` + `wasm32-unknown-unknown`)** gọn nhẹ, không cài MSVC; cấu hình `ts-rs` với `default-features = false` để không phụ thuộc `winapi-util`/`windows-sys` (`dlltool.exe`).
- **Kiến trúc 1B (Dual-Target Web Vercel + Tauri v2):** Tách crate độc lập [`05_Digital_Prototype/kbite-core/`](../05_Digital_Prototype/kbite-core/Cargo.toml) (`rlib` + `cdylib` WASM + `ts-rs` tự động sinh 48 file TypeScript bindings vào [`05_Digital_Prototype/src/bindings/`](../05_Digital_Prototype/src/bindings/)) và [`05_Digital_Prototype/src-tauri/`](../05_Digital_Prototype/src-tauri/Cargo.toml), kết nối với React qua cầu nối đẳng cấu [`05_Digital_Prototype/src/lib/coreBridge.ts`](../05_Digital_Prototype/src/lib/coreBridge.ts).
- **Mô hình Đồng hồ 2B (Hybrid Command-Driven):** React chạy UI timer `300ms` và thanh kiên nhẫn 60fps; các sự kiện chào khách (`submitGreeting`), lắp câu SOV (`executeSovStepBridge`), phân tích đơn chợ (`parseMarketOrderBridge`), và lưu/tải trạng thái (`saveCoreState`/`loadCoreState`) đi qua `coreBridge.ts`.
- **Phase 0 (3A):** Đồng bộ `spicy_sauce` (`infinite: true`) và `icon` cho 6 món trong [`gamedata.json`](../05_Digital_Prototype/public/data/gamedata.json), xóa `MENU_CATALOG` hardcode, chuyển trừ kho trong `useCookingEngine.ts` sang `data-driven` theo `ingredientId`, và lưu trữ dead code `TutorialContext.tsx` vào `06_External_and_Archive/_archive/`.

**Kết quả Kiểm toán (Self-Audit):**
- `cargo test -p kbite-core`: **53/53 tests PASS** (`0 errors`, `0 warnings`), xuất tự động 48 file TypeScript bindings qua `ts-rs`.
- `cargo build -p kbite-core --target wasm32-unknown-unknown --features wasm --release`: **PASS** (`0 errors`, `0 warnings`).
- `npm run audit` (`tsc --noEmit && node scripts/audit-data.mjs`) & `npm run build` (`vite build`): **0 errors, 0 warnings**.

---

## [2026-11-05] Phiên 01 — Chuẩn Hóa Cấu Trúc 7 Trụ Cột (`05_Digital_Prototype`), Thiết Lập Handoff, Cô Lập AgentMemory (`kbite`) & Soạn Super Prompt Tauri v2 + Rust Core
**Log chi tiết:** [`sessions/2026-11-05_S01_init_handoff_and_audit.md`](./sessions/2026-11-05_S01_init_handoff_and_audit.md)
**Super Prompt cho phiên kế tiếp:** [`KBITE_Handover_Tauri_Rust_SuperPrompt.md`](./KBITE_Handover_Tauri_Rust_SuperPrompt.md)

**Tài liệu & Cấu trúc Thư mục đã hoàn tất:**
- **Mục lục & Nhật ký ở Root:** [`00_MASTER_CODEX_INDEX.md`](../00_MASTER_CODEX_INDEX.md) | [`CHANGELOG.md`](../CHANGELOG.md)
- **Trụ Cột I (`01_Core_GDD/`):** [`01_Core_Game_Design_Document_v1.md`](../01_Core_GDD/01_Core_Game_Design_Document_v1.md) & [`02_Master_Codebase_Architecture_v1.md`](../01_Core_GDD/02_Master_Codebase_Architecture_v1.md)
- **Trụ Cột II (`02_Economy_and_Progression/`):** [`01_Market_Recipes_and_Economy_Ledger_v1.md`](../02_Economy_and_Progression/01_Market_Recipes_and_Economy_Ledger_v1.md)
- **Trụ Cột III (`03_Korean_Curriculum_and_SOV/`):** [`01_SOV_Grammar_Engine_and_Number_System_v1.md`](../03_Korean_Curriculum_and_SOV/01_SOV_Grammar_Engine_and_Number_System_v1.md)
- **Trụ Cột IV (`04_UX_and_Terminal_Bible/`):** [`01_CRT_Themes_and_ASCII_Truck_Manifest_v1.md`](../04_UX_and_Terminal_Bible/01_CRT_Themes_and_ASCII_Truck_Manifest_v1.md)
- **Trụ Cột V (`05_Digital_Prototype/`):** Gom toàn bộ source code web (`src/`, `public/`, `scripts/`, `node_modules/`, `package.json`, `vite.config.ts`, `index.html`, `tsconfig.json`) vào trong `05_Digital_Prototype/` giống hệt `SGPV` & `NBC`.
- **Trụ Cột VI (`06_External_and_Archive/_archive/`):** Lưu trữ 2 file nháp `rewrite.js` và `keys.txt`.
- **Trụ Cột VII (`07_Session_Handoff/`):** [`KBITE_working_principles.md`](./KBITE_working_principles.md), [`KBITE_context_brief.md`](./KBITE_context_brief.md), [`KBITE_handoff.md`](./KBITE_handoff.md), [`KBITE_Handover_Tauri_Rust_SuperPrompt.md`](./KBITE_Handover_Tauri_Rust_SuperPrompt.md).
- **Skill nội bộ:** [`.agents/skills/kbite-workflow/SKILL.md`](../.agents/skills/kbite-workflow/SKILL.md).
