---
name: kbite-workflow
description: Quy trình làm việc chuẩn (Handoff/Handover, Cô lập AgentMemory project:kbite, SSOT Hierarchy & Self-Audit) cho dự án K-BITE Tycoon (Hangul Food Truck Tycoon).
---

# K-BITE TYCOON WORKFLOW & CANON SKILL

Skill này định nghĩa quy trình vận hành bắt buộc cho mọi phiên làm việc trên dự án **K-BITE Tycoon** (`C:\Users\Admin\Desktop\HFT`).

---

## 1. 5 NGUYÊN TẮC LÀM VIỆC BẮT BUỘC
1. **Plan First:** Luôn nêu kế hoạch ngắn gọn (các bước + đầu ra dự kiến) trước khi bắt tay sửa code hoặc dữ liệu.
2. **Chưa rõ thì hỏi (Phương án A/B):** Không tự suy diễn, không tự quyết định thay người dùng khi có điểm mơ hồ.
3. **Chọn đúng công cụ:** Sử dụng `cd 05_Digital_Prototype && npm run ci` (gồm `cargo test`, `tsc --noEmit`, `audit-data.mjs`, `cargo clippy -- -D warnings`) để kiểm tra Rust core, dữ liệu và TypeScript; dùng Subagent cô lập cho các việc nặng hoặc lặp lại.
4. **Self-Audit trước khi báo cáo:** Sau khi hoàn thành tác vụ, BẮT BUỘC chạy `cd 05_Digital_Prototype && npm run ci` và kiểm tra `git status` / `git diff`.
5. **Trả lời ngắn gọn, đủ ý:** Chi tiết lưu vào file trong `07_Session_Handoff/` hoặc các Trụ Cột `01_..06_`, câu trả lời trên chat chỉ tóm tắt kết quả và nêu câu hỏi cần chốt.

---

## 2. QUY TẮC CÔ LẬP AGENTMEMORY (`project: "kbite"`)
Để tuyệt đối không làm nhiễm chéo dữ liệu với các dự án khác (`nbc`, `sgpv`, `thmx-q2`):
- **Khi lưu (`memory_save`, `memory_lesson_save`):**
  - Bắt buộc truyền `project: "kbite"`.
  - Bắt buộc gắn tiền tố `(project: kbite)` ở đầu trường `content`.
  - Gắn thêm `memory_facet_tag` với `dimension: "project"`, `value: "kbite"`.
- **Khi tìm kiếm (`memory_recall`, `memory_smart_search`, `memory_lesson_recall`):**
  - Luôn truyền `project: "kbite"` (nếu công cụ hỗ trợ) và kèm từ khóa `kbite` trong `query`.
  - Bỏ qua toàn bộ kết quả trả về thuộc `nbc`, `sgpv`, hoặc `thmx-q2`.

---

## 3. QUY TRÌNH MỞ PHIÊN ("ĐỌC HANDOFF") & KẾT PHIÊN ("HANDOVER")

### Khi người dùng nói `"đọc handoff"` (hoặc bắt đầu phiên mới):
1. Đọc 3 file theo thứ tự:
   - `07_Session_Handoff/KBITE_working_principles.md`
   - `07_Session_Handoff/KBITE_context_brief.md`
   - `07_Session_Handoff/KBITE_handoff.md` (đọc mục mới nhất ở đầu file).
2. Gọi `memory_lesson_recall` với `project: "kbite"` và `query: "kbite"`.
3. Chạy `git status` để đối chiếu trạng thái thực tế của cây thư mục với bản ghi handoff.
4. Tóm tắt ngắn gọn trạng thái hiện tại và các mục đang mở để người dùng chọn việc ưu tiên.

### Khi người dùng nói `"handover"` (kết thúc phiên):
1. Chạy `cd 05_Digital_Prototype && npm run audit` (`tsc --noEmit && node scripts/audit-data.mjs`) để đảm bảo không có lỗi biên dịch và ghi nhận rõ các cảnh báo còn tồn đọng.
2. Tạo file log chi tiết tại `07_Session_Handoff/sessions/YYYY-MM-DD_SNN_<ten_ngan>.md`.
3. Thêm mục bàn giao mới lên **đầu file** `07_Session_Handoff/KBITE_handoff.md` (gồm: *Tài liệu/File đã sửa*, *Đã làm*, *Quyết định đã chốt*, *Còn treo / Việc tiếp theo*).
4. Cập nhật `07_Session_Handoff/KBITE_context_brief.md`, `00_MASTER_CODEX_INDEX.md`, và `CHANGELOG.md` nếu kiến trúc hoặc danh sách mâu thuẫn (`Known Inconsistencies`) thay đổi.
5. Lưu các quyết định bền vững mới vào `agentmemory` với `project: "kbite"`.

---

## 4. THỨ TỰ ƯU TIÊN NGUỒN SỰ THẬT (SSOT)
1. `07_Session_Handoff/KBITE_handoff.md` (Quyết định mới nhất).
2. `00_MASTER_CODEX_INDEX.md` & `01_Core_GDD/02_Master_Codebase_Architecture_v1.md` (Hiến pháp kiến trúc).
3. `05_Digital_Prototype/src/types.ts` & `05_Digital_Prototype/src/context/DataContext.tsx` (Type contracts).
4. `05_Digital_Prototype/public/data/gamedata.json` (Nguồn dữ liệu tĩnh duy nhất cho recipes, ingredients, marketCatalog, customerDialogue, calendarEvents, sovWords).
5. `05_Digital_Prototype/src/context/GameContext.tsx` (State & SaveData).
6. `05_Digital_Prototype/src/components/**` (UI Components — không được hardcode lại dữ liệu đã có trong `gamedata.json`).
