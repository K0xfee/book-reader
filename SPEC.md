# books — SPEC

> High-level spec. Phiên bản 2: pivot từ SPA client-only sang client-server (file storage + text rendering).

## 1. Mục tiêu

Web app cá nhân để đọc sách PDF trên mobile là chính. Sách được **upload lên server và lưu dạng file**; server bóc **chỉ mục chương ra file metadata**. Khi đọc, client hiển thị danh sách chương; chọn chương nào thì server **trích và trả về nội dung dạng text** của riêng chương đó. Client chỉ giữ **trạng thái đọc** (vị trí, cỡ chữ). Đọc dạng text cho phép **chỉnh cỡ chữ thật** (reflow theo màn hình), thay cho zoom bitmap vốn vô dụng trên mobile.

## 2. Bối cảnh / vấn đề

Người dùng có nhiều sách PDF, muốn đọc trên mobile. Các PDF reader render toàn bộ sách làm scroll dài, khó định vị chương, zoom bitmap không reflow nên chữ hoặc quá nhỏ hoặc phải kéo ngang. Cần công cụ: lưu sách tập trung một nơi (server), đọc theo chương dưới dạng text reflow, chỉnh cỡ chữ mượt, nhớ vị trí đọc.

Phiên bản 1 (client-only, IndexedDB, render pdfjs bitmap, zoom) đã được thay thế bởi spec này.

## 3. Phạm vi

### In scope

- **Backend Node (cùng repo, TypeScript)**: HTTP API + file storage trên đĩa. Không dùng database.
- **Upload**: POST 1+ file PDF → server lưu file gốc + sinh file metadata chỉ mục chương.
- **Trích chỉ mục chương** từ **PDF outline (bookmarks)**: tên chương, trang đầu, trang cuối (suy ra từ trang đầu chương kế hoặc hết sách). Fallback khi không có outline: 1 chương "Full book". (Heuristic đoán chương từ text — xử lý ở một task sau, ngoài phạm vi lần pivot này.)
- **Metadata file** mỗi sách: `meta.json` chứa id, title, fileName, danh sách chương, addedAt.
- **API sách**: list, get metadata, delete.
- **API nội dung chương**: trả **text** của 1 chương (trích on-demand từ page range của PDF đã lưu).
- **Client**: book list (từ API), trang đọc hiển thị danh sách chương + nội dung chương dạng text, điều chỉnh **cỡ chữ (CSS, không zoom)** lưu persistent (localStorage), lưu **vị trí đọc** theo sách vào cookie, mobile-first UI.

### Out of scope

- Database (dùng file storage thuần).
- Sync cross-device, user account, authentication.
- Annotation, highlight, bookmark người dùng tự thêm.
- Full-text search.
- OCR cho PDF scan không có text layer (không có text layer → chương rỗng/ít text; cải thiện sau).
- Heuristic đoán chương khi PDF không có outline (task riêng sau pivot).
- Giữ layout/ảnh gốc của PDF trong trang đọc (chủ ý chuyển sang text reflow).
- Chuyển đổi định dạng (EPUB, MOBI, ...), chia sẻ, export, in.

## 4. Kiến trúc

```
client (Vite + React, port 3007)
  │  /api/* (Vite dev proxy → backend)
  ▼
backend (Node, TypeScript, port 3017)
  │
  ▼
file storage:  storage/books/<id>/book.pdf
               storage/books/<id>/meta.json
```

- Dev: Vite chạy port 3007, proxy `/api` → `http://127.0.0.1:3017`. `3007.luchao.vn` không đổi (reverse proxy vẫn trỏ vào Vite 3007).
- Trích outline + text dùng `pdfjs-dist` chạy trên Node.
- `storage/` nằm trong `.gitignore`.

### API

| Method | Path | Mô tả | Response |
|--------|------|-------|----------|
| POST   | `/api/books` | Upload 1 PDF (multipart) → lưu file + sinh meta | `meta.json` của sách |
| GET    | `/api/books` | Danh sách metadata (không kèm chương) | `[{id,title,fileName,chapterCount,addedAt}]` |
| GET    | `/api/books/:id` | Metadata đầy đủ (kèm danh sách chương) | `meta.json` |
| GET    | `/api/books/:id/chapters/:idx` | Text của 1 chương | `{title, text}` |
| DELETE | `/api/books/:id` | Xóa thư mục sách | `204` |

- `meta.json`: `{ id, title, fileName, chapters: [{title, startPage, endPage}], addedAt }`.
- Chapter text: trích bằng `page.getTextContent()` cho các trang trong `[startPage, endPage]`, nối theo dòng/đoạn. (Chất lượng tách đoạn cải thiện ở task heuristic sau.)

## 5. User flow chính

**Flow A — Import:** Mở app → book list + nút "Import PDF" → chọn 1+ file → upload lần lượt → mỗi sách parse outline xong hiện trong list (title + số chương).

**Flow B — Đọc:** Chọn sách → trang đọc hiện **danh sách chương** (từ meta) + mở chương 1. Chọn chương khác → fetch text chương đó → render. Chỉnh cỡ chữ (+/–). Rời app bất cứ lúc nào — vị trí lưu cookie.

**Flow C — Quay lại:** Mở app → chọn sách → đọc cookie → mở đúng chương + scroll về vị trí cũ.

**Flow D — Xóa:** Trong book list, nút xóa → confirm → DELETE sách + clear cookie liên quan.

## 6. State & persistence

- **Server**: file PDF gốc + `meta.json` (nguồn sự thật cho sách + chỉ mục).
- **Client (localStorage)**: cỡ chữ (px).
- **Client (cookie)**: vị trí đọc theo sách `{bookId, chapterIdx, scrollRatio, updatedAt}`; debounced khi scroll; giữ N sách gần nhất (LRU, N=20) để không vượt ~4KB. Lưu ý: không còn `pageIdx` (text reflow → định vị bằng `scrollRatio`).

## 7. Rủi ro & giả định

- **Giả định**: PDF có outline/bookmarks để index chương; không có → fallback 1 chương.
- **Giả định**: PDF có text layer để trích text. PDF scan không text layer → chương ít/không có text (OCR ngoài phạm vi, cải thiện sau).
- **Rủi ro — chất lượng tách đoạn từ `getTextContent`**: thứ tự item theo toạ độ, xuống dòng/đoạn cần heuristic. Lần pivot này nối cơ bản; cải thiện ở task riêng (user sẽ cung cấp file mẫu).
- **Rủi ro — dung lượng đĩa server**: file PDF lưu nguyên; không giới hạn trong phạm vi cá nhân, có thể thêm quota/xóa sau.
- **Rủi ro — multipart upload file lớn**: cần giới hạn kích thước hợp lý + báo lỗi rõ ràng.
