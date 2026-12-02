# Phiên 01 — 2026-11-05: Thiết Lập Handoff, Cô Lập AgentMemory (`kbite`) & Audit `gamedata.json`

## 1. Yêu cầu & Diễn biến
1. **Đọc hiểu dự án (`food truck dev`):**
   - Kiểm tra cấu trúc repo **K-BITE Tycoon (`v1.5.1c`)**, nhánh `dev`, và trạng thái 13 file đang refactor dở (chuyển dữ liệu từ `public/data/recipes.json` và các hằng số trong `src/constants.ts`, `src/components/serving/constants.ts` sang `public/data/gamedata.json` thông qua `DataContext.tsx`).
2. **Học AI Workflow từ `THMX`, `SGPV`, `NBC`:**
   - Trích xuất 5 nguyên tắc làm việc từ `NBC_working_principles.md`, mô hình bàn giao 2 tầng (`Context Brief` + `Handoff Log`) từ `NBC` & `THMX`, cùng quy trình kiểm toán chéo bằng script.
3. **Triển khai Phương án A & Cô lập `agentmemory` (`project: kbite`):**
   - Khởi tạo hồ sơ bộ nhớ riêng trong `agentmemory` với `project: "kbite"` và gắn facet tag `project:kbite` (Memory IDs: `mem_mw3nyfxj_2416ba602324`, `mem_mw3nzv1z_fb60493e0e84`; Lesson ID: `lsn_39507deaa7d6e024`).
   - Xây dựng bộ tài liệu bàn giao tại `07_Session_Handoff/`, script kiểm toán tự động `scripts/audit-data.mjs` (`npm run audit`), và skill `.agents/skills/kbite-workflow/SKILL.md`.

## 2. Kết quả Audit Code & Dữ liệu (`npm run audit`)
- **TypeScript (`tsc --noEmit`):** PASS (0 lỗi).
- **Phát hiện 6 điểm chưa đồng bộ ghi vào `KBITE_context_brief.md` §5:**
  1. `sovWords` mục `o6` (`매운 소스`) tham chiếu `ingredientId: "spicy_sauce"` và `useCookingEngine.ts:355` trừ kho `spicy_sauce`, nhưng `spicy_sauce` chưa có trong `ingredients` và `marketCatalog`.
  2. `useCookingEngine.ts` dòng 350–357 vẫn dùng chuỗi `if/else` theo `object.id` (`o1`..`o9`) thay vì đọc `object.ingredientId`.
  3. `MENU_CATALOG` trong `src/components/serving/constants.ts` vẫn hardcode tên và icon món ăn (`OrderTicket.tsx`, `SceneStage.tsx` đang dùng).
  4. `TutorialContext.tsx` và `<TutorialProvider>` trong `App.tsx` đã trở thành dead code sau khi `ServingStation.tsx` chuyển sang dùng `servedCount` & `shiftTutorialStep`.
  5. Nguyên liệu `onion` có trong kho khởi đầu và chợ nhưng không nằm trong `requirements` của công thức nào trong `KitchenLab` (chỉ dùng làm garnish trong ca bán hàng).
  6. Hai file tạm ở thư mục gốc (`rewrite.js`, `keys.txt`) chưa được dọn dẹp.

## 3. Danh sách File đã tạo / sửa
| File | Hành động |
| :--- | :--- |
| `07_Session_Handoff/KBITE_working_principles.md` | Tạo mới |
| `07_Session_Handoff/KBITE_context_brief.md` | Tạo mới |
| `07_Session_Handoff/KBITE_handoff.md` | Tạo mới |
| `07_Session_Handoff/sessions/2026-11-05_S01_init_handoff_and_audit.md` | Tạo mới (file này) |
| `scripts/audit-data.mjs` | Tạo mới |
| `.agents/skills/kbite-workflow/SKILL.md` | Tạo mới |
| `package.json` | Thêm script `"audit"` |
