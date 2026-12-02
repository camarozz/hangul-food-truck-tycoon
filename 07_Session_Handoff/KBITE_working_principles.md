# K-BITE TYCOON — NGUYÊN TẮC LÀM VIỆC (ÁP DỤNG MỌI PHIÊN)

1. **Làm theo nhiều bước — lập kế hoạch trước (Plan First):** Nêu kế hoạch ngắn (các bước + đầu ra dự kiến) trước khi bắt tay thực thi.
2. **Chưa rõ thì hỏi (Phương án A/B):** Không tự giả định, không tự quyết thay người dùng khi có nhiều hướng thiết kế hoặc xử lý logic.
3. **Chọn đúng công cụ cho từng việc:** Dùng script kiểm toán (`npm run audit`), compiler (`npm run lint`), và subagent cô lập cho các tác vụ nặng/lặp lại.
4. **Xong việc phải tự kiểm tra (Self-Audit):** Luôn chạy `npm run audit` (gồm `tsc --noEmit` + `node scripts/audit-data.mjs`) và kiểm tra `git status` / `git diff` trước khi báo cáo hoàn thành.
5. **Trả lời ngắn gọn, đủ ý, bối cảnh rõ ràng:** Chi tiết dài nằm trong file hoặc sổ bàn giao, không dồn chữ vào câu trả lời trên khung chat.

---

## 🔒 QUY TẮC CÔ LẬP BỘ NHỚ AGENTMEMORY (`project: kbite`)
Để tránh nhiễm chéo dữ liệu với các dự án khác trên máy (`nbc`, `sgpv`, `thmx-q2`):
- **Khi lưu (`memory_save`, `memory_lesson_save`):** BẮT BUỘC truyền tham số `project: "kbite"` và gắn tiền tố `(project: kbite)` ở đầu nội dung `content`, kèm `memory_facet_tag` (`dimension: "project"`, `value: "kbite"`).
- **Khi truy vấn (`memory_recall`, `memory_smart_search`, `memory_lesson_recall`):** Luôn kèm từ khóa `kbite` hoặc truyền `project: "kbite"`, và **bỏ qua** mọi kết quả trả về thuộc `project: nbc`, `sgpv`, hoặc `thmx-q2`.
