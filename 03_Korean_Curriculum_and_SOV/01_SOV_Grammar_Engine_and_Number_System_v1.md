---
title: Đặc Tả Máy Ngữ Pháp SOV, Tiểu Từ & Hệ Thống Số Đếm (SOV Spec)
version: v1
ngay: 2026-11-05
project: kbite
status: active
---

# 🇰🇷 K-BITE TYCOON — ĐẶC TẢ MÁY NGỮ PHÁP SOV, TIỂU TỪ & HỆ THỐNG SỐ ĐẾM (v1)

Tài liệu này định nghĩa toàn bộ quy tắc ngôn ngữ tiếng Hàn được mã hóa thành cơ chế gameplay trong [`kbite-core/src/korean/`](../05_Digital_Prototype/kbite-core/src/korean/mod.rs), [`src/types.ts`](../05_Digital_Prototype/src/types.ts), [`public/data/gamedata.json`](../05_Digital_Prototype/public/data/gamedata.json) và [`src/components/serving/hooks/useCookingEngine.ts`](../05_Digital_Prototype/src/components/serving/hooks/useCookingEngine.ts).

---

## 1. Cấu Trúc Câu SOV Trong Ca Bán Hàng (`AutomationEngine`)

Khác với tiếng Việt hay tiếng Anh (SVO), câu tiếng Hàn tuân theo cấu trúc **SOV (Subject/Location – Object – Verb)** với các **Tiểu từ (Particles / Cogs)** gắn ngay sau danh từ và hậu tố kính ngữ gắn sau động từ:

$$\text{[Địa điểm (Location)]} + \text{[에서 / 에]} + \text{[Tân ngữ (Object)]} + \text{[을 / 를]} + \text{[Động từ (Verb)]} + \text{[요 / 습니다]}$$

### 1.1 Bảng 20 Từ Vựng & Tiểu Từ SOV (`sovWords`)

| Nhóm (`type`) | ID | Chữ Hàn (`text`) | Nghĩa (`meaning`) | Icon | Liên Kết Nguyên Liệu (`ingredientId`) |
| :--- | :---: | :--- | :--- | :---: | :--- |
| **Location** | `l1` | 튀김기 | Fryer (Nồi chiên) | 🍟 | — |
| **Location** | `l2` | 그릴 | Grill (Vỉ nướng) | ♨️ | — |
| **Location** | `l3` | 컵 | Cup (Cốc/Ly) | 🥛 | — |
| **Object** | `o1` | 고기 | Meat (Thịt) | 🥩 | `beef` |
| **Object** | `o2` | 감자 | Potato (Khoai tây) | 🥔 | `potato` |
| **Object** | `o3` | 치즈 | Cheese (Phô mai) | 🧀 | `cheese` |
| **Object** | `o4` | 김치 | Kimchi | 🥬 | `kimchi` |
| **Object** | `o5` | 양파 | Onion (Hành tây) | 🧅 | `onion` |
| **Object** | `o6` | 매운 소스 | Spicy Sauce (Sốt cay) | 🌶️ | `spicy_sauce` *(Cần đồng bộ)* |
| **Object** | `o8` | 탄산음료 | Soda (Nước ngọt) | 🧪 | `soda` |
| **Object** | `o9` | 주스 | Juice (Nước ép) | 🧃 | `juice` |
| **Verb** | `v1` | 굽다 | To Grill (Nướng) | 🔥 | — |
| **Verb** | `v2` | 튀기다 | To Fry (Chiên) | ⚡ | — |
| **Verb** | `v3` | 넣다 | To Add (Thêm vào) | ➕ | — |
| **Verb** | `v4` | 따르다 | Pour (Rót) | 💧 | — |
| **Particle** | `p2` | 를 | Tiểu từ Tân ngữ (Object Cog) | — | — |
| **Particle** | `p3` | 에서 | Tiểu từ Nơi diễn ra hành động (`at/in`) | — | — |
| **Particle** | `p6` | 에 | Tiểu từ Đích đến (`in/to` — dùng cho Garnish/Rót) | — | — |
| **Particle** | `p4` | 요 | Đuôi lịch sự (`POLITE` — 해요체) | — | — |
| **Particle** | `p5` | 습니다 | Đuôi trang trọng (`FORMAL` — 하십시오체) | — | — |

### 1.2 Quy Tắc Phân Biệt `에서` (`p3`) vs. `에` (`p6`)
- **Pha 1 (Nấu chính — Grill/Fry):** Bắt buộc dùng `에서` (`p3`) sau `그릴` hoặc `튀김기` (chỉ nơi diễn ra hành động chế biến).
- **Pha 2 (Thêm nhân / Garnish Burger) & Đồ uống (`컵`):**
  - Với đồ uống (`컵` + `따르다`): Dùng `에` (`p6`) chỉ hướng rót chất lỏng vào cốc (`컵에 탄산음료를 따르다`).
  - Với Garnish (`치즈`, `김치`, `양파`, `매운 소스` + `넣다`): **CẤM** dùng `에서` (`p3`); chỉ dùng `에` (`p6`) hoặc bỏ trống vị trí Location.

---

## 2. Hệ Thống Số Đếm Kép (Dual Korean Number System)

Được định nghĩa tại [`kbite-core/src/korean/numbers.rs`](../05_Digital_Prototype/kbite-core/src/korean/numbers.rs) và nối ra Frontend qua [`src/types.ts`](../05_Digital_Prototype/src/types.ts):
1. **Số Thuần Hàn (`toNativeKorean`, 1 – 99):**
   - `하나 (한), 둘 (두), 셋 (세), 넷 (네), 다섯, 여섯, 일곱, 여덟, 아홉, 열, 스물, 서른, 마흔, 쉰...`
   - **Ứng dụng trong game:** Đếm số lượng vật phẩm đi kèm từ chỉ đơn vị (`개` - cái, `병` - chai, `근` - cân) trong `RestockStation`, `OrderTicket`, `AlbaMiniGame` và đọc **Giờ (`시`)** trên đồng hồ ca làm việc.
2. **Số Hán-Hàn (`toSinoKorean`, 1 – 999,999+):**
   - `일, 이, 삼, 사, 오, 육, 칠, 팔, 구, 십, 백, 천, 만...`
   - **Ứng dụng trong game:** Đọc **Tiền tệ (`원` - Won)**, đếm đơn vị đo lường ngoại lai (`리터` - Lít xăng), và đọc **Phút (`분`)** trên đồng hồ ca làm việc.

---

## 3. Ma Trận Kính Ngữ 3 Tầng (`PolitenessLevel`)

| Phân Loại Khách (`type`) | Mức Kính Ngữ (`politeness`) | Câu Chào Mẫu (`greetings`) | Đuôi Động Từ SOV Yêu Cầu |
| :--- | :---: | :--- | :--- |
| **Student (`STUDENT`)** | `CASUAL` (반말) | `안녕! 뭐 줄까?`, `왔어? 뭐 먹을래?` | Không cần tiểu từ đuôi câu (hoặc trống) |
| **Citizen (`STANDARD`)** | `POLITE` (해요체) | `어서오세요`, `안녕하세요, 뭐 드릴까요?` | Gắn `요` (`p4`) |
| **Inspector (`VIP`)** | `FORMAL` (하십시오체) | `안녕하십니까`, `어서 오십시오` | Gắn `습니다` (`p5`) |
