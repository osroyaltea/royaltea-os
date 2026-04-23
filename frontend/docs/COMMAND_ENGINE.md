# DOSSIER OS — Command Engine

Reference: `docs/SYSTEM_SPEC.md` §2, §3, §9

---

## 1. Execution Pipeline

Every command follows a fixed, linear pipeline:

```
rawInput
  → parseCommand()          [src/engine/parseCommand.ts]
  → aliasMap lookup         [commandRegistry.aliasMap]
  → definition.execute()    [commandRegistry.ts — inline per-command handler]
  → context.actions.*       [mutations via CommandContext only]
  → refreshObjectiveState() + refreshProducerSummary()
  → CommandResult { ok, output, effect }
```

The single public entry point is:

```ts
executeCommand(rawInput, context, registry?) → Promise<CommandResult>
```

Located in `src/engine/executeCommand.ts`. No other code path initiates command execution.

---

## 2. Parsing

`parseCommand(input, registry)` in `src/engine/parseCommand.ts`:

1. Normalizes input: trim, lowercase, collapse whitespace, normalize smart quotes
2. Longest-alias-wins match against `registry.aliasMap` keys
3. Returns `{ parsed: ParsedCommand, definitionFound: boolean }`

`ParsedCommand` shape:

```ts
{
  rawInput: string;         // original user input
  normalizedInput: string;  // after normalize step
  commandKey: string;       // matched alias (e.g. "what's missing")
  args: string[];           // tokens after the matched alias
}
```

If no alias matches, `definitionFound` is `false`. `executeCommand` returns a canonical `COMMAND NOT RECOGNIZED` error in that case — it does not call any definition.

---

## 3. Command Registry

**File:** `src/engine/commandRegistry.ts`  
**Exports:** `commandDefinitions`, `defaultCommandRegistry`, `createCommandRegistry`

### Structure

```ts
interface CommandRegistry {
  definitions: CommandDefinition[];
  aliasMap: Map<string, CommandDefinition>;
}
```

`aliasMap` is built at module load by `createCommandRegistry(commandDefinitions)`. Each alias is normalized to lowercase before insertion. Duplicate aliases throw at registration time.

### CommandDefinition

Every command definition must include:

| Field | Type | Purpose |
|---|---|---|
| `id` | `string` | Unique stable identifier |
| `group` | `CommandGroup` | Display group in help/catalog |
| `aliases` | `string[]` | All command strings that resolve to this definition |
| `description` | `string` | One-line description shown in help and autocomplete |
| `usage` | `string` | Full usage pattern shown in help |
| `examples` | `string[]` | At least one concrete invocation example |
| `execute` | `async fn` | Command handler — receives `CommandContext` + `ParsedCommand` |

### Rules

- All commands must be registered in `commandDefinitions`. No command executes outside this array.
- The `execute` function must only call `context.actions.*` for mutations. It must never modify `ObjectiveState` directly.
- Adding a new command alias without updating `commandDefinitions` will cause the smoke test to fail (orphan-aliasMap assertion).

---

## 4. Intent Resolver

**File:** `src/engine/intentResolver.ts`  
**Consumed by:** `commandRegistry.ts` via `resolveCurrentIntent(context)` wrapper  
**Public API:**

```ts
resolveIntents(objectiveState, producerSummary) → IntentResolution
getMergedBlockers(objectiveState, producerSummary) → string[]
```

### Priority Stack

`resolveIntents` evaluates conditions in this fixed order and returns at the first match:

1. **`idle-fallback`** — `status === "idle"` or no `projectId`. Command: `-o proj`
2. **`missing-vault`** — merged blockers contain vault-related strings. Command: `-o arc`
3. **`complete-task`** — incomplete tasks exist in current phase. Command: `-c tas {taskId}`
4. **`advance-phase`** — `canProceed === true` and `currentPhase < 3`. Command: `do it`
5. **`artifact-readiness`** — no blockers, no incomplete tasks, cannot advance. Command: `what can i export`

### Merged Blockers

`getMergedBlockers` unions `objectiveState.blockers` with `producerSummary` blockers for the same `projectId`. Deduplication is applied via `Set`.

### Usage Rule

`next`, `do it`, and `suggest` all call `resolveCurrentIntent(context)` — the single private wrapper inside `commandRegistry.ts`. They do not contain duplicated intent logic. No component may call `resolveIntents` directly.

