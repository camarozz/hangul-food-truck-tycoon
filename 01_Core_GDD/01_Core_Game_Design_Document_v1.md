---
title: Tài Liệu Thiết Kế Trò Chơi Cốt Lõi (Core GDD)
version: v1
ngay: 2026-11-05
project: kbite
status: active
---

# 🍔 K-BITE TYCOON — TÀI LIỆU THIẾT KẾ TRÒ CHƠI CỐT LÕI (CORE GDD)

> *Khôi phục từ `GDD.md` (commit `25ea62d`) và cập nhật đồng bộ với kiến trúc `v1.5.1c`.*

## 1. Tổng Quan Dự Án (Project Overview)
- **Tên trò chơi:** **K-BITE Tycoon** (*Hangul Food Truck Tycoon*)
- **Thể loại:** Quản lý thời gian (Time-Management) / Mô phỏng kinh doanh (Business Simulation) kết hợp Học ngoại ngữ (Korean Edutainment).
- **Nền tảng:** Web Browser (Tối ưu cho Desktop với hệ thống phím tắt và gõ phím Hangul).
- **Tech Stack:** React 19, TypeScript 5.8, Vite 6, Tailwind CSS 4, Framer Motion.
- **Vòng lặp cốt lõi (Core Loop):** Nhập hàng (`Restock Inventory`) ➔ Vượt qua ca bán hàng (`Survive the Shift / Serve`) ➔ Trả chi phí / Nâng cấp & Mở khóa công thức (`Pay Bills / Upgrade / Kitchen Lab`) ➔ Lặp lại.

---

## 2. Cơ Chế Cốt Lõi & Nhịp Độ (Core Mechanics & Pacing)

### 2.1 Đồng Hồ Không Ngừng ("The Constant Clock")
Trò chơi vận hành trên một bộ đếm thời gian liên tục. Thời gian không dừng lại khi khách hàng đang đứng trước cửa sổ xe tải.
- **Tốc độ nhảy giờ (Tick Rate):** `1 phút trong game = 300ms ngoài đời thực`.
- **Độ dài ca bán hàng (Shift Length):** Ca tiêu chuẩn 8 tiếng (9:00 – 17:00) kéo dài khoảng `~2.4 phút` thời gian thực.
- **Mục tiêu:** Phục vụ chính xác nhiều khách hàng nhất có thể trước khi hết giờ.

### 2.2 Hệ Thống Danh Tiếng (The Reputation / REP System)
Danh tiếng (`reputation`, thang điểm `0.0 – 5.0 ★`) điều khiển tốc độ xuất hiện khách và khả năng sinh lời:
- **REP Cao:** Khách xuất hiện dồn dập, đòi hỏi kho chứa lớn và thao tác ngữ pháp chính xác.
- **REP Thấp:** Khách thưa thớt, doanh thu thấp.
- **Tăng REP:** Phục vụ hoàn hảo đơn hàng, chào đúng cấp độ kính ngữ, phục vụ khách VIP.
- **Phạt REP:**
  - Khách bỏ đi vì hết kiên nhẫn hoặc xin lỗi hủy đơn (`Apologize`): `-REP`.
  - Không đủ tiền trả tiền thuê bãi (`Missing Rent`): `-15 REP` (hoặc trừ điểm danh tiếng nặng).
  - Nguyên liệu hết hạn bị thối hỏng (`Food Spoilage`): phạt REP tùy theo số lô bị hỏng.

---

## 3. Ca Bán Hàng & Tương Tác Khách Hàng (Serving & Customer Interaction)

### 3.1 Pha 1: Chào Khách ("Vibe Check" / Greeting Phase)
Trước khi nhận đơn, người chơi phải chọn câu chào tiếng Hàn có mức độ kính ngữ phù hợp với đối tượng khách hàng (phím tắt `1`, `2`, `3`):
- `1 — FORMAL (하십시오체)`: Dành cho khách **VIP / Thanh tra (Inspector)**.
- `2 — POLITE (해요체)`: Dành cho **Khách thường (Citizen / Standard)**.
- `3 — CASUAL (반말)`: Dành cho **Học sinh / Sinh viên (Student)**.
- **Kết quả:**
  - *Khớp hoàn hảo (Perfect Match):* `+25% Patience` (Kiên nhẫn) và tiền tip cao.
  - *Chấp nhận được (Polite fallback):* `+10% Patience`.
  - *Sai cấp độ kính ngữ (Wrong Tone):* `-30% Patience`.

