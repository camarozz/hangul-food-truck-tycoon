# K-BITE TYCOON — CONTEXT BRIEF (BỐI CẢNH NỀN & KIẾN TRÚC)

> **Cách dùng:** File này giữ bối cảnh tĩnh và kiến trúc chuẩn của dự án **K-BITE Tycoon** (`C:\Users\Admin\Desktop\HFT`). Nhật ký từng phiên nằm ở [`KBITE_handoff.md`](./KBITE_handoff.md) cùng thư mục `07_Session_Handoff/`.
> **Mục lục Tổng thể:** [`00_MASTER_CODEX_INDEX.md`](../00_MASTER_CODEX_INDEX.md) | **Nhật ký Phiên bản:** [`CHANGELOG.md`](../CHANGELOG.md)
> **AgentMemory Namespace:** `project: "kbite"` (cô lập tuyệt đối khỏi `nbc`, `sgpv`, `thmx-q2`, `dm`).

---

## 1. Tổng Quan Dự Án & Kiến Trúc Thư Mục 7 Trụ Cột
- **Tên dự án:** **K-BITE Tycoon** (*Hangul Food Truck Tycoon*) — Phiên bản hiện tại: `v1.5.2` (Unified Rust Reducer `kbite-core`: Web WASM + Tauri v2 Desktop).
- **Thể loại:** Retro CRT Time-Management Food Truck Simulation kết hợp học tiếng Hàn thực chiến.
- **Cấu trúc Thư mục Local (Chuẩn hóa 100% theo `SGPV` & `NBC`):**
  - [`00_MASTER_CODEX_INDEX.md`](../00_MASTER_CODEX_INDEX.md) & [`CHANGELOG.md`](../CHANGELOG.md) — Mục lục Bách khoa Toàn thư & Nhật ký thay đổi.
  - **`01_Core_GDD/`**: [`01_Core_Game_Design_Document_v1.md`](../01_Core_GDD/01_Core_Game_Design_Document_v1.md) & [`02_Master_Codebase_Architecture_v1.md`](../01_Core_GDD/02_Master_Codebase_Architecture_v1.md).
  - **`02_Economy_and_Progression/`**: [`01_Market_Recipes_and_Economy_Ledger_v1.md`](../02_Economy_and_Progression/01_Market_Recipes_and_Economy_Ledger_v1.md).
  - **`03_Korean_Curriculum_and_SOV/`**: [`01_SOV_Grammar_Engine_and_Number_System_v1.md`](../03_Korean_Curriculum_and_SOV/01_SOV_Grammar_Engine_and_Number_System_v1.md).
  - **`04_UX_and_Terminal_Bible/`**: [`01_CRT_Themes_and_ASCII_Truck_Manifest_v1.md`](../04_UX_and_Terminal_Bible/01_CRT_Themes_and_ASCII_Truck_Manifest_v1.md).
  - **`05_Digital_Prototype/`**:
    - **Frontend Web / Vercel (`src/`, `public/`, `scripts/`, `src/bindings/`):** React 19 + TS 5.8 + Vite 6 + Tailwind 4 + cầu nối đẳng cấu [`src/lib/coreBridge.ts`](../05_Digital_Prototype/src/lib/coreBridge.ts) + WASM build `src/wasm-pkg/`.
    - **Shared Rust Core (`kbite-core/`):** Pure-Rust reducer engine (`engine.rs`: `step(data, state, action) -> StepOutcome`) dùng chung cho cả **WASM (`wasm-bindgen`)** và **Tauri v2**, tích hợp `ts-rs` xuất 57 TypeScript bindings tự động (`models`, `engine`, `korean`, `economy`, `shift`, `simulator`).
    - **Tauri v2 Desktop Host (`src-tauri/`):** Vỏ ứng dụng Desktop mỏng bọc `kbite-core` qua `#[tauri::command]` (`cmd_get_data`, `cmd_init_state`, `cmd_get_state`, `cmd_step`, `cmd_import_save`, `cmd_export_save`), single-instance lock, hot-reload `gamedata.json` khi dev và lưu trữ đĩa nguyên tử (`persistence.rs`).
  - **`06_External_and_Archive/_archive/`**: Kho lưu trữ các bản tài liệu cũ (`_vN`), script nháp (`rewrite.js`, `keys.txt`) và `TutorialContext.tsx`.
  - **`07_Session_Handoff/`**: Sổ bàn giao phiên, nguyên tắc làm việc và nhật ký `sessions/`.

---

## 2. Thứ Tự Ưu Tiên Nguồn Sự Thật (SSOT Hierarchy)
Khi có mâu thuẫn giữa các file trong codebase hoặc tài liệu, thứ tự ưu tiên từ cao xuống thấp:
1. **`07_Session_Handoff/KBITE_handoff.md`** (Các quyết định thiết kế/kỹ thuật mới nhất vừa chốt).
2. **`00_MASTER_CODEX_INDEX.md` & `01_Core_GDD/02_Master_Codebase_Architecture_v1.md`** (Hiến pháp kiến trúc tổng thể).
3. **`05_Digital_Prototype/kbite-core/src/models/mod.rs` & `05_Digital_Prototype/src/types.ts`** (Hợp đồng kiểu dữ liệu Rust `serde` + `ts-rs` & TypeScript).
4. **`05_Digital_Prototype/public/data/gamedata.json`** (Nguồn dữ liệu tĩnh hợp nhất: `recipes`, `ingredients`, `marketCatalog`, `customerDialogue`, `calendarEvents`, `sovWords`).
5. **`05_Digital_Prototype/kbite-core/src/` & `05_Digital_Prototype/src/lib/coreBridge.ts`** (Lõi logic tiếng Hàn SOV, Kinh tế, Ca bán hàng & Cầu nối Dual-Target).
6. **Các Component trong `05_Digital_Prototype/src/components/`** (Chỉ hiển thị UI và gọi hook/bridge, **CẤM** hardcode lại bảng dữ liệu đã có trong `gamedata.json`).

---

## 3. Trạng Thái Nợ Kỹ Thuật (Đã Giải Quyết Ở Phase 0 — 2026-11-05)
- ✅ **Đã đồng bộ `spicy_sauce`:** Khai báo `"spicy_sauce": { "icon": "🌶️", "name": "Spicy Sauce", "infinite": true }` trong `gamedata.json -> ingredients`.
- ✅ **Đã chuyển `useCookingEngine.ts` sang `data-driven`:** Trừ nguyên liệu dựa trên `object.ingredientId` và cờ `infinite`.
- ✅ **Đã xóa `MENU_CATALOG` hardcode:** Bổ sung trường `icon` vào 6 công thức trong `gamedata.json -> recipes`; `OrderTicket.tsx` và `SceneStage.tsx` đọc trực tiếp từ `useGameData()`.
- ✅ **Đã dọn sạch Dead Code `TutorialContext.tsx`:** Gỡ khỏi `App.tsx` và chuyển vào `06_External_and_Archive/_archive/TutorialContext.tsx`.
- ℹ️ **Ghi chú thiết kế (`onion`):** Nguyên liệu `onion` hiện đóng vai trò nguyên liệu Garnish (Pha 2 của Burger) và mua bán tại chợ đầu mối.
