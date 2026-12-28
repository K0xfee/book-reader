# Rules — bootstrap phase (spec + plan)

> Excerpted from `Rules.md` §14.1–§14.3, §14.5–§14.6, §16–§17. Source of truth remains `Rules.md`.

## 14.1 Documentation structure
- `Rules.md` — universal rules (from template, cross-project).
- `CLAUDE.md` — project-specific, refs Rules.md.
- `SPEC.md` — high-level spec (output of phase 1).
- `docs/` — reference docs for humans (architecture, backend, ...). Do NOT read in phase 3 sessions unless the task brief explicitly requires it.
- `docs/tasks/T-XXX.md` — per-task self-contained brief (output of phase 2).
- `TODO.md` — slim index of tasks.

## 14.2 TODO.md slim format

**TODO.md = index** — each entry has only `id`, `title`, `status`.
Metadata (type, depends_on, estimate) lives in the header line 3 of `docs/tasks/T-XXX.md`:
```
**Type**: <code|doc|infra> | **Estimate**: <S|M|L> | **Depends**: T-A, T-B
```
Use `—` (em-dash) when there is no dependency.

```yaml
- id: T-001
  title: Setup Node + TS skeleton
  status: todo                # todo | in_progress | done | blocked
```

Legacy entries with extra fields (type/depends_on/scope/estimate) are still accepted by the parser (backward compat optional). New writers emit only `id/title/status`.

**Estimate rubric** (in the brief header; the planner MUST assign this when generating TODO):
- `S` — touches 1-2 files, little logic. Route: `haiku` + `effort: low`.
- `M` — touches 3-5 files or requires moderate judgment. Route: `sonnet` + `effort: medium`.
- `L` — multi-file integration, race condition, schema migration. Route: `opus` + `effort: high`.

The `model:` field (optional, in the brief) overrides estimate-based routing.

## 14.3 Per-task brief (`docs/tasks/T-XXX.md`) structure

**docs/tasks/T-XXX.md = SoT** for type, depends_on, estimate, scope, and implementation notes.

Line 3 must be the header:
```
**Type**: <code|doc|infra> | **Estimate**: <S|M|L> | **Depends**: T-A, T-B
```

Self-contained, comprising:
- **Header** (line 3): Type / Estimate / Depends
- **Scope**: 1-2 paragraphs
- **Files to read**: CLAUDE.md (already read) + Rules.md (already read) + actual source files needed. Do NOT cross-reference large docs.
- **Reference**: inline snippets for schema/type/format/state machine when the task needs them (instead of cross-referencing).
- **Files to create/modify**: explicit list
- **Definition of Done**: detailed checklist
- **Implementation notes**: gotchas + design choices (inline snippets when needed); post-implementation notes are also appended here.
- **Out of scope**: prevents scope creep
- **Verify**: command sequence

## 14.5 Branch convention
- `auto/run-<id>` for phase 3; each run creates a new branch.
- `main` (or the default branch) is protected; do NOT commit directly from phase 3.
- Manual: `feat/...` / `fix/...` / `refactor/...`.

## 14.6 Commit format
- Phase 3 task: `[<task-id>] <title>` — e.g. `[T-001] Setup Node + TypeScript skeleton`.
- Housekeeping: `chore: <msg>` — e.g. `chore: merge NextTODO`.
- Doc-only: `docs: <msg>`.
- Manual (outside auto): `feat:` / `fix:` / `refactor:` / `test:` + optional scope.

## 16. Updating Rules.md (process)

This file is cross-project. When a new pattern is learned or a new anti-pattern is encountered:
1. Update `Rules.md` in the claude-tool repo (single source of truth).
2. Future `/newproject` calls will render the template with the new version.
3. Existing projects: manual sync (copy the new file into the project root + commit `docs: sync Rules.md`).

Projects should NOT customize Rules.md per-project. If an exception arises → document it in the project's CLAUDE.md as "override Rules §X".

## 17. Documentation sync principle

Project documentation is split into 2 audiences; **both must always be kept in sync**.

### 17.1 Tool side (read by orchestrator + phase 3 sessions)
- `Rules.md`, `CLAUDE.md` — rules
- `TODO.md`, `NextTODO.md` — task index
- `docs/tasks/T-XXX.md` — per-task brief

### 17.2 Human side (read by users to understand the project)
- `SPEC.md` — high-level spec
- `docs/architecture.md`, `docs/backend.md`, `docs/<domain>.md` — architecture + design
- `docs/planning.md` — milestones
- `README.md` — quick start

### 17.3 Sync rules

**When adding a new task (via `/addnext` or manually):**
- The bot automatically creates a `docs/tasks/T-NNN.md` **skeleton** (TBD placeholders for DoD/Files-to-read/Verify; scope comes from the `/addnext` message).
- User responsibility: before `/run` picks up the task → fill in DoD + Files to read in the secondary topic.
- If the task has architectural impact → also update `docs/<area>.md` (via secondary topic edit).
- `RunOrchestrator.pickNext` skips tasks whose brief is still a skeleton (TBD-only) → escalates "task T-NNN needs brief filled in".

**When a phase 3 task changes a public API / contract / architecture:**
- The task brief must list the human docs to update under "Files to create/modify".
- The implementation must update the human docs in the **same commit** (do not split into a separate doc commit).
- If the task only changes internals (private function, refactor) with no public API impact → updating human docs is not required.

**When a major scope change is desired:**
- Do NOT sneak it through `/addnext`. Must `/pause` → discuss → rerun `/spec` → rerun `/plan`.
- The phase 2 planner regenerates both sides, ensuring consistency.

**Phase 2 planner self-check (already in docs/prompts.md §3):**
- Each area in `docs/<domain>.md` has ≥ 1 corresponding task in TODO + `docs/tasks/`.
- Each task brief explicitly lists the files (source or doc) it will modify under "Files to create/modify".

**Phase 3 task self-check (before commit):**
- Does the diff include `docs/architecture.md` / `backend.md` / etc. if the task changed a public API? If missing → warn, ask the user (via audit or a short reply).