### 3.2 Pha 2 & 3: Hàng Đợi Đơn & Máy Lắp Câu SOV (Order Queue & Cooking Phase)
Sau khi chào khách, người chơi chọn món trong `OrderTicket` và lắp ráp câu tiếng Hàn theo cấu trúc **SOV (Subject – Object – Verb)** kèm tiểu từ (`에서`, `에`, `을/를`, `요/습니다`) trên `AutomationEngine`:
- **Pha chế biến chính (Phase 1):** Ví dụ `[그릴] [에서] [고기] [를] [굽다]` (Nướng thịt trên vỉ nướng).
- **Pha thêm nhân / Garnish (Phase 2 cho Burger):** Thêm `치즈` (Cheese), `김치` (Kimchi), hoặc `양파` (Onion) / `매운 소스` (Spicy Sauce) theo yêu cầu riêng (`mods`) của khách.
- Nếu lắp sai ngữ pháp hoặc sai thiết bị, món ăn bị hỏng (`RUINED_DISH`) hoặc gây cháy máy (`FIRE`), buộc phải dọn rác và làm lại trong khi thanh kiên nhẫn của khách tiếp tục tụt.

---

## 4. Quản Lý Kho & Kinh Tế (Inventory & Economy)

### 4.1 Quy Tắc Xếp Chồng 20 Đơn Vị (The 20-Item Stack Rule / Inventory Tetris)
- **Hệ thống Slot:** Xe tải có số ô chứa giới hạn (khởi đầu `10 slots`, nâng cấp tối đa `30 slots`).
- **Giới hạn mỗi Slot:** `1 Slot = tối đa 20 đơn vị` của cùng một lô nguyên liệu.
  - *Ví dụ:* Mua 45 cái Bánh mì (`bun`) sẽ chiếm `3 Slots` (`20 + 20 + 5`).

### 4.2 Hạn Sử Dụng & Hư Hỏng (Spoilage)
- Nguyên liệu tươi sống (`FRESH`: Thịt, Phô mai, Khoai tây, Kimchi, Hành tây) có số ngày sử dụng (`daysLeft`).
- Cuối mỗi ngày, `daysLeft` giảm đi `1`. Khi `daysLeft === 0`, nguyên liệu bị hỏng, không thể dùng để nấu ăn và bị tự động tiêu hủy kèm phạt Danh tiếng.
- Nguyên liệu khô (`DRY`: Bánh mì, Nước ngọt, Nước ép, Xăng) có `daysLeft = -1` (không hỏng).

### 4.3 Chợ Đầu Mối, Tiền Thuê & Vay Nợ (Market, Rent & Loans)
- **Giá động (Dynamic Pricing):** Giá nguyên liệu biến động mỗi ngày và được lưu cache theo ngày (`marketCache`).
- **Đặt hàng bằng tiếng Hàn (`RestockStation`):** Người chơi gõ lệnh `<Tên nguyên liệu> <Số lượng Thuần Hàn/Hán-Hàn> <Đơn vị đếm>` (ví dụ: `고기 열 개`).
- **Tiền thuê bãi & Vay nợ (`BailoutScreen`):** Khi âm vốn, người chơi có thể vay Ngân hàng (`BANK`) hoặc Tín dụng đen (`SHARK`), hoặc đi rửa bát làm thêm tại `AlbaMiniGame`.

---

## 5. Tiến Trình & Nâng Cấp (Progression & Unlocks)
1. **Kitchen Lab (`KitchenLab.tsx`):** Gõ phím Hangul từng nguyên liệu và phương pháp chế biến để nghiên cứu mở khóa món mới (`cheeseburger`, `fries`, `kimchiburger`, `soda`, `juice`).
2. **Research Center (`ResearchCenter.tsx`):** Mua thiết bị mới (Nồi chiên `Fryer`, Quầy nước `Beverage Station`), mở rộng kho chứa và mua Giấy phép khu vực (`Permits`: Khu dân cư, Đại học, Khu thương mại, Công viên).
3. **Truck Customizer (`TruckCustomizer.tsx`):** Độ màu sơn, biển hiệu Hangul, phụ kiện nóc xe (`Prop`), cửa sổ, bánh xe, lưới tản nhiệt và đèn gầm (`Underglow`).
