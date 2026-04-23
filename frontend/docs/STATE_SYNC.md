# DOSSIER OS — State Synchronization

Reference: `docs/SYSTEM_SPEC.md` §4, §5

---

## 1. Core State Objects

### ObjectiveState

Derived state representing the single active project's current workflow position.

```ts
interface ObjectiveState {
  status: "idle" | "active" | "blocked" | "complete";
  objective: string;
  description: string;
  projectId: string | null;
  projectTitle: string;
  currentPhase: number | null;       // 1 | 2 | 3
  phaseName: string;
  tasks: ObjectiveTask[];
  completedTasks: number;
  totalTasks: number;
  blockers: string[];
  canProceed: boolean;
  nextAction: string;
}
```

`ObjectiveState` is **read-only** outside `ProjectContext`. It is never mutated directly. It is always re-derived via `ObjectiveEngine` after each mutation.

### ProducerSummary

Aggregated view across all projects, enriched with vault data.

```ts
interface ProducerSummary {
  active: ProducerItem[];
  blocked: ProducerItem[];
  next: ProducerItem[];
  counts: { active: number; blocked: number; complete: number };
  objectiveProjectId: string | null;
  generatedAt: string;
}
```

Each `ProducerItem` includes per-project `blockers` and `nextAction`, enriched by `ProducerEngine.enrichWithVault`.

---

## 2. ProjectContext

**File:** `src/context/ProjectContext.tsx`  
**Single source of truth** for all application state.

### State Owned

| State | Type | Description |
|---|---|---|
| `projects` | `Project[]` | Full project list fetched from API |
| `loading` | `boolean` | True during initial project fetch |
| `error` | `string \| null` | Last fetch error message |
| `objectiveState` | `ObjectiveState` | Derived from active project + vault |
| `producerSummary` | `ProducerSummary \| null` | Aggregated from backend producer API |
| `pinnedProjectIdRef` | `Ref<string \| null>` | Tracks active project selection (not React state) |
| `artifactCacheRef` | `Ref<Record<string, ArtifactCacheEntry>>` | In-memory artifact cache per project |

### State Not Owned

- No component owns a copy of `ObjectiveState`
- No component owns a copy of `ProducerSummary`
- No shadow state layers exist outside this context

---

## 3. Derivation — ObjectiveState

`ObjectiveState` is always derived, never stored directly from an API response.

**Primary path** (used when the backend is reachable):

```
fetchProjects()
  → refreshObjectiveState(projectList)
    → API: GET /api/projects/{id}/phase/requirements/current
    → API: GET /api/vault/{id}
    → ObjectiveEngine.deriveFromProjectWithVault(project, requiredSubtypes, vaultItems)
    → setObjectiveState(newObjective)
```

**Fallback path** (when requirements/vault fetch fails):

```
catch (err)
  → ObjectiveEngine.deriveObjective(sourceProjects)
  → setObjectiveState(fallback)
```

**Empty / no active project:**

```
sourceProjects.length === 0  →  ObjectiveEngine.deriveObjective([])  →  status: "idle"
activeProjects.length === 0  →  pinnedProjectIdRef = null  →  status: "idle"
```

---

## 4. Active Project Selection

The active project is tracked by `pinnedProjectIdRef` (a `useRef`, not `useState`).

### Selection Priority

1. `pinnedProjectIdRef.current` if it matches an active project id
2. Most-recently-updated active project (fallback if pin is stale or absent)

### Persistence

The pinned project id is persisted to `localStorage` under the key `dossier-os.active-project-id`.

| Operation | Effect on pin |
|---|---|
| `createProject` | Pin set to new project id |
| `selectProject` | Pin set to specified project id |
| `deleteProject` | Pin cleared if deleted id was pinned |
| Stale pin on load | Pin replaced with most-recent active project id |
| No active projects | Pin cleared |

Changes are written immediately via `persistPinnedProjectId()` and survive page reload.

---

## 5. Derivation — ProducerSummary

`producerSummary` is fetched and enriched by `fetchProducerSummary()`:

```
API: GET /api/producer/summary
  → collect unique projectIds across active + blocked + next
  → for each projectId in parallel:
      GET /api/projects/{id}/phase/requirements/current
      GET /api/vault/{id}
  → build VaultRequirementsMap
  → ProducerEngine.enrichWithVault(rawSummary, vaultMap)
  → setProducerSummary(enrichedSummary)
```

If the summary fetch fails, `producerSummary` remains `null`. Per-project vault failures silently fall back to empty requirements for that project.

---

## 6. Mutation → Refresh Rules

Every state mutation follows this sequence:

```
1. Call mutating action via API (axios)
2. Update local projects array via setProjects (optimistic or response-driven)
3. Call refreshObjectiveState()   ← recalculates from source
4. Call refreshProducerSummary()  ← recalculates from source
```

### Which Actions Trigger Both Refreshes

All mutating `context.actions` in `commandRegistry.ts` call both refreshes in order:

| Command | Mutation | refreshObjective | refreshProducer |
|---|---|---|---|
| `-a tas` | createTask | ✅ | ✅ |
| `-c tas` | toggleTask | ✅ | ✅ |
| `-d tas` | deleteTask | ✅ | ✅ |
| `do it` (task) | toggleTask | ✅ | ✅ |
| `do it` (phase) | advancePhase | ✅ | ✅ |
| `-a proj` | createProject | ✅ | ✅ |
| `-s proj` | selectProject | ✅ (via selectProject) | ✅ (via selectProject) |
| `-c spl/dis/reg` | createArtifact | ✅ (pre + post) | ✅ (pre + post) |
| `-e spl/dis/reg/bun` | exportArtifact | ✅ (pre + post) | ✅ (pre + post) |

The `executeArtifactAction` helper in `commandRegistry.ts` calls both refreshes **before** (to get fresh blocker state for gating) and **after** (to reflect any state changes post-export).

### selectProject

`selectProject` in `ProjectContext` calls both internally:

```ts
const selectProject = async (projectId: string) => {
  pinnedProjectIdRef.current = projectId;
  persistPinnedProjectId(projectId);
  await refreshObjectiveState();
  await fetchProducerSummary();
};
```

---

## 7. Synchronization Guarantees

- **No command reads state before refreshing it.** All mutating commands call `refreshObjectiveState` and `refreshProducerSummary` before reading updated state (via `getCurrentObjectiveState(context)`).
- **Live ref reads.** `Terminal.tsx` maintains `objectiveStateRef` and `producerSummaryRef` synced by `useEffect`. These are passed as `getObjectiveState` and `getProducerSummary` actions so commands always see the latest snapshot.
- **No stale objective from empty projects.** `refreshObjectiveState` returns early with `deriveObjective([])` when `sourceProjects.length === 0`. It does not clear a valid active state before the fetch resolves.
- **React sync.** `useEffect(() => { refreshObjectiveState(projects) }, [projects])` ensures derivation reruns any time the projects array changes, even outside command execution.

---

## 8. localStorage

Three keys are persisted:

| Key | Content | Owner |
|---|---|---|
| `dossier-os.active-project-id` | Pinned project id string or absent | `ProjectContext.tsx` |
| `dossier-os.terminal.history` | `TerminalLine[]` JSON array | `Terminal.tsx` |
| `dossier-os.terminal.command-history` | `string[]` JSON array | `Terminal.tsx` |

All reads include fallback handling (missing key, malformed JSON, wrong shape). None of these introduce a secondary state layer — they are initialized once via lazy `useState` initializers and written on every change via `useEffect`.
