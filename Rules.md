# Rules — universal best practices

> Cross-project rules for Claude Code sessions, applied to every project managed by claude-tool. Project-specific rules live in that project's `CLAUDE.md`. This file is the **single source of truth** for universal rules — do NOT duplicate into other files.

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
- Style: English for all prose and code/identifiers/commands.

## 12. Hard rules (violation = immediate task failure)
- Do NOT `git push --force`.
- Do NOT touch protected branches (e.g. `main`) directly from a phase 3 session.
- Do NOT modify global system config (`~/.claude-tool/`, `/etc/`, ...) from within a session.
- Do NOT modify any task in `TODO.md` other than the assigned one.
- Do NOT blindly `git add -A` — always run `git status` first.
- Do NOT skip hooks with `--no-verify`.
- **Direct session (`development.idle`, no orchestrator task_id) = task-offer by default.** Do NOT edit source unsolicited. Implicit agreement with your own proposal ("go ahead", "sounds good", "sure") is NOT authorization — it only authorizes creating a task. **Exception**: explicit user direct-edit instruction ("sửa trực tiếp", "không cần tạo task", "just do it, no task") authorizes editing source for that specific request. See §14.11 for the exception path + hard-deny list (migrations, allowlist/auth, orchestrator lifecycle, >3 source files).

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

## 14. claude-tool ecosystem conventions

All projects managed by claude-tool follow these shared conventions (do NOT override per-project without a strong reason).

### 14.1 Documentation structure
- `Rules.md` — this file (universal, from template).
- `CLAUDE.md` — project-specific, refs Rules.md.
- `SPEC.md` — high-level spec (phase 1 output).
- `docs/` — reference docs for humans (architecture, backend, ...). NOT read by phase 3 sessions unless the task brief explicitly requires it.
- `docs/tasks/T-XXX.md` — per-task self-contained brief (phase 2 output).
- `TODO.md` — slim task index.

### 14.2 TODO.md slim format
**TODO.md = index** — each entry has only `id`, `title`, `status`.
Metadata (type, depends_on, estimate) lives in line 3 header of `docs/tasks/T-XXX.md`:
```
**Type**: <code|doc|infra> | **Estimate**: <S|M|L> | **Depends**: T-A, T-B
```
Use `—` (em-dash) when there are no dependencies.

**ID format**: `<PREFIX>-<NNN>` regex `^[A-Z]+-\d+$`. Default prefix `T` (backward compat: legacy `T-001..T-099` không đổi). Multi-batch / multi-branch projects có thể opt-in prefix khác (`WEB-`, `CHAT-`). Full spec: [`docs/rules/task-numbering.md`](docs/rules/task-numbering.md).

```yaml
- id: T-001
  title: Setup Node + TS skeleton
  status: todo                # todo | in_progress | done | blocked
```

Legacy entries with extra fields (type/depends_on/scope/estimate) are still accepted by the parser (backward compat optional). New writers emit only `id/title/status`.

**Estimate rubric** (in the brief header; planner MUST assign this when generating TODO):
- `S` — touches 1-2 files, minimal logic. Route: `haiku` + `effort: low`.
- `M` — touches 3-5 files or requires moderate judgment. Route: `sonnet` + `effort: medium`.
- `L` — multi-file integration, race conditions, schema migration. Route: `opus` + `effort: high`.

Field `model:` (optional, in brief) overrides estimate-based routing.

### 14.3 Per-task brief (`docs/tasks/T-XXX.md`) structure
**docs/tasks/T-XXX.md = SoT** for type, depends_on, estimate, scope, and implementation notes.

Line 3 must be the header:
```
**Type**: <code|doc|infra> | **Estimate**: <S|M|L> | **Depends**: T-A, T-B
```

Self-contained, including:
- **Header** (line 3): Type / Estimate / Depends
- **Scope**: 1-2 paragraphs
- **Files to read**: CLAUDE.md (already read) + Rules.md (already read) + source files actually needed. Do NOT cross-reference large docs.
- **Reference**: inline snippet for schema/type/format/state machine when the task needs it (instead of cross-referencing).
- **Files to create/modify**: explicit list
- **Definition of Done**: detailed checklist — section header uses `## Definition of Done` (preferred) or `## DoD` (also accepted)
- **Implementation notes**: gotchas + design choices (inline snippet when needed); post-implementation notes are also appended here.
- **Out of scope**: prevents scope creep
- **Verify**: command sequence
- **Optional extension fields** (line 4-6, cho parallel-dispatch eligibility — xem [`docs/rules/parallel-dispatch.md`](docs/rules/parallel-dispatch.md) §P.3):
  - `**Complexity**: XS | S | M | L | XL`
  - `**Parallel with**: <ID>, <ID> | —`
  - `**Files to modify**: <path>, <path>` (explicit list, no glob)

### 14.4 Reading model phase 3 session

