---
title: K-BITE Tycoon ("Hangul Food Truck Tycoon") — Mục Lục Bách Khoa Toàn Thư (Master Codex Index)
version: v1.5.1c
ngay: 2026-11-05
project: kbite
status: CANONICAL — CẤU TRÚC 7 TRỤ CỘT CHUẨN HÓA
reconciliation_ref: 01_Core_GDD/02_Master_Codebase_Architecture_v1.md
---

# K-BITE TYCOON ("HANGUL FOOD TRUCK TYCOON") — MỤC LỤC BÁCH KHOA TOÀN THƯ
*Kiến Trúc 7 Trụ Cột Tiêu Chuẩn • Retro CRT Time-Management Food Truck Simulation & Korean Language-Learning Game*

Chào mừng đến với Bách Khoa Toàn Thư **K-BITE Tycoon (KBITE)**. Không gian làm việc của dự án được tổ chức thành **7 Trụ Cột** đồng bộ với mã nguồn trong [`05_Digital_Prototype/`](./05_Digital_Prototype/) và nguồn dữ liệu hợp nhất [`05_Digital_Prototype/public/data/gamedata.json`](./05_Digital_Prototype/public/data/gamedata.json).

---

## 📂 Kiến Trúc Thư Mục & Liên Kết Nhanh

### 🏛️ Trụ Cột I: Tài Liệu Thiết Kế Cốt Lõi & Kiến Trúc (`01_Core_GDD/`)
Hiến pháp cơ chế gameplay, vòng lặp thời gian thực, hệ thống Danh tiếng (REP) và kiến trúc mã nguồn React/TypeScript.
1. [**Tài Liệu Thiết Kế Trò Chơi Cốt Lõi (Core GDD v1)**](./01_Core_GDD/01_Core_Game_Design_Document_v1.md) — Tóm tắt dự án, vòng lặp *Constant Clock* (`1 phút game = 300ms thực`), hệ thống Danh tiếng (REP), 3 pha phục vụ khách hàng (`GREETING` $\to$ `QUEUE` $\to$ `COOKING`), quy tắc kho 20 đơn vị/slot và hệ thống nâng cấp.
2. [**Bản Hợp Nhất Kiến Trúc Mã Nguồn (Master Codebase Architecture v1)**](./01_Core_GDD/02_Master_Codebase_Architecture_v1.md) — Bản đồ toàn diện 12 `GameState`, luồng dữ liệu `gamedata.json` $\to$ `DataContext` $\to$ `GameContext`, kiến trúc phân tách module `05_Digital_Prototype/src/components/serving/` và cơ chế lưu trữ `localStorage`.

---

### 📊 Trụ Cột II: Kinh Tế, Nguyên Liệu & Tiến Trình (`02_Economy_and_Progression/`)
Toán học giá nguyên liệu, công thức nấu ăn, hạn sử dụng (`daysLeft`), tiền thuê bãi, vay Ngân hàng / Tín dụng đen và cây nghiên cứu.
1. [**Sổ Cái Kinh Tế, Công Thức & Thị Trường (Economy Ledger v1)**](./02_Economy_and_Progression/01_Market_Recipes_and_Economy_Ledger_v1.md) — Bảng thông số 6 công thức món ăn, 9 mặt hàng chợ đầu mối, công thức trượt giá & tiền thuê bãi (`80,000 + day × 8,000₩`), sự kiện lịch (`demandModifiers`), và điều kiện mở khóa Giấy phép / Nâng cấp.

---

### 🇰🇷 Trụ Cột III: Chương Trình Ngữ Pháp Tiếng Hàn & Máy Trạng Thái SOV (`03_Korean_Curriculum_and_SOV/`)
Cơ chế học tiếng Hàn tích hợp vào gameplay: bộ gõ Hangul 2-Set, hệ thống số đếm kép, kính ngữ 3 tầng và lắp ráp câu SOV.
1. [**Đặc Tả Máy Ngữ Pháp SOV, Tiểu Từ & Hệ Thống Số Đếm (SOV Spec v1)**](./03_Korean_Curriculum_and_SOV/01_SOV_Grammar_Engine_and_Number_System_v1.md) — Quy tắc kết hợp 20 từ vựng SOV (`[Địa điểm + 에서/에] + [Tân ngữ + 을/를] + [Động từ + 요/습니다]`), thuật toán chuyển đổi số Thuần Hàn (`toNativeKorean`) vs. Hán-Hàn (`toSinoKorean`), và ma trận Vibe Check 3 cấp kính ngữ (`CASUAL`, `POLITE`, `FORMAL`).

