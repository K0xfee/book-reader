# books — SPEC

> High-level spec, output của phase 1. Phase 2 đọc file này để generate `docs/`, `TODO.md`, `docs/tasks/T-XXX.md`.

## 1. Mục tiêu

Web app cá nhân (SPA, không backend) để đọc sách PDF trên mobile là chính. Import nhiều sách một lần, mỗi lần đọc 1 sách; load từng chương một; điều chỉnh font-size cho vừa màn hình; lưu vị trí đọc theo từng sách vào cookie để mở lại đúng chỗ.

## 2. Bối cảnh / vấn đề

Người dùng có nhiều sách PDF, muốn đọc trên mobile. Các PDF reader sẵn có render toàn bộ sách làm scroll dài, khó định vị chương, không nhớ vị trí đọc theo từng sách, và font/zoom không tối ưu cho màn hình nhỏ. Cần công cụ đơn giản, chạy trực tiếp trên trình duyệt, không cần đăng nhập/sync, không cần server.

## 3. Phạm vi

### In scope

- Import 1+ file PDF qua file picker; lưu persistent giữa các phiên (IndexedDB).
- Trích xuất chỉ mục chương từ **PDF outline (bookmarks)** của file: tên chương, trang đầu, trang cuối (tính từ trang đầu chương kế tiếp hoặc hết sách).
- Fallback khi PDF không có outline: coi toàn bộ sách là 1 chương duy nhất.
- Danh sách sách đã import: hiển thị, chọn để đọc, xóa.
- Trang đọc: load 1 chương mỗi lần, render các trang PDF liên tiếp trong chương.
- Điều hướng chương kế tiếp / chương trước.
- Điều chỉnh font-size (zoom scale của pdf.js) — có giá trị min/max hợp lý; setting lưu persistent (localStorage).
- Lưu vị trí đọc theo từng sách vào **cookie**: `{bookId, chapterIdx, pageIdx, scrollRatio}`; cập nhật debounced khi scroll. Mở lại sách → restore đúng vị trí.
- Mobile-first UI, responsive lên desktop.

### Out of scope

- Backend / server / sync cross-device.
- User account, authentication.
- Annotation, highlight, bookmark do người dùng tự thêm.
- Full-text search trong sách.
- OCR cho PDF scan không có text layer (font-size vẫn hoạt động vì là zoom bitmap, nhưng không trích được outline → rơi vào fallback 1-chương).
- Heuristic tự đoán chương khi PDF không có outline (ví dụ: regex "Chapter N").
- Chuyển đổi định dạng (EPUB, MOBI, ...).
- Chia sẻ, export, in.

## 4. User flow chính

**Flow A — Import sách lần đầu:**
1. Mở app → thấy book list rỗng + nút "Import PDF".
2. Chọn 1+ file PDF → app parse outline → hiển thị spinner.
3. Parse xong → sách xuất hiện trong list, có tên (từ metadata hoặc tên file) + số chương.

**Flow B — Đọc sách mới:**
1. Chọn sách từ list → mở trang đọc ở chương 1.
2. Scroll để đọc; chỉnh font-size nếu cần (nút + / –).
3. Hết chương → nhấn "Chương kế" → load chương kế tiếp (reset scroll về top).
4. Đóng/rời app bất cứ lúc nào — vị trí đã được lưu cookie.

**Flow C — Quay lại sách đã đọc:**
1. Mở app → chọn sách từ list.
2. App đọc cookie → mở đúng chương + scroll về đúng vị trí cũ.

**Flow D — Xóa sách:**
1. Trong book list, long-press (mobile) hoặc nút xóa → confirm → xóa khỏi IndexedDB và cookie liên quan.

## 5. Rủi ro & giả định

- **Giả định**: PDF người dùng đưa vào có outline/bookmarks cho các sách cần index theo chương. Sách không có outline chấp nhận trải nghiệm fallback (1 chương, scroll dài).
- **Rủi ro — IndexedDB quota**: trình duyệt mobile có thể giới hạn storage (thường ~50MB+ nhưng không cố định). Mitigation: hiển thị cảnh báo nếu import fail do quota, cho user xóa sách cũ.
- **Rủi ro — pdf.js performance sách lớn trên mobile**: render nhiều trang cùng lúc có thể lag. Mitigation: render page-by-page lazy khi scroll vào viewport (virtual list đơn giản trong phạm vi 1 chương).
- **Rủi ro — cookie size limit (~4KB)**: vị trí đọc nhỏ (vài trăm byte / sách) nhưng nếu user import rất nhiều sách sẽ vượt. Mitigation: chỉ lưu vị trí của N sách đọc gần nhất (ví dụ N=20), evict LRU.
- **Giả định**: trình duyệt hỗ trợ IndexedDB, Cookie, pdf.js (Chrome/Safari/Firefox hiện đại — đủ).
