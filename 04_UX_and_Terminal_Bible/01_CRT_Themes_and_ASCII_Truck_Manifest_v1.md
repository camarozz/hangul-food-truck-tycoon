---
title: Cẩm Nang Giao Diện CRT, 8 Bảng Màu & Xe Tải ASCII (Terminal Bible)
version: v1
ngay: 2026-11-05
project: kbite
status: active
---

# 🎨 K-BITE TYCOON — CẨM NANG GIAO DIỆN CRT, 8 BẢNG MÀU & XE TẢI ASCII (v1)

Tài liệu này quy định hệ thống chủ đề màu sắc Retro CRT Phosphor và cấu trúc lắp ghép đồ họa ASCII của xe tải đồ ăn trong [`src/types.ts`](../05_Digital_Prototype/src/types.ts), [`src/constants.ts`](../05_Digital_Prototype/src/constants.ts) và [`src/App.tsx`](../05_Digital_Prototype/src/App.tsx).

---

## 1. Hệ Thống 8 Bảng Màu Phosphor CRT (`ThemeColor`)

| Mã Chủ Đề (`ThemeColor`) | Phong Cách Hiển Thị | Điều Kiện Mở Khóa (`GameContext.tsx`) |
| :--- | :--- | :--- |
| `GREEN` | Classic P1 Phosphor Green | Mở sẵn (hoặc hoàn thành hướng dẫn cơ bản) |
| `AMBER` | Vintage Amber Monitor | Mở sẵn khi mở khóa cài đặt màu |
| `CYAN` | VFD Vacuum Fluorescent Cyan | Mở sẵn khi mở khóa cài đặt màu |
| `MONOCHROME` | Crisp White Paper-White CRT | Mở sẵn khi mở khóa cài đặt màu |
| `CRIMSON` | Blood-Red Underworld Terminal | Trả dứt điểm khoản vay Tín dụng đen (`loanSharkPaid`) |
| `NEON_PINK` | Cyber-Seoul Night Shift | Đạt chuỗi phục vụ hoàn hảo tại khu Đại học (`universityPerfectStreak`) |
| `GOLD` | Chaebol Executive Gold | Đạt mốc lợi nhuận ngày kỷ lục (`maxDailyProfit`) |
| `GLITCH` | Corrupted Matrix / Overclock | Mắc số lỗi tiểu từ nhất định (`wrongParticles`) hoặc sự kiện ẩn |

---

## 2. Hệ Thống Độ Xe Tải ASCII (`TruckConfig`)

Xe tải được vẽ động qua hàm `getFrontViewAscii(truckConfig)` trong [`src/App.tsx`](../05_Digital_Prototype/src/App.tsx#L56) bằng cách ghép 6 lớp thành phần từ [`src/constants.ts`](../05_Digital_Prototype/src/constants.ts):

1. **Màu sơn (`TRUCK_COLORS`):**
   - `red` (`빨간` — `#ff4444`), `blue` (`파란` — `#4444ff`), `yellow` (`노란` — `#ffff00`), `black` (`까만` — `#666666`).
2. **Mô hình Nóc Xe (`TRUCK_PROPS`):**
   - `none` (`없음`), `burger` (`버거` — Burger Dome), `fries` (`감자튀김`), `gimbap` (`김밥`), `taco` (`타코`).
3. **Kính Chắn Gió (`TRUCK_WINDOWS`):**
   - `standard` (`기본` — `=`), `tinted` (`코팅` — `#`), `slatted` (`슬랫` — `/`).
4. **Lưới Tản Nhiệt (`TRUCK_GRILLS`):**
   - `standard` (`기본` — `==`), `aggressive` (`공격적인` — `//`), `heavy` (`무거운` — `||`).
5. **Bánh Xe (`TRUCK_WHEELS`):**
   - `standard` (`기본` — `(@)`), `offroad` (`오프로드` — `[#]`), `spinner` (`스피너` — `(*)`), `retro` (`클래식` — `(O)`), kèm tùy chọn Lốp Đôi (`hasDoubleTires`).
6. **Đèn Gầm (`TRUCK_UNDERGLOWS`):**
   - `none` (`없음`), `cyan` (`싸이언` — `#00ffff`), `pink` (`핑크` — `#ff00ff`).