---

## 5. CommandContext

`CommandContext` is passed to every `definition.execute` call:

```ts
interface CommandContext {
  rawInput: string;
  normalizedInput: string;
  objectiveState: ObjectiveState;  // snapshot at call time
  producerSummary: ProducerSummary | null;
  actions: CommandActions;
}
```

### Reading Fresh State

Commands that refresh state before reading it use `getCurrentObjectiveState(context)`:

```ts
// Inside commandRegistry.ts (private)
function getCurrentObjectiveState(context) {
  return context.actions.getObjectiveState?.() ?? context.objectiveState;
}
```

This prefers the live ref (`getObjectiveState`) over the snapshot captured at call time.

### CommandActions

All mutations and reads go through these actions. Commands must not access React state, refs, or any other mechanism directly.

| Action | Type | Used for |
|---|---|---|
| `refreshObjectiveState` | `() => Promise<void>` | Triggers full objective recalculation |
| `refreshProducerSummary` | `() => Promise<void>` | Triggers full producer recalculation |
| `getObjectiveState` | `() => ObjectiveState` | Read live state (post-refresh) |
| `getProducerSummary` | `() => ProducerSummary \| null` | Read live producer state |
| `createArtifact` | `(target) => Promise<...>` | Prepare artifact in cache |
| `exportArtifact` | `(target) => Promise<...>` | Generate and download artifact |
| `getProjects` | `() => Project[]` | Read project list |
| `selectProject` | `(id) => Promise<void>` | Switch active project |
| `createProject` | `(data) => Promise<Project>` | Create and pin new project |
| `toggleTask` | `(projectId, request) => Promise<...>` | Mark task complete/incomplete |
| `createTask` | `(projectId, request) => Promise<...>` | Add task to phase |
| `deleteTask` | `(projectId, request) => Promise<...>` | Remove task from phase |
| `advancePhase` | `(projectId) => Promise<...>` | Move project to next phase |
| `focusView` | `(target) => void` | Navigate shell focus |

### Post-Mutation Rule

Every command that calls a mutating action must call both:

```ts
await context.actions.refreshObjectiveState?.();
await context.actions.refreshProducerSummary?.();
```

in that order, before returning its result. This is enforced by code review (see `docs/PR-CHECKLIST.md`).

---

## 6. Canonical Output Formats

All output is produced by private formatters inside `commandRegistry.ts`. No command constructs raw output strings.

### Success

```
SYSTEM: <TITLE>

<body lines>
```

Produced by `asSystemLines(title, lines)` or `asSystemBlock(title, body)`.

### Error

```
SYSTEM ERROR: <CODE>

<detail lines>
```

Produced by `asSystemError(code, lines)`. Used for all `ok: false` responses except the blocked case below.

### Blocked (ok: false, blockers present)

```
SYSTEM: BLOCKED

<blocker list>
To unblock: <nextAction>
```

Produced by `asSystemLines("BLOCKED", lines)`. This is the canonical form for the `why-blocked` command when blockers exist.

### Unknown Command

```
SYSTEM ERROR: COMMAND NOT RECOGNIZED
INPUT: <sanitized input>
TYPE: help
```

Produced directly in `executeCommand.ts` before any registry lookup.

---

## 7. Autocomplete

**File:** `src/engine/autocomplete.ts`  
**Public API:** `getAutocompleteSuggestions(rawInput, definitions, objectiveState, maxResults?)`

- Iterates all `definitions × aliases` and scores matches
- Deduplicates by `definition.id`; uses shortest/canonical alias per definition
- Descriptions come from `definition.description` — no separate copy
- `fillValue` is derived from `definition.usage`: trailing `"` for quoted args, trailing space for space-separated args
- Relevance boost applied to specific aliases based on `objectiveState.status`

---

## 8. Help and Catalog

Both are generated at runtime from `commandDefinitions`. There is no static help string.

| Command | Output |
|---|---|
| `help` / `-h` / `?` | Grouped verbose view via `renderGroupedHelp(commandDefinitions)` |
| `-cmd` | Compact one-liner view via `renderCompactCatalog(commandDefinitions)` |

Group ordering is controlled by `commandGroupOrder` in `commandRegistry.ts`:

```
Objective → Open / Navigation → Tasks → Projects → Artifacts → Query / Suggestions → System
```
