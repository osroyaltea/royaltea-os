/**
 * Phase 11 — ProducerEngine tests
 * Run: npx tsx test-producer-engine.ts
 */

import { ProducerEngine } from "./src/engine/ProducerEngine";
import type { ProducerSummary, ProducerProjectItem } from "./src/types/producer";

// ── Helpers ────────────────────────────────────────────────────────────────

function makeItem(
  projectId: string,
  title: string,
  overrides: Partial<ProducerProjectItem> = {}
): ProducerProjectItem {
  return {
    projectId,
    title,
    template: "single",
    currentPhase: 1,
    phaseName: "Production",
    completedTasks: 0,
    totalTasks: 4,
    blockers: [],
    nextAction: "Record final audio",
    workflowStatus: "active",
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function baseSummary(items: ProducerProjectItem[]): ProducerSummary {
  return {
    active: items,
    blocked: [],
    next: items.slice(0, 1),
    counts: { active: items.length, blocked: 0, complete: 0 },
    objectiveProjectId: items[0]?.projectId ?? null,
    generatedAt: new Date().toISOString(),
  };
}

function pass(msg: string) {
  console.log(`  ✅ ${msg}`);
}

function fail(msg: string, actual?: unknown) {
  console.error(`  ❌ ${msg}`, actual !== undefined ? `— got: ${JSON.stringify(actual)}` : "");
  process.exitCode = 1;
}

// ── Test 1: missing asset → project is active and blocked ────────────────

console.log("\nTest 1: missing final-audio in Phase 1 → producer stays active and becomes blocked");
{
  const item = makeItem("proj-1", "Test Track");
  const summary = baseSummary([item]);
  const vaultMap = {
    "proj-1": {
      requiredSubtypes: ["final-audio", "lyrics-doc", "visual-concept", "project-source"],
      availableSubtypes: ["lyrics-doc", "visual-concept"],
    },
  };

  const enriched = ProducerEngine.enrichWithVault(summary, vaultMap);

  if (enriched.active.length === 1) pass("active still has 1 item");
  else fail("expected active to keep the blocked project", enriched.active);

  if (enriched.blocked.length === 1) pass("blocked has 1 item");
  else fail("expected 1 blocked item", enriched.blocked);

  const blocked = enriched.blocked[0];
  const active = enriched.active[0];

  if (blocked.workflowStatus === "blocked") pass("workflowStatus is 'blocked'");
  else fail("expected workflowStatus 'blocked'", blocked.workflowStatus);

  if (active.workflowStatus === "blocked") pass("active view still shows blocked lifecycle item");
  else fail("expected active item to keep blocked status", active.workflowStatus);

  if (blocked.blockers.includes("Missing final-audio")) pass("blockers contain 'Missing final-audio'");
  else fail("expected 'Missing final-audio' in blockers", blocked.blockers);

  if (blocked.blockers.includes("Missing project-source")) pass("blockers contain 'Missing project-source'");
  else fail("expected 'Missing project-source' in blockers", blocked.blockers);

  if (blocked.nextAction === "Add final-audio") pass("nextAction is 'Add final-audio'");
  else fail("expected nextAction 'Add final-audio'", blocked.nextAction);

  if (enriched.next.length === 0) pass("next is empty (blocked item removed)");
  else fail("expected next to be empty", enriched.next);

  if (enriched.counts.active === 1 && enriched.counts.blocked === 1) pass("counts updated correctly");
  else fail("counts wrong", enriched.counts);
}

// ── Test 2: all assets present → stays active, no desync ─────────────────

console.log("\nTest 2: all required assets present → stays active");
{
  const item = makeItem("proj-2", "Fully Vaulted");
  const summary = baseSummary([item]);
  const vaultMap = {
    "proj-2": {
      requiredSubtypes: ["final-audio", "lyrics-doc", "visual-concept", "project-source"],
      availableSubtypes: ["final-audio", "lyrics-doc", "visual-concept", "project-source"],
    },
  };

  const enriched = ProducerEngine.enrichWithVault(summary, vaultMap);

  if (enriched.active.length === 1) pass("stays in active");
  else fail("expected 1 active item", enriched.active);

  if (enriched.blocked.length === 0) pass("blocked is empty");
  else fail("expected blocked empty", enriched.blocked);

  if (enriched.active[0].nextAction === "Record final audio") pass("nextAction unchanged");
  else fail("nextAction should not change", enriched.active[0].nextAction);
}

// ── Test 3: no vault map entry → item unchanged ───────────────────────────

console.log("\nTest 3: no vault entry for project → item passes through untouched");
{
  const item = makeItem("proj-3", "No Entry");
  const summary = baseSummary([item]);

  const enriched = ProducerEngine.enrichWithVault(summary, {});

  if (enriched.active.length === 1) pass("item still active");
  else fail("expected item still active", enriched.active);
  if (enriched.blocked.length === 0) pass("blocked still empty");
  else fail("expected blocked empty", enriched.blocked);
}

// ── Test 4: adding the asset → unblocks (simulate by re-enriching) ────────

console.log("\nTest 4: simulate adding missing asset → project unblocks");
{
  const item = makeItem("proj-4", "Pending Asset");
  const summary = baseSummary([item]);

  // Before: missing final-audio
  const vaultMapBefore = {
    "proj-4": {
      requiredSubtypes: ["final-audio"],
      availableSubtypes: [],
    },
  };
  const before = ProducerEngine.enrichWithVault(summary, vaultMapBefore);
  if (before.blocked.length === 1) pass("blocked before adding asset");
  else fail("expected blocked before asset", before.blocked);
  if (before.active.length === 1) pass("still active before adding asset");
  else fail("expected still active before asset", before.active);

  // After: final-audio now present — re-enrich the same raw summary
  const vaultMapAfter = {
    "proj-4": {
      requiredSubtypes: ["final-audio"],
      availableSubtypes: ["final-audio"],
    },
  };
  const after = ProducerEngine.enrichWithVault(summary, vaultMapAfter);
  if (after.active.length === 1) pass("active after adding asset");
  else fail("expected active after asset added", after.active);
  if (after.blocked.length === 0) pass("blocked is empty after adding asset");
  else fail("expected blocked empty after asset", after.blocked);
}

// ── Test 5: Objective ↔ Producer alignment check ─────────────────────────

console.log("\nTest 5: Objective and Producer agree on first missing subtype");
{
  // Use ObjectiveEngine to derive objective for same scenario
  const { ObjectiveEngine } = await import("./src/engine/ObjectiveEngine");

  const project = {
    id: "proj-5",
    title: "Alignment Test",
    template: "single",
    status: "active" as const,
    currentPhase: 1 as const,
    phases: [
      {
        phaseNumber: 1 as const,
        phaseName: "Production",
        tasks: [{ id: "t1", label: "Write song", completed: false }],
        completedAt: null,
      },
      {
        phaseNumber: 2 as const,
        phaseName: "Branding",
        tasks: [],
        completedAt: null,
      },
      {
        phaseNumber: 3 as const,
        phaseName: "Release",
        tasks: [],
        completedAt: null,
      },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const requiredSubtypes = ["final-audio", "lyrics-doc"];
  const vaultItems: { subtype?: string }[] = []; // empty vault

  const objective = ObjectiveEngine.deriveFromProjectWithVault(
    project as any,
    requiredSubtypes,
    vaultItems
  );

  const item = makeItem("proj-5", "Alignment Test");
  const summary = baseSummary([item]);
  const vaultMap = {
    "proj-5": {
      requiredSubtypes,
      availableSubtypes: [],
    },
  };
  const enriched = ProducerEngine.enrichWithVault(summary, vaultMap);

  const objFirstMissing = objective.objective.replace("ADD ", "").toLowerCase().replace(/ /g, "-");
  const prodNextAction = enriched.blocked[0]?.nextAction?.replace("Add ", "");

  if (objFirstMissing === prodNextAction) {
    pass(`Objective first-missing (${objFirstMissing}) matches Producer nextAction (${prodNextAction})`);
  } else {
    fail(`Objective and Producer out of sync`, { objective: objFirstMissing, producer: prodNextAction });
  }
}

// ── Test 6: duplicate entries in raw backend summary → deduped ───────────

console.log("\nTest 6: same project in active + blocked from backend → appears once in blocked");
{
  const item = makeItem("proj-6", "Dupe Project");
  // Simulate backend returning same project in both active and blocked
  const summary: ProducerSummary = {
    active: [item],
    blocked: [{ ...item, workflowStatus: "blocked", blockers: ["Some backend blocker"] }],
    next: [item],
    counts: { active: 1, blocked: 1, complete: 0 },
    objectiveProjectId: "proj-6",
    generatedAt: new Date().toISOString(),
  };
  const vaultMap = {
    "proj-6": {
      requiredSubtypes: ["final-audio"],
      availableSubtypes: [],
    },
  };

  const enriched = ProducerEngine.enrichWithVault(summary, vaultMap);

  if (enriched.blocked.filter((i) => i.projectId === "proj-6").length === 1)
    pass("blocked list has exactly 1 entry for proj-6");
  else fail("expected exactly 1 blocked entry for proj-6", enriched.blocked);

  if (enriched.active.filter((i) => i.projectId === "proj-6").length === 1)
    pass("active list has exactly 1 lifecycle entry for proj-6");
  else fail("expected exactly 1 active entry for proj-6", enriched.active);

  if (enriched.next.filter((i) => i.projectId === "proj-6").length === 0)
    pass("next list has no entry for proj-6");
  else fail("expected no next entry for proj-6", enriched.next);
}

// ── Test 7: blocked is subset of active, not replacement ─────────────────

console.log("\nTest 7: blocked count is subset of active count");
{
  const inProgress = makeItem("proj-7a", "Healthy Project");
  const blocked = makeItem("proj-7b", "Blocked Project");

  const summary: ProducerSummary = {
    active: [inProgress, blocked],
    blocked: [],
    next: [inProgress, blocked],
    counts: { active: 2, blocked: 0, complete: 1 },
    objectiveProjectId: "proj-7a",
    generatedAt: new Date().toISOString(),
  };

  const vaultMap = {
    "proj-7b": {
      requiredSubtypes: ["final-audio"],
      availableSubtypes: [],
    },
  };

  const enriched = ProducerEngine.enrichWithVault(summary, vaultMap);

  if (enriched.counts.active === 2) pass("active count includes blocked lifecycle project");
  else fail("expected active count 2", enriched.counts);

  if (enriched.counts.blocked === 1) pass("blocked count counts subset of active projects");
  else fail("expected blocked count 1", enriched.counts);

  if (enriched.counts.complete === 1) pass("complete count remains unchanged");
  else fail("expected complete count 1", enriched.counts);
}

console.log("\n");
