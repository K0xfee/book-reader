# books — project config

## 3. Tech stack

TBD (phase 2).

## 4. Repo structure mục tiêu

TBD (phase 2).

## 5. File scope per topic role

N/A — chỉ cần thiết khi project có topic model riêng.

## 6. Verify commands per type-DoD

Áp dụng vào type-DoD universal (xem Rules.md §14.8). Phase 2 fill command cụ thể cho mỗi type:

| type  | Command |
|-------|---------|
| code  | TBD     |
| doc   | TBD     |
| infra | TBD     |

## 7. Project-specific anti-patterns

(Bổ sung lên Rules.md §13 universal anti-patterns.)

TBD (phase 2 fill).

## 8. Common dev commands

TBD (phase 2).

## 9. Allowlist policy

Default allowlist + deny list ở `~/.claude-tool/config.yaml` (global). Project bổ sung qua `.claude-tool.yaml` field `allowlist.bash_extra` (append). Xem Rules.md §14.7 cho semantics.

---

Created: 2026-12-28
