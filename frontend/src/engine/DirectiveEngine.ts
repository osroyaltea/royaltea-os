/**
 * DOSSIER OS — Directive Engine
 * Extracted from DossierPage.tsx
 * 
 * Pure logic module — no React, no UI.
 * Computes system health, severity, blocked reasons, export readiness.
 * This is the "brain" that tells the user what to do next.
 */

import type {
  DerivedRecordState,
  SystemDirective,
  SystemDirectiveDesktopState,
  SystemDirectiveTaskState,
  DirectiveArtifactState,
  DirectiveActionTarget,
  WorkspaceView,
} from "./types";

function formatDirectiveList(items: string[]) {
  if (items.length === 0) {
    return "NONE";
  }

  return items.map((item) => item.toUpperCase()).join(", ");
}

export function getNextAvailableArtifact(
  artifactStates: DirectiveArtifactState[],
): DirectiveArtifactState | null {
  return artifactStates.find((artifact) => artifact.ready) ?? null;
}

export function getTerminalDirectiveHint(systemDirective: SystemDirective) {
  const action = systemDirective.primaryAction;

  if (action.actionType === "open-window") {
    const commandMap: Partial<Record<WorkspaceView, string>> = {
      ownership: "-o own",
      release: "-o rel",
      identifiers: "-o id",
      distribution: "-o dis",
      "split-sheet": "-o spl",
      "registration-file": "-o reg",
      tasks: "-o t",
      vault: "-o arc",
    };

    const suggestedCommand = commandMap[action.target as WorkspaceView];
    return suggestedCommand ? `SYSTEM HINT: TRY "${suggestedCommand}"` : null;
  }

  if (action.actionType === "open-utility") {
    if (action.target === "tasks") {
      return 'SYSTEM HINT: TRY "-o t"';
    }

    return null;
  }

  if (action.actionType === "export-artifact") {
    const commandMap: Partial<Record<DirectiveActionTarget, string>> = {
      "split-sheet": "-e spl",
      "distribution-record": "-e dis",
      "registration-file": "-e reg",
    };

    const suggestedCommand = commandMap[action.target];
    return suggestedCommand ? `SYSTEM HINT: TRY "${suggestedCommand}"` : null;
  }

  return null;
}

