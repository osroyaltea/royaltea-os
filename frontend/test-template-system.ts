/**
 * Phase 12 — Template System tests
 * Run: npx tsx test-template-system.ts
 */

import { getPhasesByTemplate, getAvailableTemplates } from "../backend/lib/phases";
import { getRequiredSubtypes } from "../backend/lib/phaseRequirements";

function pass(msg: string) {
  console.log(`  ✅ ${msg}`);
}

function fail(msg: string, actual?: unknown) {
  console.error(`  ❌ ${msg}`, actual !== undefined ? `— got: ${JSON.stringify(actual)}` : "");
  process.exitCode = 1;
}

// ── Test 1: Visual Album template is available ──────────────────────────

console.log("\nTest 1: 'visual-album' appears in getAvailableTemplates()");
{
  const templates = getAvailableTemplates();
  const va = templates.find((t) => t.value === "visual-album");

  if (va) pass(`found: { value: "${va.value}", label: "${va.label}" }`);
  else fail("visual-album not found in available templates", templates.map((t) => t.value));
}

// ── Test 2: Phases are preloaded with correct names ─────────────────────

console.log("\nTest 2: visual-album phases are Production / Branding / Release");
{
  const phases = getPhasesByTemplate("visual-album");

  if (phases.length === 3) pass("3 phases returned");
  else fail("expected 3 phases", phases.length);

  const names = phases.map((p) => p.phaseName);
  if (names[0] === "Production") pass("Phase 1 = Production");
  else fail("Phase 1 name wrong", names[0]);
  if (names[1] === "Branding") pass("Phase 2 = Branding");
  else fail("Phase 2 name wrong", names[1]);
  if (names[2] === "Release") pass("Phase 3 = Release");
  else fail("Phase 3 name wrong", names[2]);
}

// ── Test 3: Tasks are preloaded per phase ───────────────────────────────

console.log("\nTest 3: tasks preloaded for each phase");
{
  const phases = getPhasesByTemplate("visual-album");

  const expectedTasks: Record<number, string[]> = {
    1: [
      "Record and finalize audio",
      "Write lyrics",
      "Define visual concept",
      "Save session/project file",
    ],
    2: [
      "Create cover art",
      "Write track description",
      "Prepare metadata",
      "Create thumbnails",
    ],
    3: [
      "Export final video",
      "Prepare platform copy",
      "Generate rollout clips",
      "Submit for release",
    ],
  };

  for (const phase of phases) {
    const labels = phase.tasks.map((t) => t.label);
    const expected = expectedTasks[phase.phaseNumber];
    for (const expectedLabel of expected) {
      if (labels.includes(expectedLabel)) pass(`Phase ${phase.phaseNumber}: "${expectedLabel}"`);
      else fail(`Phase ${phase.phaseNumber}: missing task "${expectedLabel}"`, labels);
    }
    const allIncomplete = phase.tasks.every((t) => !t.completed);
    if (allIncomplete) pass(`Phase ${phase.phaseNumber}: all tasks start incomplete`);
    else fail(`Phase ${phase.phaseNumber}: some tasks pre-completed`, phase.tasks);
  }
}

// ── Test 4: Phase requirements still work (linked by phase number) ───────

console.log("\nTest 4: phase requirements return correct subtypes for visual-album phases");
{
  const expectedRequirements: Record<number, string[]> = {
    1: ["final-audio", "lyrics-doc", "visual-concept", "project-source"],
    2: ["cover-art", "metadata-doc", "track-description", "thumbnail"],
    3: ["final-video", "release-master", "platform-copy", "rollout-clip"],
  };

  for (const [phaseNumStr, expected] of Object.entries(expectedRequirements)) {
    const phaseNum = Number(phaseNumStr) as 1 | 2 | 3;
    const actual = getRequiredSubtypes(phaseNum);
    for (const subtype of expected) {
      if (actual.includes(subtype)) pass(`Phase ${phaseNum} requires "${subtype}"`);
      else fail(`Phase ${phaseNum} missing required subtype "${subtype}"`, actual);
    }
  }
}

// ── Test 5: Template produces a deep clone (no mutation) ─────────────────

