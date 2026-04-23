import type { ObjectiveState } from "../types/objective";
import type { ProducerSummary } from "../types/producer";
import { dedupeNormalizedBlockers, getCanonicalVaultBlocker } from "./blockerUtils";

export type IntentKind =
  | "idle-fallback"
  | "missing-vault"
  | "complete-task"
  | "advance-phase"
  | "artifact-readiness";

export interface ResolvedIntent {
  kind: IntentKind;
  title: string;
  detail: string;
  command: string;
  executable: boolean;
  taskId?: string;
  blockers?: string[];
}

export interface IntentResolution {
  mergedBlockers: string[];
  intents: ResolvedIntent[];
  primary: ResolvedIntent;
}

export type ProducerActionKind = "blocked" | "task" | "advance" | "complete";
export type ProducerBlockerType = "TASK" | "VAULT";

export interface ProducerActionTarget {
  kind: ProducerActionKind;
  label: string;
  command: string | null;
  commandLabel: string | null;
  primaryBlocker: string | null;
  blockerGroups: Record<ProducerBlockerType, string[]>;
}

export interface ProjectPriorityItem {
  projectId: string;
  title: string;
  workflowStatus: "active" | "blocked" | "complete";
  currentPhase: number;
  blockerCount: number;
  incompleteTaskCount: number;
  score: number;
}

export interface ProjectPriorityResolution {
  rankedProjects: ProjectPriorityItem[];
  focusProjectId: string | null;
}

export type AutoStopReason = "BLOCKER_REQUIRES_INPUT" | "INVALID_AUTO_ACTION";

export interface AutoExecutionDecision {
  command: string | null;
  shouldStop: boolean;
  stopReason: AutoStopReason | null;
}

function isVaultBlocker(blocker: string): boolean {
  return Boolean(getCanonicalVaultBlocker(blocker)) || blocker.toLowerCase().includes("vault");
}

