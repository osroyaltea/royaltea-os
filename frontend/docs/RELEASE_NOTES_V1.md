# DOSSIER OS — Release Notes v1.0

**Date:** April 22, 2026  
**Status:** Core architecture frozen for v1

---

## 1. Completed Systems

### Command Engine
- **Registry-driven architecture** with 27 commands across 7 groups
- **Intent resolver** with fixed priority stack (vault → task → phase → export-ready → idle)
- **Deterministic execution pipeline** (parse → resolve → execute → refresh → output)
- **Canonical output format** (SYSTEM / SYSTEM ERROR)
- **ESLint enforcement** for command architecture integrity
- **Smoke test suite** with registry, state, intent, and artifact assertions

### State Synchronization
- **ProjectContext** as single source of truth
- **ObjectiveState** derived from active project + vault requirements
- **ProducerSummary** aggregated from producer API + vault enrichment
- **Active project pinning** persisted to localStorage
- **Automatic derivation** on every mutation (refreshObjectiveState + refreshProducerSummary)
- **No shadow state layers**

### Terminal & CLI
- **Command autocomplete** ranked by context relevance
- **History persistence** (transcript + command recall)
- **Live input retention** on failure, clear on success
- **Registry-driven help** (`help`, `-h`, `-cmd`)
- **Suggestion engine** powered by intent resolver

### Project Management
- **Project CRUD** via `-a proj`, `-s proj`, `-v proj`
- **Template mapping** (single/album/visual/bundle → audio/visual-album/visual/document)
- **Exact id match, exact title match, unambiguous partial match** for switching
- **Active project tracking** with stale fallback
- **Pinned project persistence** across sessions

### Task Management
- **Phase-scoped tasks** in current project
- **Task CRUD** (`-a tas`, `-c tas`, `-d tas`, `-t`)
- **Task reference resolution** by id, index, or label
- **Phase advancement** via `do it` (executor) or `advancePhase` action

### Artifact System
- **Create (-c) vs export (-e) semantics** properly gated
- **Export blocker checking** against merged Objective + Producer blockers
- **Artifact types:** split-sheet (txt), distribution-record (json), registration-file (json), bundle (pdf)
- **Deterministic filename convention:** `dossier-{projectToken}-{titleSlug}-{suffix}.{ext}`
- **Metadata-driven generation** for split-sheet, distribution-record, registration-file
- **PDF bundle export** via `generatePDF`
- **In-memory cache** per project session

### Vault Integration (Partial)
- **Vault blockers** propagate to merged blocker list
- **Vault requirements** fetched per-project during objective derivation
- **Open archive command** (`-o arc`) for vault navigation
- **Blocker detection** for missing vault items (vault-specific language pattern matching)

---

## 2. Command Groups

### Objective (7 commands)
- `next` — resolve and show top intent
- `do it` — execute the safest resolved intent
- `action` — alias for next
- `status` — full objective + producer status
- `show objective` — objective detail only
- `what's missing` — unmet task + vault requirements
- `why blocked` — merged blocker analysis

### Open / Navigation (7 commands)
- `-o own` — ownership section
- `-o rel` — release data section
- `-o id` — identifiers section
- `-o dis` — distribution section
- `-o proj` — projects workspace
- `-o term` — terminal view
- `-o arc` — archive / vault section
- `-o t` — objective task view
- `focus` — generic view focus by name

### Tasks (4 commands)
- `-a tas` — add task to phase
- `-t` — list tasks
- `-c tas` — complete task by id/index/label
- `-d tas` — delete task

### Projects (3 commands)
- `-a proj` — create project (type: single/album/visual/bundle)
- `-s proj` — switch active project (id/exact title/partial title)
- `-v proj` — list all projects with active marker

### Artifacts (7 commands)
- `-c spl` — prepare split sheet
- `-e spl` — export split sheet
- `-c dis` — prepare distribution record
- `-e dis` — export distribution record
- `-c reg` — prepare registration file
- `-e reg` — export registration file
- `-e bun` — export bundle (pdf)

### Query / Suggestions (2 commands)
- `suggest` — top 3 intent recommendations
- `what can i export` — export readiness + blockers

### System (3 commands)
- `help` / `-h` / `?` — grouped verbose help
- `-cmd` — compact command catalog
- `clear` / `cls` — clear terminal history

---

## 3. Known Limitations (Non-Critical for v1)

| Limitation | Scope | Rationale |
|---|---|---|
| No embedded backend | Architecture | Backend API (61234) required for projects, vault, producer data |
| Single active project | Terminal | Session limited to one active project at a time (pinned) |
| No offline mode | Connectivity | All state mutations require live backend connection |
| No real-time sync | Concurrency | No change notifications; state is refreshed on-demand after mutations |
| No multi-user / collaboration | Design | Each terminal session is independent; no project locking |
| No custom metadata entry UI | UI | Artifact metadata derived from `project.metadata` object only; no edit forms |
| No vault asset upload UI | UI | Vault requirements checked but no UI to add vault items |
| No undo/redo | State | Every command commits to backend immediately; no local transaction queue |
| No command rollback | State | Failed mutations may leave partial state; refresh resolves consistency |

---

## 4. Architecture Freeze

### v1 Core is Locked

The following are considered **frozen** for v1:

- **Command pipeline** (parse → resolve → execute → refresh → output) — no flow changes
- **CommandRegistry structure** — no new registry layout
- **Intent resolver priority stack** — no priority reordering
- **State synchronization semantics** — no refresh timing changes
- **ProjectContext API** — no action shape changes
- **Artifact system semantics** — create/export distinction, blocker gating
- **Terminal persistence keys** — localStorage key names stable
- **Canonical output formats** — SYSTEM / SYSTEM ERROR titles and structure

### What Can Evolve in Point Releases

- Command implementations (same pipeline, different business logic)
- Blocker patterns and vault requirements logic
- Artifact content templates
- UI styling and layout
- Performance optimizations
- Error messages and help text

### v2 or Later

All other ideas captured in `docs/V2_IDEAS.md`.

---

## 5. Testing & Validation

- **Type checking:** `npx tsc --noEmit` — no errors
- **Build:** `npm run build` — dist/ artifacts created
- **Linting:** `npx eslint src/` — 0 errors (architecture guardrails active)
- **Smoke tests:** `npm run smoke` — all assertions pass

## 6. Documentation

- `docs/SYSTEM_SPEC.md` — v1 spec
- `docs/COMMAND_ENGINE.md` — execution pipeline and registry structure
- `docs/STATE_SYNC.md` — state ownership and derivation rules
- `docs/ARTIFACTS.md` — artifact types, semantics, and file naming
- `docs/PR-CHECKLIST.md` — contribution guidelines for future changes