---

### 🎨 Trụ Cột IV: Giao Diện CRT Terminal & Tài Sản ASCII (`04_UX_and_Terminal_Bible/`)
Định hướng thẩm mỹ màn hình lồi CRT, hệ thống bảng màu Phosphor và cấu trúc lắp ghép xe tải ASCII.
1. [**Cẩm Nang Giao Diện CRT, 8 Bảng Màu & Xe Tải ASCII (Terminal Bible v1)**](./04_UX_and_Terminal_Bible/01_CRT_Themes_and_ASCII_Truck_Manifest_v1.md) — Đặc tả 8 chủ đề màu (`GREEN`, `AMBER`, `CYAN`, `MONOCHROME`, `CRIMSON`, `NEON_PINK`, `GOLD`, `GLITCH`), điều kiện mở khóa thành tựu, và hệ thống lắp ghép ASCII Truck (`Prop`, `Window`, `Wheel`, `Grill`, `Underglow`).

---

### 💻 Trụ Cột V: Nguyên Mẫu Kỹ Thuật Số & Mã Nguồn Web (`05_Digital_Prototype/`)
Toàn bộ ứng dụng web React 19 + TypeScript + Vite + Tailwind CSS 4 được đóng gói độc lập bên trong [`05_Digital_Prototype/`](./05_Digital_Prototype/):
- **Dữ liệu tĩnh hợp nhất (SSOT):** [`public/data/gamedata.json`](./05_Digital_Prototype/public/data/gamedata.json)
- **Contexts & Types:** [`src/types.ts`](./05_Digital_Prototype/src/types.ts) | [`src/constants.ts`](./05_Digital_Prototype/src/constants.ts) | [`src/context/DataContext.tsx`](./05_Digital_Prototype/src/context/DataContext.tsx) | [`src/context/GameContext.tsx`](./05_Digital_Prototype/src/context/GameContext.tsx)
- **Màn hình chính & Module Ca Bán Hàng:** [`src/App.tsx`](./05_Digital_Prototype/src/App.tsx) | [`src/components/ServingStation.tsx`](./05_Digital_Prototype/src/components/ServingStation.tsx) | [`src/components/serving/`](./05_Digital_Prototype/src/components/serving/)
- **Công cụ Tự động Kiểm toán:** [`scripts/audit-data.mjs`](./05_Digital_Prototype/scripts/audit-data.mjs) (`cd 05_Digital_Prototype && npm run audit`)

---

### 🗄️ Trụ Cột VI: Lưu Trữ Lịch Sử & Bản Cũ (`06_External_and_Archive/`)
- [**`_archive/`**](./06_External_and_Archive/_archive/) — Lưu trữ các phiên bản tài liệu cũ (`_v1`, `_v2`), dữ liệu JSON cũ và các script nháp theo đúng kỷ luật quản lý phiên bản `THMX`.

---

### 📋 Trụ Cột VII: Quản Trị Phiên Làm Việc & Tiến Độ (`07_Session_Handoff/`)
- [**`CHANGELOG.md`**](./CHANGELOG.md) — Nhật ký thay đổi kiến trúc và lịch sử phát hành toàn dự án (`v1.0.40` $\to$ `v1.5.1c`).
- [**`07_Session_Handoff/KBITE_working_principles.md`**](./07_Session_Handoff/KBITE_working_principles.md) — 5 nguyên tắc làm việc + quy tắc cô lập bộ nhớ `agentmemory` (`project: "kbite"`).
- [**`07_Session_Handoff/KBITE_context_brief.md`**](./07_Session_Handoff/KBITE_context_brief.md) — Bối cảnh nền, thứ tự ưu tiên SSOT và danh sách nợ kỹ thuật (`Known Inconsistencies`).
- [**`07_Session_Handoff/KBITE_handoff.md`**](./07_Session_Handoff/KBITE_handoff.md) — Sổ bàn giao phiên (hỗ trợ khẩu lệnh `"đọc handoff"` và `"handover"`).