function toDisplayToken(raw: string): string {
  return raw
    .replace(/[_-]+/g, " ")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

function deriveVaultItemLabel(blocker: string): string {
  const canonical = getCanonicalVaultBlocker(blocker);
  if (canonical) {
    const token = canonical.split(":")[1] || "VAULT ITEM";
    return toDisplayToken(token);
  }
  return "VAULT ITEM";
}

function classifyBlockerType(blocker: string): ProducerBlockerType {
  return isVaultBlocker(blocker) ? "VAULT" : "TASK";
}

function buildBlockerGroups(blockers: string[]): Record<ProducerBlockerType, string[]> {
  const groups: Record<ProducerBlockerType, string[]> = {
    TASK: [],
    VAULT: [],
  };

  for (const blocker of blockers) {
    groups[classifyBlockerType(blocker)].push(blocker);
  }

  return groups;
}

function deriveTaskActionFromObjective(objectiveState: ObjectiveState, taskId?: string): ProducerActionTarget {
  const fallbackIndex = Math.max(1, objectiveState.completedTasks + 1);
  const task = taskId ? objectiveState.tasks.find((candidate) => candidate.id === taskId) : undefined;
  const taskName = task?.label || `TASK ${fallbackIndex}`;
  const command = taskId ? `-c tas ${taskId}` : `-c tas ${fallbackIndex}`;

  return {
    kind: "task",
    label: `COMPLETE ${toDisplayToken(taskName)}`,
    command,
    commandLabel: command,
    primaryBlocker: null,
    blockerGroups: {
      TASK: [],
      VAULT: [],
    },
  };
}

function computeProjectPriorityScore(item: ProducerSummary["active"][number]): number {
  const isBlocked = item.workflowStatus === "blocked" || item.blockers.length > 0;
  const blockerCount = item.blockers.length;
  const incompleteTaskCount = Math.max(0, item.totalTasks - item.completedTasks);
  const clampedPhase = Math.min(3, Math.max(1, item.currentPhase || 1));
  const earlyPhaseWeight = 4 - clampedPhase;

  return (
    (isBlocked ? 100000 : 0) +
    blockerCount * 1000 +
    incompleteTaskCount * 100 +
    earlyPhaseWeight * 10
  );
}

export function resolveProjectPriority(producerSummary: ProducerSummary | null): ProjectPriorityResolution {
  if (!producerSummary) {
    return {
      rankedProjects: [],
      focusProjectId: null,
    };
  }

  const allItems = [
    ...producerSummary.active,
    ...producerSummary.blocked,
    ...producerSummary.next,
  ];

  const bestByProject = new Map<string, ProjectPriorityItem>();

  for (const item of allItems) {
    const nextCandidate: ProjectPriorityItem = {
      projectId: item.projectId,
      title: item.title,
      workflowStatus: item.workflowStatus,
      currentPhase: item.currentPhase,
      blockerCount: item.blockers.length,
      incompleteTaskCount: Math.max(0, item.totalTasks - item.completedTasks),
      score: computeProjectPriorityScore(item),
    };

    const current = bestByProject.get(item.projectId);
    if (!current || nextCandidate.score > current.score) {
      bestByProject.set(item.projectId, nextCandidate);
    }
  }

  const rankedProjects = [...bestByProject.values()].sort((a, b) => {
    if (a.score !== b.score) {
      return b.score - a.score;
    }
    if (a.blockerCount !== b.blockerCount) {
      return b.blockerCount - a.blockerCount;
    }
    if (a.incompleteTaskCount !== b.incompleteTaskCount) {
      return b.incompleteTaskCount - a.incompleteTaskCount;
    }
    if (a.currentPhase !== b.currentPhase) {
      return a.currentPhase - b.currentPhase;
    }
    return a.title.localeCompare(b.title);
  });

  return {
    rankedProjects,
    focusProjectId: rankedProjects[0]?.projectId ?? null,
  };
}

export function isSafeAutoCommand(command: string | null, hasBlockers: boolean): boolean {
  if (!command) {
    return false;
  }

  if (command === "-o arc") {
    return true;
  }

  if (command.startsWith("-c tas ")) {
    return true;
  }

  if (command === "do it") {
    return !hasBlockers;
  }

  return false;
}

export function resolveAutoExecutionDecision(
  objectiveState: ObjectiveState,
  producerSummary: ProducerSummary | null
): AutoExecutionDecision {
  const mergedBlockers = getMergedBlockers(objectiveState, producerSummary);
  const hasBlockers = mergedBlockers.length > 0;

  if (hasBlockers) {
    return {
      command: "-o arc",
      shouldStop: true,
      stopReason: "BLOCKER_REQUIRES_INPUT",
    };
  }

  const actionTarget = resolveProducerActionTarget(objectiveState, producerSummary);
  if (!actionTarget.command) {
    return {
      command: null,
      shouldStop: false,
      stopReason: null,
    };
  }

  if (!isSafeAutoCommand(actionTarget.command, hasBlockers)) {
    return {
      command: null,
      shouldStop: true,
      stopReason: "INVALID_AUTO_ACTION",
    };
  }

  return {
    command: actionTarget.command,
    shouldStop: false,
    stopReason: null,
  };
}

export function resolveProducerActionTarget(
  objectiveState: ObjectiveState,
  producerSummary: ProducerSummary | null
): ProducerActionTarget {
  const resolution = resolveIntents(objectiveState, producerSummary);
  const blockers = resolution.mergedBlockers;
  const blockerGroups = buildBlockerGroups(blockers);
  const primaryBlocker = blockers[0] ?? null;

  if (blockers.length > 0) {
    const primaryVault = blockerGroups.VAULT[0] || null;
    return {
      kind: "blocked",
      label: `ADD ${deriveVaultItemLabel(primaryVault || primaryBlocker || "")}`,
      command: "-o arc",
      commandLabel: "-o arc",
      primaryBlocker,
      blockerGroups,
    };
  }

  if (objectiveState.tasks.some((task) => !task.completed)) {
    return deriveTaskActionFromObjective(objectiveState, resolution.primary.taskId);
  }

  if (
    objectiveState.status !== "complete" &&
    objectiveState.canProceed &&
    objectiveState.currentPhase !== null &&
    objectiveState.currentPhase < 3
  ) {
    return {
      kind: "advance",
      label: "ADVANCE PHASE",
      command: "do it",
      commandLabel: "do it",
      primaryBlocker: null,
      blockerGroups,
    };
  }

  return {
    kind: "complete",
    label: "COMPLETE",
    command: null,
    commandLabel: null,
    primaryBlocker: null,
    blockerGroups,
  };
}

function findObjectiveProjectProducerRecord(
  objectiveState: ObjectiveState,
  producerSummary: ProducerSummary | null
) {
  const projectId = objectiveState.projectId;
  if (!projectId || !producerSummary) {
    return null;
  }

  return (
    producerSummary.active.find((item) => item.projectId === projectId) ||
    producerSummary.blocked.find((item) => item.projectId === projectId) ||
    null
  );
}

export function getMergedBlockers(
  objectiveState: ObjectiveState,
  producerSummary: ProducerSummary | null
): string[] {
  const producerRecord = findObjectiveProjectProducerRecord(objectiveState, producerSummary);
  return dedupeNormalizedBlockers([
    ...(objectiveState.blockers || []),
    ...(producerRecord?.blockers || []),
  ]);
}

export function resolveIntents(
  objectiveState: ObjectiveState,
  producerSummary: ProducerSummary | null
): IntentResolution {
  const mergedBlockers = getMergedBlockers(objectiveState, producerSummary);
  const vaultBlockers = mergedBlockers.filter(isVaultBlocker);
  const incompleteTasks = objectiveState.tasks.filter((task) => !task.completed);
  const canAdvancePhase = Boolean(
    objectiveState.projectId &&
      objectiveState.canProceed &&
      objectiveState.status !== "complete" &&
      objectiveState.currentPhase !== null &&
      objectiveState.currentPhase < 3
  );
  const canReviewExports = Boolean(
    objectiveState.projectId &&
      vaultBlockers.length === 0 &&
      incompleteTasks.length === 0 &&
      !canAdvancePhase
  );

  const intents: ResolvedIntent[] = [];

  if (objectiveState.status === "idle" || !objectiveState.projectId) {
    const primary = {
      kind: "idle-fallback",
      title: "No active project",
      detail: objectiveState.nextAction || "Create a new project to begin.",
      command: "-o proj",
      executable: false,
    } satisfies ResolvedIntent;

    return { mergedBlockers, intents: [primary], primary };
  }

  if (vaultBlockers.length > 0) {
    intents.push({
      kind: "missing-vault",
      title: "Add required Vault item",
      detail: vaultBlockers[0],
      command: "-o arc",
      executable: false,
      blockers: vaultBlockers,
    });
    intents.push({
      kind: "missing-vault",
      title: "Review missing requirements",
      detail: "Inspect unmet Vault requirements for the active project.",
      command: "what's missing",
      executable: false,
      blockers: vaultBlockers,
    });
    intents.push({
      kind: "missing-vault",
      title: "Inspect blockers",
      detail: "Review Objective and Producer blocker analysis.",
      command: "why blocked",
      executable: false,
      blockers: vaultBlockers,
    });

    return { mergedBlockers, intents, primary: intents[0] };
  }

  if (incompleteTasks.length > 0) {
    const nextTask = incompleteTasks[0];
    intents.push({
      kind: "complete-task",
      title: `Complete task: ${nextTask.label}`,
      detail: `Current phase task ${nextTask.id} is the next executable objective step.`,
      command: `-c tas ${nextTask.id}`,
      executable: true,
      taskId: nextTask.id,
    });
    intents.push({
      kind: "complete-task",
      title: "Execute next safe task",
      detail: "Use the resolver-driven safe action command.",
      command: "do it",
      executable: true,
      taskId: nextTask.id,
    });
    intents.push({
      kind: "complete-task",
      title: "Review current task list",
      detail: "Inspect all current-phase tasks before making progress.",
      command: "-t",
      executable: false,
      taskId: nextTask.id,
    });

    return { mergedBlockers, intents, primary: intents[0] };
  }

  if (canAdvancePhase) {
    intents.push({
      kind: "advance-phase",
      title: "Advance to next phase",
      detail: objectiveState.nextAction || "All current requirements are complete.",
      command: "do it",
      executable: true,
    });
    intents.push({
      kind: "advance-phase",
      title: "Confirm next phase intent",
      detail: "Review the resolved next action before advancing.",
      command: "next",
      executable: false,
    });
    intents.push({
      kind: "advance-phase",
      title: "Review full system status",
      detail: "Verify Objective and Producer alignment before phase change.",
      command: "status",
      executable: false,
    });

    return { mergedBlockers, intents, primary: intents[0] };
  }

  if (canReviewExports) {
    intents.push({
      kind: "artifact-readiness",
      title: "Review export readiness",
      detail: "Core workflow requirements are complete. Review available exports.",
      command: "what can i export",
      executable: false,
    });
    intents.push({
      kind: "artifact-readiness",
      title: "Export bundle",
      detail: "Prepare the current bundle export if needed.",
      command: "-e bun",
      executable: false,
    });
    intents.push({
      kind: "artifact-readiness",
      title: "Review full system status",
      detail: "Confirm completion state before export actions.",
      command: "status",
      executable: false,
    });

    return { mergedBlockers, intents, primary: intents[0] };
  }

  const fallback = {
    kind: "idle-fallback",
    title: "Review project status",
    detail: objectiveState.nextAction || "No resolved intent available.",
    command: "status",
    executable: false,
  } satisfies ResolvedIntent;

  return {
    mergedBlockers,
    intents: [fallback],
    primary: fallback,
  };
}