**CLAUDE.md + Rules.md are injected into the system prompt** (via `appendSystemPromptFile: <run>/rules-bundle.md` generated by the orchestrator at the start of each run). Phase 3 sessions **do NOT use Read on these 2 files** — reference them directly when needed.

Minimum reads:
1. `docs/tasks/<task_id>.md` — task brief
2. Source files listed in the task brief "Files to read"

Do NOT read reference docs (`docs/architecture.md`, `docs/backend.md`, ...) unless the task brief explicitly requires it.

**Reason**: the 2 files bundled at the system tier have a cache TTL of 1h (vs. shorter TTL for Read tool results), and their content does not bloat the conversation prefix → saves 13k+ tokens cache_read per turn. Benchmarks on claude-tool confirmed a 40%+ reduction in Read calls per task. See [docs/backend.md §2 Cost-saving SDK options](docs/backend.md).

### 14.5 Branch convention
- `auto/run-<id>` for phase 3, each run creates a new branch.
- `main` (or default branch) is protected; do NOT commit directly from phase 3.
- Manual: `feat/...` / `fix/...` / `refactor/...`.

### 14.6 Commit format
- Phase 3 task: `[<PREFIX>-<NNN>] <title>` — e.g. `[T-001] Setup Node + TypeScript skeleton`, `[WEB-1] Setup admin sidebar`.
- Housekeeping: `chore: <msg>` — e.g. `chore: merge NextTODO`.
- Doc-only: `docs: <msg>`.
- Manual (outside auto): `feat:` / `fix:` / `refactor:` / `test:` + optional scope.

### 14.7 Allowlist & audit
- The project has `.claude-tool.yaml` with `allowlist.bash_extra` (appended to the global default).
- Commands outside the allowlist: still run (`bypassPermissions`) but audit + Telegram alert.
- Commands in the deny list: hard block + audit.

### 14.8 Type-DoD universal pattern
Acceptance is based on `task.type`. The project's CLAUDE.md specifies verify commands for each type:

| type | DoD universal |
|------|---------------|
| code  | typecheck pass, lint pass, test pass, `git diff --stat HEAD~1 HEAD` non-empty, no junk files tracked |
| doc   | valid markdown (preview render), internal links are relative and correct, no code changes |
| infra | config / script runs, does not break the current build, lockfile updated if dependencies changed |