console.log("\nTest 5: getPhasesByTemplate returns independent deep clone");
{
  const a = getPhasesByTemplate("visual-album");
  const b = getPhasesByTemplate("visual-album");
  a[0].tasks[0].completed = true;

  if (!b[0].tasks[0].completed) pass("mutation of clone A does not affect clone B");
  else fail("mutation leaked between template instances");
}

// ── Test 6: Objective Engine still derives correctly from visual-album project ──

console.log("\nTest 6: ObjectiveEngine works correctly with visual-album project data");
{
  const { ObjectiveEngine } = await import("./src/engine/ObjectiveEngine");
  const phases = getPhasesByTemplate("visual-album");

  const project = {
    id: "proj-va-1",
    title: "My Visual Album",
    template: "visual-album" as const,
    status: "active" as const,
    currentPhase: 1 as const,
    phases: phases.map((p) => ({
      ...p,
      completedAt: null,
    })),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  // All vault present → task-based objective (not vault-blocked)
  const requiredSubtypes = getRequiredSubtypes(1);
  const vaultFull = requiredSubtypes.map((s) => ({ subtype: s }));
  const stateAllPresent = ObjectiveEngine.deriveFromProjectWithVault(
    project as any,
    requiredSubtypes,
    vaultFull
  );
  // Objective should be task-based (Phase 1: Production), not "ADD X"
  if (!stateAllPresent.objective.startsWith("ADD ")) pass(`all assets present → objective is task-based ("${stateAllPresent.objective}")`);
  else fail("objective should not be vault-ADD when all assets present", stateAllPresent.objective);
  // Blockers should be about tasks, not missing vault assets
  const hasVaultBlocker = stateAllPresent.blockers.some((b) => b.startsWith("Missing required vault asset:"));
  if (!hasVaultBlocker) pass("no vault-asset blockers when all assets present");
  else fail("unexpected vault-asset blocker", stateAllPresent.blockers);

  // Missing final-audio → blocked
  const vaultMissing = vaultFull.filter((v) => v.subtype !== "final-audio");
  const stateBlocked = ObjectiveEngine.deriveFromProjectWithVault(
    project as any,
    requiredSubtypes,
    vaultMissing
  );
  if (stateBlocked.status === "blocked") pass(`missing final-audio → status "blocked"`);
  else fail("expected blocked when final-audio missing", stateBlocked);
  if (stateBlocked.objective === "ADD FINAL AUDIO") pass(`objective = "ADD FINAL AUDIO"`);
  else fail("objective text wrong", stateBlocked.objective);
}

// ── Test 7: ProducerEngine still enriches correctly with visual-album ────

console.log("\nTest 7: ProducerEngine enriches visual-album project correctly");
{
  const { ProducerEngine } = await import("./src/engine/ProducerEngine");
  const { getRequiredSubtypes: getReqs } = await import("../backend/lib/phaseRequirements");

  const item = {
    projectId: "proj-va-2",
    title: "VA Release",
    template: "visual-album",
    currentPhase: 1,
    phaseName: "Production",
    completedTasks: 0,
    totalTasks: 4,
    blockers: [],
    nextAction: "Record and finalize audio",
    workflowStatus: "active" as const,
    updatedAt: new Date().toISOString(),
  };

  const summary = {
    active: [item],
    blocked: [],
    next: [item],
    counts: { active: 1, blocked: 0, complete: 0 },
    objectiveProjectId: "proj-va-2",
    generatedAt: new Date().toISOString(),
  };

  const vaultMap = {
    "proj-va-2": {
      requiredSubtypes: getReqs(1),
      availableSubtypes: [], // all missing
    },
  };

  const enriched = ProducerEngine.enrichWithVault(summary, vaultMap);

  if (enriched.blocked.length === 1) pass("VA project moves to blocked when vault empty");
  else fail("expected 1 blocked item", enriched.blocked);

  if (enriched.blocked[0]?.nextAction === "Add final-audio") pass(`nextAction = "Add final-audio"`);
  else fail("nextAction wrong", enriched.blocked[0]?.nextAction);
}

console.log("\n");
