# books — project config

## 3. Tech stack

- **Runtime/bundler**: Vite 5 + TypeScript (strict) + React 18.
- **PDF engine**: `pdfjs-dist` (official Mozilla pdf.js). Dùng cho: parse outline (chapters), render page lên canvas, extract metadata.
- **Storage**:
  - Sách (PDF binary) + chapter index: IndexedDB qua `idb` wrapper.
  - Reading position: `document.cookie` (per spec requirement) — custom small helper, LRU evict khi quá N sách.
  - Font-size setting: `localStorage` (global, không per-book).
- **Styling**: CSS modules hoặc plain CSS — không Tailwind cho scope nhỏ này.
- **Testing**: Vitest (unit) + jsdom. Playwright/e2e ngoài scope phase 1.
- **Lint/format**: ESLint + Prettier (config tối thiểu, strict TS).
- **Package manager**: npm.

## 4. Repo structure mục tiêu

```
books/
├─ index.html
├─ vite.config.ts
├─ tsconfig.json
├─ package.json
├─ src/
│  ├─ main.tsx                   # entry
│  ├─ App.tsx                    # router: book-list | reader
│  ├─ pdf/
│  │  ├─ loader.ts               # pdfjs-dist wrapper (load, worker setup)
│  │  ├─ outline.ts              # extract chapter index từ PDF outline
│  │  └─ render.ts               # render 1 page lên canvas với scale
│  ├─ storage/
│  │  ├─ books-db.ts             # IndexedDB CRUD cho sách + index
│  │  ├─ reading-position.ts     # cookie read/write + LRU
│  │  └─ font-size.ts            # localStorage get/set
│  ├─ features/
│  │  ├─ book-list/              # list, import, delete
│  │  └─ reader/                 # chapter viewer, font control, nav
│  ├─ types.ts                   # Book, Chapter, ReadingPosition
│  └─ styles/
└─ tests/                        # vitest unit tests (co-located .test.ts cũng ok)
```

## 5. File scope per topic role

N/A — chỉ cần thiết khi project có topic model riêng.

## 6. Verify commands per type-DoD

Áp dụng vào type-DoD universal (xem Rules.md §14.8):

| type  | Command |
|-------|---------|
| code  | `npm run typecheck 2>&1 \| tail -50 && npm run lint -- --quiet && npm test -- --run --reporter=dot 2>&1 \| tail -100` |
| doc   | (manual preview render check) |
| infra | `npm run build 2>&1 \| tail -50` (Vite build sanity) |

Note: Vitest cần `--run` để không chạy watch-mode trong CI/session.

## 7. Project-specific anti-patterns

(Bổ sung lên Rules.md §13 universal anti-patterns.)

- ❌ Import `pdfjs-dist` trực tiếp trong React component → đi qua `src/pdf/` wrapper để worker config + API nhất quán.
- ❌ Đọc/ghi IndexedDB trực tiếp từ component → đi qua `src/storage/books-db.ts`.
- ❌ Đọc/ghi `document.cookie` trực tiếp từ component → đi qua `src/storage/reading-position.ts` (giữ LRU + size guard).
- ❌ Render toàn bộ các trang của chương cùng lúc → lazy render trong viewport (tránh lag trên mobile cho chương dài).
- ❌ Hard-code pdf.js worker URL → dùng `?worker` import của Vite hoặc `import.meta.url` để Vite tự resolve.

## 8. Common dev commands

| Lệnh | Mục đích |
|------|---------|
| `npm install` | Cài deps |
| `npm run dev` | Vite dev server (mặc định port 5173) |
| `npm run build` | Build production |
| `npm run preview` | Preview build đã build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest |

## 9. Allowlist policy

Default allowlist + deny list ở `~/.claude-tool/config.yaml` (global). Project bổ sung qua `.claude-tool.yaml` field `allowlist.bash_extra` (append). Xem Rules.md §14.7 cho semantics.

---

Created: 2026-12-28
