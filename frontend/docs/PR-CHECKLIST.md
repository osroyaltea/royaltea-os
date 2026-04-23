# DOSSIER OS — PR Checklist

Reference: `docs/SYSTEM_SPEC.md`

Use this checklist before merging any change to the command engine, context, or terminal surface.

---

## Command Engine Changes

- [ ] New command is registered in `commandRegistry.ts` — not added anywhere else
- [ ] Command definition includes all required fields: `id`, `group`, `aliases`, `description`, `usage`, `examples`
- [ ] Success output uses `SYSTEM: <TITLE>` format
- [ ] Failure output uses `SYSTEM ERROR: <CODE>` format
- [ ] Command does not mutate `ObjectiveState` directly — only calls `context.actions`
- [ ] After any mutation, both `refreshObjectiveState` and `refreshProducerSummary` are called via `context.actions`

## Autocomplete / Help

- [ ] If a command is added or removed, smoke test output for `help` and `-cmd` still covers all aliases
- [ ] Autocomplete description matches the registry `description` field (no separate copy)

## State / Context Changes

- [ ] No new parallel state system introduced alongside `ProjectContext`
- [ ] No component reads from or writes to `ObjectiveState` outside the context provider
- [ ] `ObjectiveEngine` is not imported in `src/components/**`

## Artifacts

- [ ] `-c` (prepare) does not require readiness check
- [ ] `-e` (export) checks blockers before proceeding
- [ ] Bundle (`-e bun`) has no standalone create flow

## Terminal / UI

- [ ] Terminal only calls `executeCommand()` — no direct registry or parser access
- [ ] `localStorage` keys follow the established pattern: `dossier-os.*`
- [ ] `clear` command resets transcript and closes suggestions

---

## Validation Gates

Run these before requesting review:

```
npm run lint       # ESLint architecture guardrails
tsc --noEmit       # Type correctness
npm run build      # Build passes
npm run smoke      # Command engine smoke suite
```

All four must pass with no errors.

---

## Rules Too Risky to Automate (manual review required)

The following are enforced by code review only, not by lint or tests:

| Constraint | Why it cannot be automated |
|---|---|
| `refreshObjectiveState` called after every mutation | Requires data-flow analysis across async call chains |
| Direct property assignment on `ObjectiveState` objects | The type is a plain interface; assignments are structurally valid TypeScript |
| Side-effect-only execution inside commands | Requires semantic knowledge of what "side-effect-only" means in context |
| No shadow state copies in new features | Pattern detection across arbitrary variable names is not reliable |