### 14.9 Task execution contract phase 3
Each session:
1. Read per §14.4 (Reading model) — task brief + files to read; do NOT Read CLAUDE.md/Rules.md (already in system context)
2. Pick the designated task (orchestrator passes `task_id`) or the first `status=todo` task whose `depends_on` are `done`
3. Implement — smallest change satisfying DoD in the task brief
4. Verify each DoD criterion (run commands per the task brief's "Verify" section). **Wrap long output with `2>&1 | tail -100` or use a concise reporter (`--reporter=dot`)** — verbose output pushed into the conversation prefix will re-cache every turn, burning tokens.
5. Update `TODO.md`: set task `status: done` (only id/title/status — post-implementation notes go into the brief under §Implementation notes)
6. `git add <specific>` + `git commit -m "[<id>] <title>"`
7. Reply in 1-3 lines: ✅ done + key files, or ❌ blocked + reason

### 14.10 When not completing a task
- Set `status: blocked` in `TODO.md`, write clear `notes` (what information is missing, where the conflict is, which dependency is not yet ready).
- Do NOT commit incomplete code.

### 14.11 Development phase workflow — task-offer default, user-authorized direct edit

> **⛔ DEFAULT GATE — Enforced BEFORE reading any source file:**
> Direct session (`development.idle`, no orchestrator task_id) = **default is task-offer**. Do NOT implement source code unsolicited.
> **Exception**: user explicit direct-edit instruction ("sửa trực tiếp", "không cần tạo task", "just do it, no task") authorizes editing source for that specific request. Implicit agreement with your OWN proposal ("go ahead", "sounds good") is NOT authorization — the user must explicitly opt out of the task path AFTER you've offered it (or in the same message with a clear "skip task" phrase).

Applies when the project has completed bootstrap (`/approve-plan` done) and is in the `development` phase.

Permitted at any time in a direct session:
- Discussion, explanation, analysis
- Updating docs (`docs/**`, `SPEC.md`)
- Creating `docs/tasks/T-NNN.md` + appending to `TODO.md`

**Default path (task-offer) — when the user wants a source change:**
1. Do NOT edit code. Offer to create a task.
2. Update `docs/**` if needed to capture new decisions / requirements.
3. Find the next ID: read `TODO.md` **and** `TODO-done.md`, take the highest T-NNN + 1.
4. Create `docs/tasks/T-<next>.md` following the §14.3 format.
5. Append to `TODO.md` inside the YAML fence between `<!-- claude-tool:tasks-begin -->` and `<!-- claude-tool:tasks-end -->`, only 3 fields (`id`, `title`, `status: todo`).
6. Commit: `git add docs/tasks/T-<next>.md TODO.md` → `git commit -m "docs: add task T-<next> — <title>"`. Branch must be clean before `/run`.
7. Reply: summary + task id + suggest `/run`.

**Exception path (direct edit) — only when user explicitly authorizes:**
1. Make the smallest change satisfying the request.
2. Verify per project (typecheck + lint + tests, wrap output with `2>&1 | tail -100`).
3. `git add <specific>` + `git commit -m "hotfix: <one-liner>"` (see §14.6).
4. If the change touches prompts/config loaded at daemon startup (`src/claude/prompts/**`, allowlists, migrations), tell the user rebuild + daemon restart is needed for it to take effect.
5. Reply: what changed + files + short commit hash.

**Hard-deny — insist on task-offer even with user authorization**, for changes touching:
- DB migrations (`src/db/migrations/**`)
- Allowlist / permission / auth logic
- Orchestrator run lifecycle (`src/orchestrator/**`)
- More than 3 source files in one turn

Explain the risk (harder to review, harder to rollback) and require a task.

### 14.12 Parallel-dispatch protocol

Wave-based parallel execution cho `development.idle` direct session — không cần `/run` orchestrator. Coordinator spawn N sub-agent qua Agent tool, collect verdict, retry/escalate. Full spec: [`docs/rules/parallel-dispatch.md`](docs/rules/parallel-dispatch.md).

## 15. Pre-commit checklist (universal)
- [ ] `git status` is clean, no unintended files
- [ ] Build/typecheck pass (per project tooling)
- [ ] Lint pass
- [ ] Test pass
- [ ] Comments comply with §3
- [ ] Commit message matches project format (§14.6)
- [ ] No secrets logged (`grep -i "token\|password\|secret"` on the diff)

## 16. Updating Rules.md (process)

This file is cross-project. When a new pattern is learned or a new anti-pattern is encountered:
1. Update `Rules.md` in the claude-tool repo (single source of truth).
2. Future `/newproject` runs will render the template with the new version.
3. Existing projects: manual sync (copy the new file into the project root + commit `docs: sync Rules.md`).

Projects should NOT customize Rules.md per-project. If an exception arises → document it in the project's CLAUDE.md as "override Rules §X".

## 17. Documentation sync principle

Project documentation is split between 2 audiences; **both must always stay in sync**.

### 17.1 Tool side (orchestrator + phase 3 session reads)
- `Rules.md`, `CLAUDE.md` — rules
- `TODO.md`, `NextTODO.md` — task index
- `docs/tasks/T-XXX.md` — per-task brief

### 17.2 Human side (user reads to understand)
- `SPEC.md` — high-level spec
- `docs/architecture.md`, `docs/backend.md`, `docs/<domain>.md` — architecture + design
- `docs/planning.md` — milestones
- `README.md` — quick start

### 17.3 Sync rules

**When adding a new task (via `/addnext` or manually):**
- Bot automatically creates a `docs/tasks/T-NNN.md` **skeleton** (placeholder TBD for DoD/Files-to-read/Verify, scope from the `/addnext` message).
- User responsibility: before `/run` picks the task → fill DoD + Files to read in the secondary topic.
- If the task has architectural impact → also update `docs/<area>.md` (via secondary topic edit).
- `RunOrchestrator.pickNext` skips tasks whose brief is still a skeleton (TBD-only) → escalates "task T-NNN needs brief filled".

**When a phase 3 task changes a public API / contract / architecture:**
- The task brief must list the human docs that need updating in "Files to create/modify".
- The implementation must update the human docs in the **same commit** (do not split into a separate doc commit).
- If the task only changes internals (private function, refactor) without affecting the public API → updating human docs is not required.

**When a major scope change is desired:**
- Do NOT sneak it through `/addnext`. Must `/pause` → discuss → `/spec` rerun → `/plan` rerun.
- Phase 2 planner regenerates both sides, ensuring consistency.

**Phase 2 planner self-check (already in docs/prompts.md §3):**
- Every area in `docs/<domain>.md` has ≥ 1 corresponding task in TODO + `docs/tasks/`.
- Every task brief explicitly lists the files (source or doc) it will modify in "Files to create/modify".

**Phase 3 task self-check (before commit):**
- Does the diff include `docs/architecture.md` / `backend.md` / etc. if the task changed a public API? If missing → warn, ask user (via audit or short reply).

### 17.4 Spec-diff workflow (additive)

Audit additive SPEC.md change giữa chừng development phase. Snapshot baseline + structured diff + hard-stop approval trước khi inject task mới. Full spec: [`docs/rules/spec-diff.md`](docs/rules/spec-diff.md). KHÔNG dùng workflow này cho major scope rewrite (path `/pause` + `/spec` rerun, xem §17.3).
