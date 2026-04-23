# DOSSIER OS — SYSTEM SPEC (v1.1)

**Status: v1 Architecture Frozen** (April 22, 2026)

All systems described in this document are locked for v1. See `docs/RELEASE_NOTES_V1.md` for completed features and known limitations. See `docs/V2_IDEAS.md` for future directions.

---

## 0. Purpose

DOSSIER OS is an **intent-driven execution system** where:

* Terminal = control layer
* UI = visibility layer
* State = single source of truth

The system must remain:

* deterministic
* synchronized
* non-duplicative

---

## 1. Core Philosophy

1. Objective-driven execution
2. Terminal-first control
3. UI reflects state (never owns it)
4. Single source of truth (no parallel state)
5. Deterministic command outcomes

---

## 2. Command Engine

### 2.1 Pipeline

All commands follow:

```
input → parse → resolve → execute → refresh → output
```

### 2.2 Rules

* All commands must be registered in `commandRegistry`
* No command executes outside registry
* No direct state mutation inside commands
* Commands call `CommandContext.actions` only

### 2.3 Output Format

Success:

```
SYSTEM: <message>
```

Error:

```
SYSTEM ERROR: <reason>
```

Blocked:

```
SYSTEM: BLOCKED
<reason>
```

---

## 3. Command Execution Contract

All commands must:

* resolve through registry
* use CommandContext actions
* never mutate ObjectiveState directly
* return canonical SYSTEM output

After mutation:

* must call:

  * `refreshObjectiveState`
  * `refreshProducerSummary`

Commands may NOT:

* bypass registry
* access UI state directly
* introduce side-effect-only execution

---

## 4. State Model

### 4.1 Core State Objects

* ObjectiveState
* ProducerState
* ProjectContext

### 4.2 Rules

* No duplicate state systems
* No shadow copies
* All mutations flow through context actions

---

## 5. Synchronization

After ANY mutation:

1. update source (ProjectContext / API)
2. refresh ObjectiveState
3. refresh ProducerState
4. UI re-renders

Failure to follow this = invalid state

---

## 6. Command Groups

### Objective

* next
* do it
* status
* show objective
* what's missing
* why blocked
* suggest

### Tasks

* -a tas
* -t
* -c tas
* -d tas

### Navigation

* -o proj
* -o term
* -o t
* -o own / rel / id / dis / arc

### Artifacts

* -c spl / dis / reg
* -e spl / dis / reg / bun

---

## 7. Artifact System

### 7.1 Semantics

* `-c` = prepare
* `-e` = export

### 7.2 Rules

* export must check blockers first
* create does not require readiness
* bundle has no create-only flow

### 7.3 File Naming

```
{projectId}-{artifact}.ext
```

---

## 8. Terminal Behavior

### Input

* retains input on failure
* clears on success

### History

* arrow up/down navigation
* persisted across reload

### Persistence

* transcript stored in localStorage
* command history stored in localStorage

---

## 9. Error System

All errors must:

* use SYSTEM ERROR format
* include clear reason
* never fail silently

Categories:

* INVALID_COMMAND
* SYSTEM_UNAVAILABLE
* BLOCKED
* NOT_FOUND

---

## 10. Constraints

The system MUST NOT:

* create duplicate state layers
* bypass commandRegistry
* mutate state from UI
* introduce non-deterministic behavior

---

## 11. Enforcement Requirements

All code must:

* align with this spec
* pass lint rules enforcing architecture
* pass command engine smoke tests
* maintain deterministic outputs

---

## 12. Goal

Ensure the system is:

* understandable
* reproducible
* extensible
* stable under iteration
