---
title: Bản Hợp Nhất Kiến Trúc Mã Nguồn (Master Codebase Architecture)
version: v2.1
ngay: 2026-12-02
project: kbite
status: active
---

# 🏗️ K-BITE TYCOON — BẢN HỢP NHẤT KIẾN TRÚC MÃ NGUỒN (v2.1 Unified Reducer: Web WASM + Tauri v2 + `kbite-core`)

> *Cập nhật kiến trúc Dual-Target tách lõi `kbite-core` (Rust Reducer `step()` + `ts-rs` + `wasm-bindgen`) dùng chung cho cả **Tauri v2 Desktop** và **Web/Vercel**, kết hợp mô hình đồng hồ **Hybrid Command-Driven**.*

---

## 1. Kiến Trúc Tổng Thể Dual-Target (`kbite-core` + Tauri v2 + React View)

```mermaid
flowchart TD
    JSON["public/data/gamedata.json (SSOT)"] --> CORE["kbite-core (Rust Library Crate)"]
    JSON --> DC["DataProvider (DataContext.tsx)"]
    CORE --> TSRS["ts-rs (Auto-Generated TypeScript Bindings)"]
    CORE --> TAURI["src-tauri (Tauri v2 IPC Commands + Atomic AppData Save)"]
    CORE --> WASM["wasm32-unknown-unknown (WebAssembly Target)"]
    TAURI --> BRIDGE["src/lib/coreBridge.ts (Isomorphic Dual-Target Bridge)"]
    WASM --> BRIDGE
    DC --> GC["GameProvider (GameContext.tsx)"]
    BRIDGE --> GC
    GC --> APP["App.tsx (12 GameState Router)"]
    APP --> SERVE["ServingStation.tsx (Hybrid 300ms UI Clock)"]
    SERVE --> HOOKS["useCustomerSpawn / useGreeting / useCookingEngine"]
    HOOKS --> BRIDGE
```

### 1.1 Lõi Logic Dùng Chung: [`05_Digital_Prototype/kbite-core/`](../05_Digital_Prototype/kbite-core/Cargo.toml)
Được viết bằng **Pure Rust** (không phụ thuộc hệ điều hành), biên dịch đồng thời sang **Native (`rlib`)** cho Tauri v2 và **WebAssembly (`cdylib` / `wasm32-unknown-unknown`)** cho trình duyệt Web (Vercel):
- **[`src/models/mod.rs`](../05_Digital_Prototype/kbite-core/src/models/mod.rs):** Định nghĩa toàn bộ struct `serde` + `#[derive(TS)]` (`ts-rs`) khớp 100% với `gamedata.json` và `CoreGameState`. Tích hợp hàm `GameData::validate()` kiểm tra tính toàn vẹn tham chiếu ngay khi khởi động.
- **[`src/korean/numbers.rs`](../05_Digital_Prototype/kbite-core/src/korean/numbers.rs):** Chuyển đổi hai chiều số Hán-Hàn (`to_sino_korean`), số Thuần Hàn (`to_native_korean`), định dạng đồng hồ ca làm việc (`format_korean_time_with_hint`), và bộ phân tích ngược từ chữ Hàn sang số nguyên (`parse_korean_quantity`).
- **[`src/korean/sov_engine.rs`](../05_Digital_Prototype/kbite-core/src/korean/sov_engine.rs):** Máy xác thực ngữ pháp SOV (`execute_sov_step`), kiểm tra tiểu từ `에서` (`p3`) vs `에` (`p6`), `을/를` (`p2`), quy tắc chế biến Burger 2 pha và trừ kho hoàn toàn `data-driven` qua `ingredientId` (hỗ trợ nguyên liệu vô hạn `infinite: true` như `spicy_sauce`).
- **[`src/economy/mod.rs`](../05_Digital_Prototype/kbite-core/src/economy/mod.rs):** Quy tắc xếp chồng kho `1 Slot = 20 đơn vị` (`calculate_used_slots`), tạo giá chợ đầu mối có seed (`generate_daily_market`), phân tích câu lệnh mua hàng tiếng Hàn (`parse_market_order`), thanh toán giỏ hàng (`checkout_market`), chuyển ngày (`advance_day_state`: hạn dùng `daysLeft`, tiền thuê bãi `80,000 + day * 8,000₩`, lãi vay `BANK`/`SHARK`).
- **[`src/shift/mod.rs`](../05_Digital_Prototype/kbite-core/src/shift/mod.rs):** Máy kiểm tra Vibe Check 3 cấp kính ngữ (`evaluate_greeting`), sinh khách hàng & đơn hàng (`spawn_customer`), và tổng kết ca làm việc (`complete_serving_shift`).
- **[`src/engine.rs`](../05_Digital_Prototype/kbite-core/src/engine.rs):** Pure-Rust Reducer hợp nhất (`step(data, state, action) -> StepOutcome`), xử lý toàn bộ 28 biến thể `GameAction` (Navigation, Economy/Market/Loans, Menu/Upgrades/Permits/Truck, Shift Greeting/SOV/Customer/Serve/Abandon, Alba & Persistence) và xuất 57 hợp đồng TypeScript qua `ts-rs` vào [`src/bindings/`](../05_Digital_Prototype/src/bindings/).
- **[`src/wasm.rs`](../05_Digital_Prototype/kbite-core/src/wasm.rs):** Điểm xuất `#[wasm_bindgen]` cho bản build Web/Vercel (`wasm_load_data`, `wasm_init_state`, `wasm_step` + các helper đồng bộ số đếm/kho).
- **[`src/simulator/mod.rs`](../05_Digital_Prototype/kbite-core/src/simulator/mod.rs):** Engine mô phỏng kinh tế 30 ngày + CLI `kbite_sim`.

