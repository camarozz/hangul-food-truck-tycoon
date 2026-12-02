---
title: Sổ Cái Kinh Tế, Công Thức & Thị Trường (Economy Ledger)
version: v1
ngay: 2026-11-05
project: kbite
status: active
---

# 📊 K-BITE TYCOON — SỔ CÁI KINH TẾ, CÔNG THỨC & THỊ TRƯỜNG (v1)

Tài liệu này tổng hợp toàn bộ thông số kinh tế, danh mục nguyên liệu chợ đầu mối, công thức chế biến món ăn và lịch sự kiện từ [`public/data/gamedata.json`](../05_Digital_Prototype/public/data/gamedata.json), [`kbite-core/src/economy/mod.rs`](../05_Digital_Prototype/kbite-core/src/economy/mod.rs) & [`src/context/GameContext.tsx`](../05_Digital_Prototype/src/context/GameContext.tsx).

---

## 1. Bảng Công Thức Món Ăn (`recipes`)

| ID Món | Tên Tiếng Anh | Tên Tiếng Hàn | Nguyên Liệu Yêu Cầu (`requirements`) | Phương Pháp (`methods`) | Độ Phức Tạp | Lợi Nhuận Cộng Thêm (`profitBonus`) | Mở Khóa Mặc Định |
| :--- | :--- | :--- | :--- | :--- | :---: | :---: | :---: |
| `burger` | Standard Burger | 버거 | `beef: 1`, `bun: 1` | `grill` (굽다) | 1 | `0₩` | ✅ Có |
| `cheeseburger` | Cheese Burger | 치즈버거 | `beef: 1`, `bun: 1`, `cheese: 1` | `grill` (굽다) | 2 | `+1,500₩` | ❌ Không |
| `fries` | French Fries | 감자튀김 | `potato: 1` | `fry` (튀기다) | 2 | `+1,000₩` | ❌ Không |
| `kimchiburger` | Kimchi Burger | 김치버거 | `beef: 1`, `bun: 1`, `kimchi: 1` | `grill` (굽다) | 3 | `+2,500₩` | ❌ Không |
| `soda` | Cold Soda | 음료수 | `soda: 1` | `pour` (따르다) | 1 | `+1,200₩` | ❌ Không |
| `juice` | Organic Juice | 주스 | `juice: 1` | `pour` (따르다) | 1 | `+1,800₩` | ❌ Không |

---

## 2. Danh Mục Chợ Đầu Mối & Hạn Sử Dụng (`marketCatalog`)

| ID | Tên Hiển Thị | Tiếng Hàn | Đơn Vị (`unit` / `counter`) | Giá Gốc (`basePrice`) | Phân Loại | Hạn Dùng (`shelfLife`) | Khởi Đầu (`DEFAULT_INVENTORY`) |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `beef` | Meat 🥩 | 고기 | `1개` (`개`) | `1,500₩` | `FRESH` | `3 ngày` | `10` |
| `bun` | Bun 🍞 | 빵 | `1개` (`개`) | `800₩` | `DRY` | `∞ (-1)` | `12` |
| `cheese` | Cheese 🧀 | 치즈 | `1개` (`개`) | `2,000₩` | `FRESH` | `4 ngày` | `5` |
| `potato` | Potato 🥔 | 감자 | `1개` (`개`) | `800₩` | `FRESH` | `4 ngày` | `0` |
| `kimchi` | Kimchi 🥬 | 김치 | `1근` (`근`) | `3,000₩` | `FRESH` | `5 ngày` | `0` |
| `onion` | Onion 🧅 | 양파 | `1개` (`개`) | `500₩` | `FRESH` | `6 ngày` | `5` |
| `soda` | Soda 🥤 | 음료수 | `1병` (`병`) | `1,200₩` | `DRY` | `∞ (-1)` | `5` |
| `juice` | Juice 🧃 | 주스 | `1병` (`병`) | `1,800₩` | `DRY` | `∞ (-1)` | `0` |
| `gas` | Gas ⛽ | 가솔린 | `1L` (`리터`) | `1,500₩` | `DRY` | `∞ (-1)` | `100%` |

- **Quy tắc Sức chứa Kho (`maxStorage`):** Khởi đầu `10 Slots`. Mỗi Slot chứa tối đa `20 đơn vị` cùng lô.
- **Đặt hàng tại `RestockStation`:**
  - Giao hàng tiêu chuẩn (`STANDARD`): Miễn phí vận chuyển.
  - Giao hàng hỏa tốc (`BAEDAL`): Cộng phí giao nhanh.

---

## 3. Lịch Sự Kiện & Hệ Số Nhu Cầu (`calendarEvents`)

| Ngày (`day`) | Sự Kiện | Tiếng Hàn | Loại | Tác Động (`impact`) | Hệ Số Nhu Cầu (`demandModifiers`) |
| :---: | :--- | :--- | :---: | :--- | :--- |
| **Day 2** | Rain Expected | 비 | `WEATHER` | Warm Food +20% | — |
| **Day 4** | Veggie Market Surge | 채소 붐 | `CUSTOM` | Veggie +60% • Meat -40% | `burger: 0.6`, `cheeseburger: 0.6`, `kimchiburger: 0.6`, `fries: 1.0`, `soda: 1.0`, `juice: 1.6` |
| **Day 7** | University Festival | 대학 축제 | `FESTIVAL` | Volume +50% | — |
| **Day 9** | Monthly Rent | 월세 | `RENT` | `-150,000₩` | — |
| **Day 11** | Spicy Challenge Day | 매운 맛 챌린지 | `CUSTOM` | Spicy dishes +80% | `kimchiburger: 1.8`, `burger: 0.9`, `cheeseburger: 0.9`, `fries: 1.3` |
| **Day 15** | Premium Meat Festival | 프리미엄 고기 축제 | `CUSTOM` | Beef dishes +70% | `burger: 1.7`, `cheeseburger: 1.7`, `kimchiburger: 1.7`, `fries: 0.8` |
