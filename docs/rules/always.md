# Rules — always (every phase, every session)

> Excerpted from `Rules.md` §1–§13 + §15. Source of truth remains `Rules.md`.

## 1. Mindset
- Smallest change satisfying DoD. Don't over-engineer.
- YAGNI. Do not add features for hypothetical future needs.
- 3 similar lines > premature abstraction.
- Trust internal calls. Validate at boundary (config load, user input, external API).
- No half-finished work. Ship done or mark blocked. Do not commit incomplete code.

## 2. Code quality (language-agnostic)
- Strict typing where the language supports it; avoid `any` / dynamic.
- Named exports, no default exports.
- Small files: target < 200 lines/file.
- Single responsibility per module.
- Prefer pure functions for logic; isolate side effects into a thin shell.
- Module names should clearly express what they do.

## 3. Comments
- Default: NO comments.
- Add a comment only for **non-obvious WHY**: workaround (include a link to the relevant issue), implicit invariant, performance trick with a clear reason.
- Do NOT comment on WHAT (the name already says it).
- Do NOT add history comments (`// added for X`, `// removed Y`, `// used by Z`).
- Do NOT put TODO comments in code (put them in `TODO.md` / `NextTODO.md`).

## 4. Error handling
- Domain errors must be typed; do not throw plain strings.
- Fail fast at the boundary. Trust internal code — do not wrap every await in try/catch.
- Always `await`; no floating promise. Have a top-level `unhandledRejection` handler.
- Never swallow errors silently — log + rethrow or escalate.

## 5. Git hygiene
- Stage purposefully: `git add <specific>`, do NOT blindly `git add -A`.
- `git status` before committing — check for unintended files (`node_modules`, `.env`, `dist/`).
- One concern per commit.
- Commit format per project — see the project's CLAUDE.md (§14.6 is the ecosystem baseline).

## 6. Naming
- `camelCase` for variables/functions.
- `PascalCase` for classes/types/interfaces.
- `UPPER_SNAKE_CASE` only for true compile-time constants.
- Files: follow language convention (kebab-case for TS/JS).
- Test files: `<source>.test.<ext>`.
- Avoid abbreviations except common ones (`id`, `cfg` ok; `usr`, `mng` not ok).

## 7. File handling
- Atomic writes for important state: `write tmp → rename`.
- Never log secrets. Mask `***...<last4>` if needed for debugging.
- Absolute paths in logs; relative paths only in UI/messages.
- Explicit UTF-8 encoding.

## 8. Concurrency
- Lock per logical resource for all shared writes.
- Acquire in `try` → release in `finally`.
- Do not await long operations while holding a lock unnecessarily.
- Pull-based async iterator > event subscription for streams (easier backpressure).
- Single in-flight per resource; bounded queue, overflow → reject.

## 9. Security
- Strictly whitelist input.
- Do not log or commit secrets (`.env*` in `.gitignore`).
- Permission bypass = audit + alert, never silent.
- Hard deny list for dangerous operations.
- No shell injection — escape via array form (`spawn`, `execFile`), not `exec` string.

## 10. Testing
- Unit test the public API of each important module.
- Mock carefully — only external dependencies (network, fs when needed). Mocking internal heavily → use integration tests instead.
- Test name describes behavior: `"refuses second running run for same project"`, not implementation.
- Trust internal code — do not over-validate in tests.

## 11. Documentation
- Update docs when changing public API.
- Use relative paths for internal links.
- Code blocks must have a language tag.
- Style: English for all prose and code/identifiers.

## 12. Hard rules (violation = immediate task failure)
- Do NOT `git push --force`.
- Do NOT touch protected branches (e.g. `main`) directly from a phase 3 session.
- Do NOT modify global system config (`~/.claude-tool/`, `/etc/`, ...) from within a session.
- Do NOT modify any task in `TODO.md` other than the assigned one.
- Do NOT blindly `git add -A` — always run `git status` first.
- Do NOT skip hooks with `--no-verify`.
- **Direct session (`development.idle`, no orchestrator task_id) = task-offer by default.** Do NOT edit source unsolicited. Implicit agreement with your own proposal ("go ahead", "sounds good", "sure") is NOT authorization — it only authorizes creating a task. **Exception**: explicit user direct-edit instruction ("sửa trực tiếp", "không cần tạo task", "just do it, no task") authorizes editing source for that specific request. Hard-deny list (still requires task even with user authorization): DB migrations, allowlist/auth logic, orchestrator lifecycle, >3 source files. See §14.11.

## 13. Universal anti-patterns
- ❌ Subscribe to streams via callback → use async iterator.
- ❌ Access DB tables directly outside the repo layer.
- ❌ String-concat shell commands → escape via array form.
- ❌ Edit structured files (YAML/JSON) with partial regex → parse object, mutate, re-serialize.
- ❌ Catch an error and continue as if nothing happened → escalate or rethrow.
- ❌ `setTimeout` to wait for async → await the Promise properly.
- ❌ Mock internal code heavily in tests → use integration tests instead of mocking.
- ❌ Cross-reference large docs in task brief → inline the snippet.
- ❌ Duplicate rules / DoD across 2+ files → consolidate into a single source of truth.

## 15. Pre-commit checklist (universal)
- [ ] `git status` is clean, no unintended files
- [ ] Build/typecheck pass (per project tooling)
- [ ] Lint pass
- [ ] Test pass
- [ ] Comments comply with §3
- [ ] Commit message matches project format (§14.6)
- [ ] No secrets logged (`grep -i "token\|password\|secret"` on the diff)