### 1.2 Tầng Desktop Host: [`05_Digital_Prototype/src-tauri/`](../05_Digital_Prototype/src-tauri/Cargo.toml)
- **[`src/commands.rs`](../05_Digital_Prototype/src-tauri/src/commands.rs):** Xuất các `#[tauri::command]` (`cmd_get_data`, `cmd_reload_data`, `cmd_init_state`, `cmd_get_state`, `cmd_step`, `cmd_import_save`, `cmd_export_save`, `cmd_run_economy_simulation`).
- **[`src/persistence.rs`](../05_Digital_Prototype/src-tauri/src/persistence.rs):** Tải `gamedata.json` từ đĩa ở chế độ Dev (hot-reload), nhúng SSOT khi Release, và thực hiện **Atomic Local Save** (ghi file tạm rồi `rename` nguyên tử sang `kbite_save_data.json` trong thư mục `AppData`).

### 1.3 Cầu Nối Đẳng Cấu (Isomorphic Bridge): [`src/lib/coreBridge.ts`](../05_Digital_Prototype/src/lib/coreBridge.ts)
- Tự động phát hiện môi trường chạy (`isTauriRuntime()`):
  - **Trong Tauri v2:** Gọi trực tiếp `invoke(...)` xuống `src-tauri` (`cmd_step` + lưu trữ đĩa nguyên tử).
  - **Trên Web / Vercel:** Khởi tạo module WebAssembly trong `src/wasm-pkg/`, gọi `wasm_step(...)` và đồng bộ `localStorage` (`kbite_save_data`).

---

## 2. Kiến Trúc Tầng Hiển Thị React & Ca Bán Hàng (`src/components/serving/`)

Mô hình **Hybrid Command-Driven (Phương án 2B)**:
- React điều khiển hiệu ứng đồng hồ ca làm việc (`1 phút game = 300ms thực`), thanh kiên nhẫn mượt ở 60fps, hiệu ứng màn hình lồi CRT và âm thanh (`audioManager.ts`).
- Mọi sự kiện quyết định trạng thái (`handleGreeting`, `checkAutomation`, `parseOrder`, `saveProgress`, `loadProgress`) đi qua [`coreBridge.ts`](../05_Digital_Prototype/src/lib/coreBridge.ts) để `kbite-core` xác thực.