export function getSystemDirective(
  derivedRecordState: DerivedRecordState,
  desktopState: SystemDirectiveDesktopState,
  taskState: SystemDirectiveTaskState,
): SystemDirective {
  const overdueCount = taskState.overdueTasks.length;
  const urgentCount = taskState.urgentTasks.length;
  const readyArtifact = getNextAvailableArtifact(desktopState.artifactStates);
  const anomalyCount =
    derivedRecordState.blockedReasons.length +
    taskState.overdueTasks.length +
    taskState.urgentTasks.length +
    derivedRecordState.warningItems.length;

  const exportReadiness = desktopState.artifactStates.map((artifact) => ({
    label: artifact.label,
    status: artifact.ready
      ? ("READY" as const)
      : artifact.blockedReason
        ? ("BLOCKED" as const)
        : ("PENDING" as const),
    reason: artifact.ready
      ? "Ready for export."
      : (artifact.blockedReason ?? "Prepare artifact to enable export."),
  }));

  if (
    !derivedRecordState.ownershipFieldsPresent &&
    !derivedRecordState.ownershipReady
  ) {
    return {
      directiveTitle: "SYSTEM: OWNERSHIP LAYER INCOMPLETE",
      directiveBody: `Revenue assignment cannot be verified. Missing ownership inputs: ${formatDirectiveList(
        derivedRecordState.sectionMissingFields.ownership,
      )}.`,
      severity: "blocked",
      anomalyCount,
      nextRequiredFile: "OWNERSHIP",
      nextAvailableArtifact: readyArtifact?.label ?? null,
      primaryAction: {
        label: "OPEN OWNERSHIP",
        actionType: "open-window",
        target: "ownership",
      },
      secondaryActions: [
        {
          label: "OPEN TASKS",
          actionType: "open-utility",
          target: "tasks",
        },
      ],
      blockedReason: "Ownership data is incomplete.",
      dueTasksSummary:
        overdueCount > 0
          ? `${overdueCount} overdue tasks.`
          : urgentCount > 0
            ? `${urgentCount} urgent tasks.`
            : "No urgent due tasks.",
      exportReadiness,
    };
  }

  if (
    derivedRecordState.ownershipFieldsPresent &&
    !derivedRecordState.ownershipSplitValid
  ) {
    return {
      directiveTitle: "SYSTEM: OWNERSHIP STRUCTURE CANNOT BE VERIFIED",
      directiveBody:
        "Ownership split does not resolve to 100%. Correct the split before any release-chain artifact can be trusted.",
      severity: "blocked",
      anomalyCount,
      nextRequiredFile: "OWNERSHIP",
      nextAvailableArtifact: readyArtifact?.label ?? null,
      primaryAction: {
        label: "OPEN OWNERSHIP",
        actionType: "open-window",
        target: "ownership",
      },
      secondaryActions: [
        {
          label: "WHAT'S MISSING",
          actionType: "focus-terminal",
          target: "terminal",
        },
      ],
      blockedReason: "Ownership split must total 100%.",
      dueTasksSummary:
        overdueCount > 0
          ? `${overdueCount} overdue tasks.`
          : urgentCount > 0
            ? `${urgentCount} urgent tasks.`
            : "No urgent due tasks.",
      exportReadiness,
    };
  }

  if (!derivedRecordState.identifiersReady) {
    return {
      directiveTitle: "SYSTEM: IDENTIFIER LAYER INCOMPLETE",
      directiveBody: `Missing required identifiers: ${formatDirectiveList(
        derivedRecordState.sectionMissingFields.identifiers,
      )}. Distribution routing remains blocked until identifiers are assigned.`,
      severity: "blocked",
      anomalyCount,
      nextRequiredFile: "IDENTIFIERS",
      nextAvailableArtifact: readyArtifact?.label ?? null,
      primaryAction: {
        label: "OPEN IDENTIFIERS",
        actionType: "open-window",
        target: "identifiers",
      },
      secondaryActions: [
        {
          label: "OPEN TASKS",
          actionType: "open-utility",
          target: "tasks",
        },
      ],
      blockedReason: `Missing identifiers: ${formatDirectiveList(
        derivedRecordState.sectionMissingFields.identifiers,
      )}.`,
      dueTasksSummary:
        overdueCount > 0
          ? `${overdueCount} overdue tasks.`
          : urgentCount > 0
            ? `${urgentCount} urgent tasks.`
            : "No urgent due tasks.",
      exportReadiness,
    };
  }

  if (!derivedRecordState.releaseDataReady) {
    return {
      directiveTitle: "SYSTEM: RELEASE DATA INCOMPLETE",
      directiveBody: `Missing release data: ${formatDirectiveList(
        derivedRecordState.sectionMissingFields.release,
      )}. Commercial metadata must be complete before downstream preparation continues.`,
      severity: "blocked",
      anomalyCount,
      nextRequiredFile: "RELEASE DATA",
      nextAvailableArtifact: readyArtifact?.label ?? null,
      primaryAction: {
        label: "OPEN RELEASE DATA",
        actionType: "open-window",
        target: "release",
      },
      secondaryActions: [
        {
          label: "OPEN TASKS",
          actionType: "open-utility",
          target: "tasks",
        },
      ],
      blockedReason: `Missing release data: ${formatDirectiveList(
        derivedRecordState.sectionMissingFields.release,
      )}.`,
      dueTasksSummary:
        overdueCount > 0
          ? `${overdueCount} overdue tasks.`
          : urgentCount > 0
            ? `${urgentCount} urgent tasks.`
            : "No urgent due tasks.",
      exportReadiness,
    };
  }

  if (
    !derivedRecordState.ownershipReady ||
    !derivedRecordState.registrationReady
  ) {
    return {
      directiveTitle: "SYSTEM: RELEASE CHAIN BLOCKED",
      directiveBody:
        "Core record and ownership must be complete before registration output can be trusted.",
      severity: "blocked",
      anomalyCount,
      nextRequiredFile: !derivedRecordState.ownershipReady
        ? "OWNERSHIP"
        : "REGISTRATION FILE",
      nextAvailableArtifact: readyArtifact?.label ?? null,
      primaryAction: {
        label: !derivedRecordState.ownershipReady
          ? "OPEN OWNERSHIP"
          : "OPEN REGISTRATION FILE",
        actionType: "open-window",
        target: !derivedRecordState.ownershipReady
          ? "ownership"
          : "registration-file",
      },
      secondaryActions: [
        {
          label: "OPEN PROJECT CORE",
          actionType: "open-window",
          target: "core",
        },
      ],
      blockedReason: derivedRecordState.blockedReasonMap.registration,
      dueTasksSummary:
        overdueCount > 0
          ? `${overdueCount} overdue tasks.`
          : urgentCount > 0
            ? `${urgentCount} urgent tasks.`
            : "No urgent due tasks.",
      exportReadiness,
    };
  }

  if (taskState.overdueTasks.length > 0) {
    const overdueTask = taskState.overdueTasks[0];
    return {
      directiveTitle: "SYSTEM: OVERDUE TASKS REQUIRE ATTENTION",
      directiveBody: `Overdue item: ${overdueTask.title.toUpperCase()}. Resolve due-task drift before continuing optional workflow work.`,
      severity: "warning",
      anomalyCount,
      nextRequiredFile: "TASKS",
      nextAvailableArtifact: readyArtifact?.label ?? null,
      primaryAction: {
        label: "OPEN TASKS",
        actionType: "open-utility",
        target: "tasks",
      },
      secondaryActions: readyArtifact
        ? [
            {
              label: `OPEN ${readyArtifact.label}`,
              actionType: "open-window",
              target: readyArtifact.view,
            },
          ]
        : [],
      blockedReason: null,
      dueTasksSummary: `${taskState.overdueTasks.length} overdue tasks.`,
      exportReadiness,
    };
  }

  if (taskState.urgentTasks.length > 0) {
    const urgentTask = taskState.urgentTasks[0];
    return {
      directiveTitle: "SYSTEM: URGENT TASK WINDOW ACTIVE",
      directiveBody: `${urgentTask.title.toUpperCase()} is due soon. Keep the release path clear by resolving urgent task pressure now.`,
      severity: "warning",
      anomalyCount,
      nextRequiredFile: "TASKS",
      nextAvailableArtifact: readyArtifact?.label ?? null,
      primaryAction: {
        label: "OPEN TASKS",
        actionType: "open-utility",
        target: "tasks",
      },
      secondaryActions: readyArtifact
        ? [
            {
              label: `OPEN ${readyArtifact.label}`,
              actionType: "open-window",
              target: readyArtifact.view,
            },
          ]
        : [],
      blockedReason: null,
      dueTasksSummary: `${taskState.urgentTasks.length} urgent tasks.`,
      exportReadiness,
    };
  }

  if (readyArtifact) {
    return {
      directiveTitle: `SYSTEM: ${readyArtifact.label} READY FOR EXPORT`,
      directiveBody: `${readyArtifact.label} has cleared preparation requirements and can be exported from the current workstation state.`,
      severity: "ready",
      anomalyCount,
      nextRequiredFile: readyArtifact.label,
      nextAvailableArtifact: readyArtifact.label,
      primaryAction: {
        label: `EXPORT ${readyArtifact.label}`,
        actionType: "export-artifact",
        target: readyArtifact.view,
      },
      secondaryActions: [
        {
          label: `OPEN ${readyArtifact.label}`,
          actionType: "open-window",
          target: readyArtifact.view,
        },
      ],
      blockedReason: null,
      dueTasksSummary: "No urgent due tasks.",
      exportReadiness,
    };
  }

  return {
    directiveTitle: "SYSTEM: WORKFLOW STABLE",
    directiveBody:
      desktopState.focusedWindowView === "terminal"
        ? "Release path is stable. Continue local review or archive output."
        : "Required release inputs are stable. Continue preparation, review, or terminal inspection as needed.",
    severity: "stable",
    anomalyCount,
    nextRequiredFile: derivedRecordState.nextRequiredFile,
    nextAvailableArtifact: null,
    primaryAction: {
      label: "FOCUS TERMINAL",
      actionType: "focus-terminal",
      target: "terminal",
    },
    secondaryActions: [
      {
        label: "OPEN OUTPUT PANEL",
        actionType: "open-window",
        target: "output-panel",
      },
    ],
    blockedReason: null,
    dueTasksSummary: "No urgent due tasks.",
    exportReadiness,
  };
}
