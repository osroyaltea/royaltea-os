import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import Dashboard from "./components/Admin/Dashboard";
import { generatePDF, type DossierData } from "./pdf";
import "./DossierPage.css";

type RecordFormData = {
  trackTitle: string;
  artistName: string;
  releaseType: string;
  songwriters: string;
  producers: string;
  ownershipSplit: string;
  releaseDate: string;
  genre: string;
  explicit: boolean;
  isrc: string;
  upc: string;
  platforms: string;
  notes: string;
};

type SectionId =
  | "core"
  | "ownership"
  | "release"
  | "identifiers"
  | "distribution";

type ModuleDefinition = {
  id: SectionId;
  index: string;
  title: string;
  description: string;
};

type SectionState = "INCOMPLETE" | "IN PROGRESS" | "COMPLETE" | "BLOCKED";

type RecordState = "INCOMPLETE" | "READY FOR VERIFICATION" | "VERIFIED";

type WorkflowStageId =
  | "project-core"
  | "ownership"
  | "release-data"
  | "identifiers"
  | "distribution-record"
  | "registration-file"
  | "verification";

type TopLevelMode =
  | "dashboard"
  | "workspace"
  | "dossier"
  | "output"
  | "archive";

type ProjectType = "single" | "album";

type SystemMode = "box" | "dossier";

type LayoutMode = "navigation" | "focus";

type CommandState = {
  status: "idle" | "processing" | "error" | "ready";
  message: string | null;
  document: string | null;
};

type WorkspaceView =
  | SectionId
  | "creative-space"
  | "dashboard-overview"
  | "tasks"
  | "dossier-record"
  | "split-sheet"
  | "distribution-record"
  | "registration-file"
  | "output-panel"
  | "vault";

type DesktopWindowView = WorkspaceView | "terminal" | "monitor";

type FocusPreset =
  | "overview-mode"
  | "blocked-guidance-mode"
  | "active-work-mode"
  | "utility-mode";

type WindowOpenSource = "user" | "directive" | "auto" | "system";

type WindowLifecycleState = "open" | "minimized" | "closed";

type WindowFrame = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type WindowDragState = {
  windowId: string;
  startX: number;
  startY: number;
  originFrame: WindowFrame;
};

type WindowResizeDirection = "right" | "bottom" | "corner";

type WindowResizeState = {
  windowId: string;
  direction: WindowResizeDirection;
  startX: number;
  startY: number;
  originFrame: WindowFrame;
  minWidth: number;
  minHeight: number;
};

type DesktopWindowRecord = {
  id: string;
  view: DesktopWindowView;
  title: string;
  state: WindowLifecycleState;
  zIndex: number;
  isExpanded: boolean;
  frame: WindowFrame;
  restoreFrame: WindowFrame | null;
};

type TerminalEntry = {
  type: "input" | "system" | "error";
  text: string;
};

type SystemWarningItem = {
  id: string;
  text: string;
  fixLabel: string;
  fixView: WorkspaceView;
};

type TaskItem = {
  id: string;
  title: string;
  dueDate: string | null;
  completed: boolean;
  relatedArea: WorkspaceView | null;
};

type ProjectTrack = {
  id: string;
  title: string;
  artistName: string;
  releaseType: string;
  releaseDate: string;
  genre: string;
  explicit: boolean;
  songwriters: string;
  producers: string;
  ownershipSplit: string;
  isrc: string;
  upc: string;
};

type ProjectSessionRecord = {
  id: string;
  metadata: {
    name: string;
    projectType: ProjectType;
    createdAt: string;
    updatedAt: string;
    lastOpenedAt: string;
  };
  tracks: ProjectTrack[];
  activeTrackId: string | null;
  ownership: {
    songwriters: string;
    producers: string;
    ownershipSplit: string;
  };
  identifiers: {
    isrc: string;
    upc: string;
  };
  distribution: {
    platforms: string;
    notes: string;
  };
  artifacts: {
    dossier: DossierData | null;
    vault: DossierData[];
    splitSheetState: CommandState;
    distributionRecordState: CommandState;
    registrationFileState: CommandState;
  };
  tasks: TaskItem[];
  boxNotes: string;
  formData: RecordFormData;
  paid: boolean;
};

type WorkflowStage = {
  id: WorkflowStageId;
  label: string;
  dependsOn: WorkflowStageId[];
  relatedView: WorkspaceView;
  isReady: boolean;
  isComplete: boolean;
  blockedMessage: string | null;
  nextActionMessage: string;
};

type DerivedRecordState = {
  completionPercent: number;
  health: "stable" | "warning" | "critical";
  nextRequiredFile: string;
  nextDirective: string;
  nextRequiredView: WorkspaceView;
  warnings: string[];
  warningItems: SystemWarningItem[];
  blockedReasons: string[];
  blockedReasonMap: {
    splitSheet: string | null;
    distribution: string | null;
    registration: string | null;
  };
  missingFields: string[];
  sectionMissingFields: Record<SectionId, string[]>;
  splitSheetMissingFields: string[];
  distributionMissingFields: string[];
  ownershipFieldsPresent: boolean;
  ownershipSplitValid: boolean;
  ownershipReady: boolean;
  releaseDataReady: boolean;
  identifiersReady: boolean;
  splitSheetReady: boolean;
  distributionComplete: boolean;
  distributionReady: boolean;
  registrationReady: boolean;
  recordStatus: RecordState;
};

type DirectiveSeverity = "stable" | "warning" | "blocked" | "ready";

type DirectiveActionType =
  | "open-window"
  | "export-artifact"
  | "open-utility"
  | "focus-terminal";

type DirectiveActionTarget =
  | WorkspaceView
  | "terminal"
  | "monitor"
  | "split-sheet"
  | "distribution-record"
  | "registration-file";

type LauncherAppTarget =
  | "terminal"
  | "vault"
  | "tasks"
  | "overview"
  | "core"
  | "ownership"
  | "release"
  | "identifiers"
  | "distribution"
  | "split-sheet"
  | "distribution-record"
  | "registration-file"
  | "output-panel";

type DirectiveAction = {
  label: string;
  actionType: DirectiveActionType;
  target: DirectiveActionTarget;
};

type DirectiveArtifactState = {
  view: "split-sheet" | "distribution-record" | "registration-file";
  label: "SPLIT SHEET" | "DISTRIBUTION RECORD" | "REGISTRATION FILE";
  ready: boolean;
  blockedReason: string | null;
};

type DirectiveTaskState = {
  id: string;
  title: string;
  dueDate: string | null;
  completed: boolean;
  daysUntilDue: number | null;
};

type SystemDirectiveDesktopState = {
  activeWorkspaceView: WorkspaceView;
  focusedWindowView: DesktopWindowView | null;
  artifactStates: DirectiveArtifactState[];
};

type SystemDirectiveTaskState = {
  tasks: DirectiveTaskState[];
  dueTasks: DirectiveTaskState[];
  overdueTasks: DirectiveTaskState[];
  urgentTasks: DirectiveTaskState[];
};

type SystemDirective = {
  directiveTitle: string;
  directiveBody: string;
  severity: DirectiveSeverity;
  anomalyCount: number;
  nextRequiredFile: string;
  nextAvailableArtifact: string | null;
  primaryAction: DirectiveAction;
  secondaryActions: DirectiveAction[];
  blockedReason: string | null;
  dueTasksSummary: string;
  exportReadiness: Array<{
    label: DirectiveArtifactState["label"];
    status: "READY" | "BLOCKED" | "PENDING";
    reason: string;
  }>;
};

type DesktopResponsiveState = "idle" | "blocked" | "ready" | "active";

type TerminalCommandCatalogEntry = {
  command: string;
  description: string;
  usage: string;
  handlerRef: string;
  executeValue?: string;
};

function formatDirectiveList(items: string[]) {
  if (items.length === 0) {
    return "NONE";
  }

  return items.map((item) => item.toUpperCase()).join(", ");
}

function getNextAvailableArtifact(
  artifactStates: DirectiveArtifactState[],
): DirectiveArtifactState | null {
  return artifactStates.find((artifact) => artifact.ready) ?? null;
}

function getTerminalDirectiveHint(systemDirective: SystemDirective) {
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

function getMatchingTerminalCommandSuggestions(
  input: string,
  commandCatalog: TerminalCommandCatalogEntry[],
) {
  const normalizedInput = input.trim().toLowerCase();
  if (!normalizedInput) {
    return [] as TerminalCommandCatalogEntry[];
  }

  const seen = new Set<string>();
  const ranked = commandCatalog
    .filter((entry) => {
      const normalizedCommand = entry.command.toLowerCase();
      return normalizedCommand.startsWith(normalizedInput);
    })
    .sort((left, right) => {
      return left.command.localeCompare(right.command);
    })
    .filter((entry) => {
      const key = entry.command.toLowerCase();
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });

  return ranked.slice(0, 8);
}

function getSystemDirective(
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

type ArtifactRecord = {
  trackTitle: string;
  artistName: string;
  songwriters: string[];
  producers: string[];
  ownershipSplit: string;
  releaseDate: string;
  genre: string;
  explicit: boolean;
  isrc: string;
  upc: string;
  platforms: string[];
  notes: string;
};

type DistributionRecordArtifact = {
  title: string;
  artist: string;
  releaseDate: string;
  genre: string;
  explicit: boolean;
  ISRC: string;
  UPC: string;
  platforms: string[];
  notes: string;
};

type RegistrationFileArtifact = {
  proRegistration: {
    title: string;
    artist: string;
    songwriters: string[];
    producers: string[];
    ownershipSplit: string;
  };
  rightsTracking: {
    releaseDate: string;
    isrc: string;
    upc: string;
    genre: string;
    explicit: boolean;
    notes: string;
  };
};

type AmbientParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
};

const commandProcessingSteps = [
  "> INITIALIZING MODULE...",
  "> VALIDATING DATA...",
  "> COMPILING STRUCTURE...",
  "> COMPLETE",
] as const;

const terminalCommandCatalog: TerminalCommandCatalogEntry[] = [
  {
    command: "help",
    description: "show command catalog",
    usage: "help",
    handlerRef: "executeCommand.help",
  },
  {
    command: "clear",
    description: "clear terminal history",
    usage: "clear",
    handlerRef: "executeCommand.clear",
  },
  {
    command: "status",
    description: "show system status",
    usage: "status",
    handlerRef: "executeCommand.status",
  },
  {
    command: "next",
    description: "run primary directive",
    usage: "next",
    handlerRef: "executeCommand.next",
  },
  {
    command: "what's missing",
    description: "show missing requirements",
    usage: "what's missing",
    handlerRef: "executeCommand.missing",
  },
  {
    command: "why blocked",
    description: "show canonical block reason",
    usage: "why blocked",
    handlerRef: "executeCommand.blocked",
  },
  {
    command: "what can i export",
    description: "show export readiness",
    usage: "what can i export",
    handlerRef: "executeCommand.exportability",
  },
  {
    command: "what's due",
    description: "show due task summary",
    usage: "what's due",
    handlerRef: "executeCommand.due",
  },
  {
    command: "tasks",
    description: "show task queue",
    usage: "tasks",
    handlerRef: "executeCommand.tasks",
  },
  {
    command: "open ownership",
    description: "open ownership",
    usage: "open ownership",
    handlerRef: "executeOpenView.ownership",
  },
  {
    command: "open release data",
    description: "open release data",
    usage: "open release data",
    handlerRef: "executeOpenView.release",
  },
  {
    command: "open identifiers",
    description: "open identifiers",
    usage: "open identifiers",
    handlerRef: "executeOpenView.identifiers",
  },
  {
    command: "open distribution",
    description: "open distribution",
    usage: "open distribution",
    handlerRef: "executeOpenView.distribution",
  },
  {
    command: "open split sheet",
    description: "open split sheet",
    usage: "open split sheet",
    handlerRef: "executeOpenView.split-sheet",
  },
  {
    command: "open tasks",
    description: "open tasks",
    usage: "open tasks",
    handlerRef: "executeOpenView.tasks",
  },
  {
    command: "open archive",
    description: "open archive",
    usage: "open archive",
    handlerRef: "executeOpenView.vault",
  },
  {
    command: "open distribution record",
    description: "open distribution record",
    usage: "open distribution record",
    handlerRef: "executeOpenView.distribution-record",
  },
  {
    command: "open registration file",
    description: "open registration file",
    usage: "open registration file",
    handlerRef: "executeOpenView.registration-file",
  },
  {
    command: "export split sheet",
    description: "export split sheet",
    usage: "export split sheet",
    handlerRef: "handleTerminalArtifactExport.split-sheet",
  },
  {
    command: "export distribution record",
    description: "export distribution record",
    usage: "export distribution record",
    handlerRef: "handleTerminalArtifactExport.distribution-record",
  },
  {
    command: "export registration file",
    description: "export registration file",
    usage: "export registration file",
    handlerRef: "handleTerminalArtifactExport.registration-file",
  },
  {
    command: "create split sheet",
    description: "prepare split sheet",
    usage: "create split sheet",
    handlerRef: "handlePrepareSplitSheet",
  },
  {
    command: "export release",
    description: "export release set",
    usage: "export release",
    handlerRef: "handleExportReleaseArtifacts",
  },
  {
    command: "-o own",
    description: "open ownership",
    usage: "-o own",
    handlerRef: "executeDirectiveAction.open-window",
  },
  {
    command: "-o rel",
    description: "open release data",
    usage: "-o rel",
    handlerRef: "executeDirectiveAction.open-window",
  },
  {
    command: "-o id",
    description: "open identifiers",
    usage: "-o id",
    handlerRef: "executeDirectiveAction.open-window",
  },
  {
    command: "-o dis",
    description: "open distribution",
    usage: "-o dis",
    handlerRef: "executeDirectiveAction.open-window",
  },
  {
    command: "-o spl",
    description: "open split sheet",
    usage: "-o spl",
    handlerRef: "executeDirectiveAction.open-window",
  },
  {
    command: "-o t",
    description: "open tasks",
    usage: "-o t",
    handlerRef: "executeDirectiveAction.open-utility",
  },
  {
    command: "-o arc",
    description: "open archive",
    usage: "-o arc",
    handlerRef: "executeDirectiveAction.open-window",
  },
  {
    command: "-e spl",
    description: "export split sheet",
    usage: "-e spl",
    handlerRef: "executeDirectiveAction.export-artifact",
  },
  {
    command: "-e dis",
    description: "export distribution record",
    usage: "-e dis",
    handlerRef: "executeDirectiveAction.export-artifact",
  },
  {
    command: "-e reg",
    description: "export registration file",
    usage: "-e reg",
    handlerRef: "executeDirectiveAction.export-artifact",
  },
  {
    command: "-c spl",
    description: "prepare split sheet",
    usage: "-c spl",
    handlerRef: "handlePrepareSplitSheet",
  },
  {
    command: "-c dis",
    description: "prepare distribution record",
    usage: "-c dis",
    handlerRef: "handlePrepareDistributionRecord",
  },
  {
    command: '-a t "Task text"',
    description: "add task",
    usage: '-a t "Task text"',
    handlerRef: "createTask",
    executeValue: '-a t "Task text"',
  },
  {
    command: '-a tas "Task text"',
    description: "add task",
    usage: '-a tas "Task text"',
    handlerRef: "createTask",
    executeValue: '-a tas "Task text"',
  },
  {
    command: '-a rem "Reminder text" MMDDYYYY',
    description: "schedule reminder",
    usage: '-a rem "Reminder text" MMDDYYYY',
    handlerRef: "createTask",
    executeValue: '-a rem "Reminder text" 01012026',
  },
  {
    command: "-t",
    description: "show tasks",
    usage: "-t",
    handlerRef: "buildTasksText",
  },
];

const modules: ModuleDefinition[] = [
  {
    id: "core",
    index: "01",
    title: "PROJECT CORE",
    description: "Identity data for the release record.",
  },
  {
    id: "ownership",
    index: "02",
    title: "OWNERSHIP",
    description: "Rights holders and revenue distribution.",
  },
  {
    id: "release",
    index: "03",
    title: "RELEASE DATA",
    description: "Commercial release metadata and content flags.",
  },
  {
    id: "identifiers",
    index: "04",
    title: "IDENTIFIERS",
    description: "Industry reference codes tied to the release.",
  },
  {
    id: "distribution",
    index: "05",
    title: "DISTRIBUTION",
    description: "Delivery targets and release notes.",
  },
];

const modeStorageKey = "dossier-mode";
const warmModeStorageKey = "dossier-warm-mode";
const fullScreenStorageKey = "dossier-full-screen";
const projectSystemStorageKey = "dossier-project-system";
const activeProjectStorageKey = "dossier-active-project";
const systemModeStorageKey = "dossier-system-mode";
const layoutModeStorageKey = "dossier-layout-mode";
const explorerStateStorageKey = "dossier-explorer-state";
const activeTopModeStorageKey = "dossier-active-top-mode";
const activeWorkspaceViewStorageKey = "dossier-active-workspace-view";
const openSectionStorageKey = "dossier-open-section";
const lastWorkingViewStorageKey = "dossier-last-working-view";
const terminalHistoryStorageKey = "dossier-terminal-history";
const enableSessionRestore = false;

const restoreEligiblePrimaryViews: WorkspaceView[] = [
  "dashboard-overview",
  "core",
  "ownership",
  "release",
  "identifiers",
  "distribution",
  "dossier-record",
  "split-sheet",
  "distribution-record",
  "registration-file",
  "output-panel",
  "vault",
];

function getInitialDesktopView() {
  if (!enableSessionRestore) {
    return "dashboard-overview" as WorkspaceView;
  }

  const restoredView = normalizeWorkspaceView(
    readStoredString(
      activeWorkspaceViewStorageKey,
      [
        "core",
        "ownership",
        "release",
        "identifiers",
        "distribution",
        "creative-space",
        "dashboard-overview",
        "tasks",
        "dossier-record",
        "split-sheet",
        "distribution-record",
        "registration-file",
        "output-panel",
        "vault",
      ] as const,
      "dashboard-overview",
    ),
  );

  return restoreEligiblePrimaryViews.includes(restoredView)
    ? restoredView
    : "dashboard-overview";
}

const topLevelModes: Array<{ id: TopLevelMode; label: string }> = [
  { id: "dashboard", label: "DASHBOARD" },
  { id: "workspace", label: "WORKSPACE" },
  { id: "dossier", label: "DOSSIER" },
  { id: "output", label: "OUTPUT" },
  { id: "archive", label: "ARCHIVE" },
];

const creatorSignature = "LUCTHELEO // CREATOR";

const launcherWorkflowModules = [
  "PROJECT CORE",
  "OWNERSHIP",
  "RELEASE DATA",
  "IDENTIFIERS",
  "DISTRIBUTION",
  "SPLIT SHEET",
  "REGISTRATION FILE",
  "DOSSIER OUTPUT",
  "TASKS",
  "ARCHIVE",
] as const;

const windowRailItems: Array<{
  view: WorkspaceView;
  label: string;
  glyph: string;
}> = [
  { view: "dashboard-overview", label: "SYSTEM OVERVIEW", glyph: "◎" },
  { view: "core", label: "PROJECT CORE", glyph: "01" },
  { view: "ownership", label: "OWNERSHIP", glyph: "02" },
  { view: "release", label: "RELEASE DATA", glyph: "03" },
  { view: "identifiers", label: "IDENTIFIERS", glyph: "04" },
  { view: "distribution", label: "DISTRIBUTION", glyph: "05" },
  { view: "split-sheet", label: "SPLIT SHEET", glyph: "SS" },
  { view: "tasks", label: "TASKS", glyph: "TK" },
  { view: "dossier-record", label: "DOSSIER", glyph: "DS" },
  { view: "output-panel", label: "OUTPUT", glyph: "OP" },
  { view: "vault", label: "ARCHIVE", glyph: "AR" },
];

const environmentWindowMap: Record<TopLevelMode, WorkspaceView[]> = {
  dashboard: ["dashboard-overview"],
  workspace: [
    "core",
    "ownership",
    "release",
    "identifiers",
    "distribution",
    "tasks",
  ],
  dossier: ["dossier-record"],
  output: [
    "output-panel",
    "split-sheet",
    "distribution-record",
    "registration-file",
  ],
  archive: ["vault"],
};

const desktopIconItems: Array<{
  view: WorkspaceView;
  label: string;
  glyph: string;
}> = [
  { view: "dashboard-overview", label: "System Overview", glyph: "◎" },
  { view: "core", label: "Project Core", glyph: "01" },
  { view: "ownership", label: "Ownership", glyph: "02" },
  { view: "release", label: "Release Data", glyph: "03" },
  { view: "identifiers", label: "Identifiers", glyph: "04" },
  { view: "split-sheet", label: "Split Sheet", glyph: "SS" },
  { view: "tasks", label: "Tasks", glyph: "TK" },
  { view: "vault", label: "Archive", glyph: "AR" },
];

const desktopDockItems: Array<{
  view: DesktopWindowView;
  label: string;
  glyph: string;
}> = [
  { view: "terminal", label: "Terminal", glyph: ">_" },
  { view: "monitor", label: "Monitor", glyph: "MN" },
  { view: "vault", label: "Archive", glyph: "AR" },
  { view: "tasks", label: "Tasks", glyph: "TK" },
];

function getDesktopWindowId(view: DesktopWindowView) {
  return `window-${view}`;
}

function getDesktopWindowTitle(view: DesktopWindowView) {
  if (view === "terminal") {
    return "COMMAND LINE";
  }

  if (view === "monitor") {
    return "MONITOR";
  }

  const module = modules.find((entry) => entry.id === view);
  if (module) {
    return module.title;
  }

  switch (view) {
    case "dashboard-overview":
      return "SYSTEM OVERVIEW";
    case "tasks":
      return "TASKS // RELEASE OPERATIONS";
    case "dossier-record":
      return "DOSSIER";
    case "split-sheet":
      return "SPLIT SHEET";
    case "distribution-record":
      return "DISTRIBUTION RECORD";
    case "registration-file":
      return "REGISTRATION FILE";
    case "output-panel":
      return "OUTPUT PANEL";
    case "vault":
      return "ARCHIVE";
    default:
      return "WORKSPACE";
  }
}

function getDesktopIconMeta(view: WorkspaceView) {
  switch (view) {
    case "tasks":
      return "UTILITY";
    case "vault":
    case "split-sheet":
      return "FILE";
    default:
      return "WORKSPACE";
  }
}

function clampFrameToDesktop(
  frame: WindowFrame,
  desktopWidth: number,
  desktopHeight: number,
) {
  const maxX = Math.max(24, desktopWidth - frame.width - 24);
  const maxY = Math.max(24, desktopHeight - frame.height - 24);

  return {
    ...frame,
    x: Math.max(24, Math.min(maxX, frame.x)),
    y: Math.max(24, Math.min(maxY, frame.y)),
  };
}

function clampDraggedFrame(
  frame: WindowFrame,
  desktopWidth: number,
  desktopHeight: number,
) {
  const minVisibleTitleWidth = 140;
  const titleBarHeight = 42;
  const minX = -Math.max(0, frame.width - minVisibleTitleWidth);
  const maxX = Math.max(12, desktopWidth - minVisibleTitleWidth);
  const minY = 6;
  const maxY = Math.max(minY, desktopHeight - titleBarHeight);

  return {
    ...frame,
    x: Math.round(Math.max(minX, Math.min(maxX, frame.x))),
    y: Math.round(Math.max(minY, Math.min(maxY, frame.y))),
  };
}

function getDesktopViewport() {
  const fallback = { width: 1440, height: 900 };

  if (typeof window === "undefined") {
    return fallback;
  }

  // Approximate the available desktop surface under the shell header and above the dock.
  const headerReserve = 88;
  const dockReserve = 96;
  return {
    width: Math.max(980, window.innerWidth),
    height: Math.max(620, window.innerHeight - headerReserve - dockReserve),
  };
}

function getDefaultWindowFrame(view: DesktopWindowView): WindowFrame {
  const { width: desktopWidth, height: desktopHeight } = getDesktopViewport();

  const byView: Record<
    DesktopWindowView,
    { widthRatio: number; heightRatio: number; xRatio: number; yRatio: number }
  > = {
    "dashboard-overview": {
      widthRatio: 0.56,
      heightRatio: 0.68,
      xRatio: 0.16,
      yRatio: 0.06,
    },
    "creative-space": {
      widthRatio: 0.58,
      heightRatio: 0.72,
      xRatio: 0.2,
      yRatio: 0.08,
    },
    core: { widthRatio: 0.54, heightRatio: 0.7, xRatio: 0.24, yRatio: 0.16 },
    ownership: {
      widthRatio: 0.52,
      heightRatio: 0.68,
      xRatio: 0.28,
      yRatio: 0.19,
    },
    release: { widthRatio: 0.52, heightRatio: 0.68, xRatio: 0.3, yRatio: 0.14 },
    identifiers: {
      widthRatio: 0.5,
      heightRatio: 0.64,
      xRatio: 0.34,
      yRatio: 0.2,
    },
    distribution: {
      widthRatio: 0.51,
      heightRatio: 0.66,
      xRatio: 0.36,
      yRatio: 0.24,
    },
    "split-sheet": {
      widthRatio: 0.5,
      heightRatio: 0.64,
      xRatio: 0.42,
      yRatio: 0.14,
    },
    "distribution-record": {
      widthRatio: 0.48,
      heightRatio: 0.62,
      xRatio: 0.45,
      yRatio: 0.18,
    },
    "registration-file": {
      widthRatio: 0.48,
      heightRatio: 0.62,
      xRatio: 0.46,
      yRatio: 0.22,
    },
    "dossier-record": {
      widthRatio: 0.56,
      heightRatio: 0.68,
      xRatio: 0.39,
      yRatio: 0.1,
    },
    "output-panel": {
      widthRatio: 0.46,
      heightRatio: 0.6,
      xRatio: 0.5,
      yRatio: 0.16,
    },
    vault: { widthRatio: 0.56, heightRatio: 0.7, xRatio: 0.44, yRatio: 0.1 },
    terminal: {
      widthRatio: 0.38,
      heightRatio: 0.42,
      xRatio: 0.56,
      yRatio: 0.5,
    },
    monitor: {
      widthRatio: 0.24,
      heightRatio: 0.56,
      xRatio: 0.72,
      yRatio: 0.08,
    },
    tasks: { widthRatio: 0.4, heightRatio: 0.62, xRatio: 0.58, yRatio: 0.28 },
  };

  const fallback = {
    widthRatio: 0.52,
    heightRatio: 0.66,
    xRatio: 0.28,
    yRatio: 0.14,
  };
  const layout = byView[view] ?? fallback;

  const frame = {
    width: Math.round(
      Math.max(300, Math.min(980, desktopWidth * layout.widthRatio)),
    ),
    height: Math.round(
      Math.max(240, Math.min(760, desktopHeight * layout.heightRatio)),
    ),
    x: Math.round(desktopWidth * layout.xRatio),
    y: Math.round(desktopHeight * layout.yRatio),
  };

  return clampFrameToDesktop(frame, desktopWidth, desktopHeight);
}

function getWindowMinFrame(view: DesktopWindowView) {
  switch (view) {
    case "dashboard-overview":
      return { width: 720, height: 420 };
    case "ownership":
    case "release":
    case "identifiers":
      return { width: 760, height: 460 };
    case "tasks":
      return { width: 640, height: 420 };
    case "terminal":
      return { width: 560, height: 300 };
    case "monitor":
      return { width: 420, height: 260 };
    case "vault":
      return { width: 700, height: 420 };
    default:
      return { width: 680, height: 400 };
  }
}

function applySpawnCascade(
  frame: WindowFrame,
  view: DesktopWindowView,
  cascadeIndex: number,
) {
  if (cascadeIndex <= 0) {
    return frame;
  }

  const { width: desktopWidth, height: desktopHeight } = getDesktopViewport();
  const utilityOffsets = [
    { x: 0, y: 0 },
    { x: 20, y: -18 },
    { x: 42, y: 16 },
    { x: 14, y: 42 },
  ];
  const workspaceOffsets = [
    { x: 0, y: 0 },
    { x: 72, y: 18 },
    { x: -44, y: 52 },
    { x: 118, y: 58 },
    { x: 28, y: 102 },
    { x: 152, y: 20 },
  ];
  const archiveOffsets = [
    { x: 0, y: 0 },
    { x: 56, y: 22 },
    { x: 112, y: 54 },
    { x: 16, y: 88 },
  ];
  const offsets =
    view === "terminal" || view === "monitor" || view === "tasks"
      ? utilityOffsets
      : view === "vault" || view === "dossier-record" || view === "split-sheet"
        ? archiveOffsets
        : workspaceOffsets;
  const offset = offsets[cascadeIndex % offsets.length];

  const nextFrame = {
    ...frame,
    x: frame.x + offset.x,
    y: frame.y + offset.y,
  };

  return clampFrameToDesktop(nextFrame, desktopWidth, desktopHeight);
}

function createDesktopWindowRecord(
  view: DesktopWindowView,
  zIndex: number,
  cascadeIndex = 0,
): DesktopWindowRecord {
  const baseFrame = getDefaultWindowFrame(view);
  return {
    id: getDesktopWindowId(view),
    view,
    title: getDesktopWindowTitle(view),
    state: "open",
    zIndex,
    isExpanded: false,
    frame: applySpawnCascade(baseFrame, view, cascadeIndex),
    restoreFrame: null,
  };
}

function normalizeWorkspaceView(view: WorkspaceView) {
  return view === "creative-space" ? "dashboard-overview" : view;
}

function isWindowInEnvironment(view: WorkspaceView, mode: TopLevelMode) {
  return environmentWindowMap[mode].includes(normalizeWorkspaceView(view));
}

function createId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (value) =>
    (value % 36).toString(36),
  ).join("");
}

function formatDisplayId(id: string) {
  const normalized = id.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const padded = `${normalized}XXXXXXX`.slice(0, 8);
  return `DX-${padded.slice(0, 4)}-${padded.slice(4, 8)} :: OK`;
}

function buildDescription(data: RecordFormData) {
  return [
    "SECTION 01 - PROJECT CORE",
    `Track Title: ${data.trackTitle || "N/A"}`,
    `Artist Name: ${data.artistName || "N/A"}`,
    `Release Type: ${data.releaseType || "N/A"}`,
    "",
    "SECTION 02 - OWNERSHIP",
    `Songwriters: ${data.songwriters || "N/A"}`,
    `Producers: ${data.producers || "N/A"}`,
    `Ownership Split: ${data.ownershipSplit || "N/A"}`,
    "",
    "SECTION 03 - RELEASE DATA",
    `Release Date: ${data.releaseDate || "N/A"}`,
    `Genre: ${data.genre || "N/A"}`,
    `Explicit: ${data.explicit ? "Yes" : "No"}`,
    "",
    "SECTION 04 - IDENTIFIERS",
    `ISRC: ${data.isrc || "N/A"}`,
    `UPC: ${data.upc || "N/A"}`,
    "",
    "SECTION 05 - DISTRIBUTION",
    `Platforms: ${data.platforms || "N/A"}`,
    `Notes: ${data.notes || "N/A"}`,
  ].join("\n");
}

function readDescriptionValue(description: string, prefix: string) {
  return (
    description
      .split("\n")
      .find((line) => line.startsWith(prefix))
      ?.slice(prefix.length)
      .trim() || ""
  );
}

function readDocumentValue(document: string | null, prefix: string) {
  if (!document) {
    return null;
  }

  const line = document
    .split("\n")
    .find((entry) => entry.trimStart().startsWith(prefix));

  return line ? line.slice(line.indexOf(prefix) + prefix.length).trim() : null;
}

function displayValue(value: string) {
  return value || "N/A";
}

function displayOptionalValue(value: string) {
  return value || "PENDING";
}

function hasValue(value?: string | null) {
  if (!value) {
    return false;
  }

  const normalized = value.trim().toLowerCase();
  return normalized !== "" && normalized !== "n/a" && normalized !== "na";
}

function hasAllValues(values: string[]) {
  return values.every((value) => hasValue(value));
}

function hasAnyValues(values: string[]) {
  return values.some((value) => hasValue(value));
}

function splitStructuredValues(value: string) {
  return value
    .split(/[,;\n]+/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function wait(duration: number) {
  return new Promise((resolve) => window.setTimeout(resolve, duration));
}

function parseOwnershipTotal(ownershipSplit: string) {
  const numericParts = ownershipSplit.match(/\d+(?:\.\d+)?/g) ?? [];
  return numericParts.reduce((total, entry) => total + Number(entry), 0);
}

function downloadBlob(filename: string, content: BlobPart, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function readStoredJson<T>(key: string, fallback: T) {
  if (typeof window === "undefined") {
    return fallback;
  }

  const storedValue = localStorage.getItem(key);
  if (!storedValue) {
    return fallback;
  }

  try {
    return JSON.parse(storedValue) as T;
  } catch {
    return fallback;
  }
}

function readStoredString<T extends string>(
  key: string,
  allowedValues: readonly T[],
  fallback: T,
) {
  if (typeof window === "undefined") {
    return fallback;
  }

  const storedValue = localStorage.getItem(key);
  if (!storedValue) {
    return fallback;
  }

  return allowedValues.includes(storedValue as T)
    ? (storedValue as T)
    : fallback;
}

function startOfToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

function getDaysUntil(dueDate: string) {
  const target = new Date(`${dueDate}T00:00:00`);
  const today = startOfToday();
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function getDueLabel(dueDate: string) {
  const daysRemaining = getDaysUntil(dueDate);

  if (daysRemaining < 0) {
    return `OVERDUE BY ${Math.abs(daysRemaining)} DAY${Math.abs(daysRemaining) === 1 ? "" : "S"}`;
  }

  if (daysRemaining === 0) {
    return "DUE TODAY";
  }

  return `DUE IN ${daysRemaining} DAY${daysRemaining === 1 ? "" : "S"}`;
}

function AmbientField({ isDarkMode }: { isDarkMode: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameRef = useRef<number | null>(null);
  const particlesRef = useRef<AmbientParticle[]>([]);
  const pointerRef = useRef({ x: -1000, y: -1000, active: false });
  const viewportRef = useRef({ width: 0, height: 0, dpr: 1 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    const canvasElement = canvas;
    const renderingContext = context;

    function createParticles(width: number, height: number) {
      const count = Math.min(
        68,
        Math.max(26, Math.floor((width * height) / 32000)),
      );
      particlesRef.current = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.22,
        vy: (Math.random() - 0.5) * 0.22,
        size: 0.8 + Math.random() * 1.4,
      }));
    }

    function resizeCanvas() {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      viewportRef.current = { width, height, dpr };
      canvasElement.width = Math.floor(width * dpr);
      canvasElement.height = Math.floor(height * dpr);
      canvasElement.style.width = `${width}px`;
      canvasElement.style.height = `${height}px`;
      renderingContext.setTransform(dpr, 0, 0, dpr, 0, 0);
      createParticles(width, height);
    }

    function render() {
      const { width, height } = viewportRef.current;
      const particles = particlesRef.current;
      const pointer = pointerRef.current;
      const connectionDistance = 118;
      const influenceDistance = 150;
      const pointBaseOpacity = isDarkMode ? 0.28 : 0.12;
      const lineBaseOpacity = isDarkMode ? 0.14 : 0.045;

      renderingContext.clearRect(0, 0, width, height);

      for (let index = 0; index < particles.length; index += 1) {
        const particle = particles[index];
        particle.x += particle.vx;
        particle.y += particle.vy;

        if (particle.x <= 0 || particle.x >= width) {
          particle.vx *= -1;
        }

        if (particle.y <= 0 || particle.y >= height) {
          particle.vy *= -1;
        }

        particle.x = Math.max(0, Math.min(width, particle.x));
        particle.y = Math.max(0, Math.min(height, particle.y));

        if (pointer.active) {
          const deltaX = particle.x - pointer.x;
          const deltaY = particle.y - pointer.y;
          const distance = Math.hypot(deltaX, deltaY);

          if (distance < influenceDistance && distance > 0) {
            const force =
              ((influenceDistance - distance) / influenceDistance) * 0.018;
            particle.vx += (deltaX / distance) * force;
            particle.vy += (deltaY / distance) * force;
          }
        }

        particle.vx *= 0.996;
        particle.vy *= 0.996;
        particle.vx = Math.max(-0.24, Math.min(0.24, particle.vx));
        particle.vy = Math.max(-0.24, Math.min(0.24, particle.vy));
      }

      for (let outerIndex = 0; outerIndex < particles.length; outerIndex += 1) {
        const particle = particles[outerIndex];

        for (
          let innerIndex = outerIndex + 1;
          innerIndex < particles.length;
          innerIndex += 1
        ) {
          const neighbor = particles[innerIndex];
          const deltaX = particle.x - neighbor.x;
          const deltaY = particle.y - neighbor.y;
          const distance = Math.hypot(deltaX, deltaY);

          if (distance <= connectionDistance) {
            const opacity =
              (1 - distance / connectionDistance) * lineBaseOpacity;
            renderingContext.beginPath();
            renderingContext.strokeStyle = isDarkMode
              ? `rgba(214, 221, 228, ${opacity})`
              : `rgba(103, 114, 128, ${opacity})`;
            renderingContext.lineWidth = 1;
            renderingContext.moveTo(particle.x, particle.y);
            renderingContext.lineTo(neighbor.x, neighbor.y);
            renderingContext.stroke();
          }
        }
      }

      for (let index = 0; index < particles.length; index += 1) {
        const particle = particles[index];
        renderingContext.beginPath();
        renderingContext.fillStyle = isDarkMode
          ? `rgba(245, 247, 250, ${pointBaseOpacity})`
          : `rgba(82, 93, 107, ${pointBaseOpacity})`;
        renderingContext.arc(
          particle.x,
          particle.y,
          particle.size,
          0,
          Math.PI * 2,
        );
        renderingContext.fill();
      }

      frameRef.current = window.requestAnimationFrame(render);
    }

    function handlePointerMove(event: PointerEvent) {
      pointerRef.current = {
        x: event.clientX,
        y: event.clientY,
        active: true,
      };
    }

    function handlePointerLeave() {
      pointerRef.current.active = false;
    }

    resizeCanvas();
    render();

    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerleave", handlePointerLeave);

    return () => {
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
      }

      window.removeEventListener("resize", resizeCanvas);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerLeave);
    };
  }, [isDarkMode]);

  return (
    <div className="dossier-ambient-layer" aria-hidden="true">
      <canvas
        ref={canvasRef}
        className="dossier-ambient-canvas"
        style={{ opacity: isDarkMode ? 0.92 : 0.5 }}
      />
    </div>
  );
}

const emptyFormData: RecordFormData = {
  trackTitle: "",
  artistName: "",
  releaseType: "Single",
  songwriters: "",
  producers: "",
  ownershipSplit: "",
  releaseDate: "",
  genre: "",
  explicit: false,
  isrc: "",
  upc: "",
  platforms: "",
  notes: "",
};

function createProjectSessionRecord(
  name: string,
  projectType: ProjectType,
): ProjectSessionRecord {
  const timestamp = new Date().toISOString();
  const projectId = `project-${createId()}`;
  const defaultTrackId = `track-${createId()}`;

  return {
    id: projectId,
    metadata: {
      name,
      projectType,
      createdAt: timestamp,
      updatedAt: timestamp,
      lastOpenedAt: timestamp,
    },
    tracks:
      projectType === "album"
        ? [
            {
              id: defaultTrackId,
              title: "Track 01",
              artistName: "",
              releaseType: "Album",
              releaseDate: "",
              genre: "",
              explicit: false,
              songwriters: "",
              producers: "",
              ownershipSplit: "",
              isrc: "",
              upc: "",
            },
          ]
        : [],
    activeTrackId: projectType === "album" ? defaultTrackId : null,
    ownership: {
      songwriters: "",
      producers: "",
      ownershipSplit: "",
    },
    identifiers: {
      isrc: "",
      upc: "",
    },
    distribution: {
      platforms: "",
      notes: "",
    },
    artifacts: {
      dossier: null,
      vault: [],
      splitSheetState: { status: "idle", message: null, document: null },
      distributionRecordState: {
        status: "idle",
        message: null,
        document: null,
      },
      registrationFileState: { status: "idle", message: null, document: null },
    },
    tasks: [],
    boxNotes: "",
    formData: {
      ...emptyFormData,
      releaseType: projectType === "album" ? "Album" : "Single",
      trackTitle: projectType === "album" ? "Track 01" : "",
    },
    paid: false,
  };
}

const pageStyle = {
  minHeight: "100vh",
  width: "100%",
  margin: 0,
  padding: "0",
  backgroundColor: "var(--dossier-page-bg)",
  color: "var(--dossier-text-primary)",
  fontFamily: "var(--dossier-font-body)",
  position: "relative" as const,
  overflow: "hidden" as const,
} as const;

const appShellStyle = {
  width: "100%",
  minHeight: "100vh",
  height: "100vh",
  maxWidth: "none",
  margin: 0,
  border: "none",
  backgroundColor: "var(--dossier-shell-bg)",
  boxShadow: "none",
  position: "relative" as const,
  zIndex: 1,
  display: "flex",
  flexDirection: "column" as const,
  overflow: "hidden" as const,
} as const;

const topBarStyle = {
  display: "flex",
  flexWrap: "nowrap" as const,
  alignItems: "center",
  justifyContent: "space-between",
  gap: 24,
  padding: "16px 22px 14px",
  borderBottom:
    "1px solid color-mix(in srgb, var(--dossier-border-strong) 36%, transparent)",
  backgroundColor: "var(--dossier-header-bg)",
  flex: "0 0 auto",
} as const;

const headerLeftColumnStyle = {
  display: "flex",
  flexDirection: "column" as const,
  alignItems: "flex-start",
  justifyContent: "center",
  gap: 6,
  minWidth: 280,
  flex: "0 0 280px",
} as const;

const headerCenterColumnStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  minWidth: 320,
  flex: "1 1 auto",
} as const;

const headerRightColumnStyle = {
  display: "flex",
  flexDirection: "column" as const,
  alignItems: "flex-end",
  justifyContent: "center",
  gap: 8,
  minWidth: 340,
  flex: "0 0 340px",
} as const;

const brandBlockStyle = {
  display: "flex",
  flexDirection: "column" as const,
  alignItems: "flex-start",
  gap: 6,
  minWidth: 0,
  width: "100%",
  lineHeight: 1,
} as const;

const topMetaStyle = {
  display: "flex",
  flexWrap: "wrap" as const,
  gap: 8,
  alignItems: "center",
  fontSize: 9,
  letterSpacing: "0.2em",
  color: "var(--dossier-text-secondary)",
  lineHeight: 1,
} as const;

const navStripStyle = {
  display: "flex",
  flexWrap: "nowrap" as const,
  gap: 28,
  alignItems: "center",
  justifyContent: "center",
  minWidth: 0,
  flex: "0 1 auto",
  overflow: "hidden" as const,
  padding: 0,
  lineHeight: 1,
} as const;

const navLabelStyle = {
  border: "none",
  padding: "0 0 7px",
  fontSize: 9,
  letterSpacing: "0.14em",
  backgroundColor: "transparent",
  color: "var(--dossier-text-secondary)",
  textTransform: "uppercase" as const,
  whiteSpace: "nowrap" as const,
  opacity: 0.82,
} as const;

const modeToggleStyle = {
  border: "none",
  padding: "0",
  fontSize: 9,
  letterSpacing: "0.18em",
  backgroundColor: "transparent",
  color: "var(--dossier-text-primary)",
  textTransform: "uppercase" as const,
  fontFamily: "var(--dossier-font-body)",
  borderRadius: 0,
  cursor: "pointer",
} as const;

const navButtonStyle = {
  ...navLabelStyle,
  fontFamily: "var(--dossier-font-body)",
  borderRadius: 0,
  cursor: "pointer",
} as const;

const headerUtilityRailStyle = {
  display: "flex",
  flexWrap: "nowrap" as const,
  gap: 10,
  alignItems: "center",
  justifyContent: "flex-end",
  minWidth: 0,
  width: "100%",
} as const;

const statusLineStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: 7,
  fontSize: 9,
  letterSpacing: "0.14em",
  color: "var(--dossier-text-secondary)",
  textTransform: "uppercase" as const,
  whiteSpace: "nowrap" as const,
  opacity: 0.88,
} as const;

const statusSeparatorStyle = {
  color: "var(--dossier-text-muted)",
  opacity: 0.8,
} as const;

const headerControlStripStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "flex-end",
  gap: 16,
  whiteSpace: "nowrap" as const,
  minWidth: 0,
  width: "100%",
} as const;

const headerControlButtonStyle = {
  border: "none",
  backgroundColor: "transparent",
  padding: "0",
  fontSize: 9,
  letterSpacing: "0.16em",
  textTransform: "uppercase" as const,
  fontFamily: "var(--dossier-font-body)",
  color: "var(--dossier-text-primary)",
  cursor: "pointer",
  whiteSpace: "nowrap" as const,
  opacity: 0.88,
} as const;

const statusChipStyle = {
  ...statusLineStyle,
} as const;

const utilityButtonStyle = {
  border: "1px solid var(--dossier-border)",
  backgroundColor: "transparent",
  padding: "5px 8px",
  fontSize: 9,
  letterSpacing: "0.2em",
  fontFamily: "var(--dossier-font-body)",
  borderRadius: 0,
  cursor: "pointer",
  color: "var(--dossier-text-primary)",
  textTransform: "uppercase" as const,
  whiteSpace: "nowrap" as const,
} as const;

const workspaceShellStyle = {
  display: "flex",
  flexDirection: "column" as const,
  gap: 0,
  padding: "0",
  flex: 1,
  minHeight: 0,
  overflow: "hidden" as const,
} as const;

const moduleRailStyle = {
  display: "flex",
  flexWrap: "wrap" as const,
  gap: 14,
  border: "2px solid var(--dossier-border-strong)",
  backgroundColor: "var(--dossier-panel-bg)",
  padding: 14,
} as const;

const contentGridStyle = {
  display: "flex",
  flexWrap: "wrap" as const,
  gap: 28,
  alignItems: "stretch",
} as const;

const workspacePanelStyle = {
  flex: "1 1 640px",
  minWidth: 320,
  border: "2px solid var(--dossier-border-strong)",
  backgroundColor: "var(--dossier-panel-surface)",
  display: "flex",
  flexDirection: "column" as const,
} as const;

const outputPanelStyle = {
  flex: "0 1 360px",
  minWidth: 320,
  border: "2px solid var(--dossier-border-strong)",
  backgroundColor: "var(--dossier-output-bg)",
  display: "flex",
  flexDirection: "column" as const,
} as const;

const panelHeaderStyle = {
  padding: "20px 22px 16px",
  borderBottom:
    "1px solid color-mix(in srgb, var(--dossier-border-strong) 32%, transparent)",
  backgroundColor:
    "color-mix(in srgb, var(--dossier-panel-header-bg) 92%, var(--dossier-panel-surface))",
} as const;

const panelBodyStyle = {
  padding: 22,
} as const;

const panelEyebrowStyle = {
  fontSize: 9,
  letterSpacing: "0.16em",
  marginBottom: 10,
  color: "var(--dossier-text-secondary)",
} as const;

const panelTitleStyle = {
  margin: 0,
  fontSize: 24,
  letterSpacing: "0.1em",
  lineHeight: 1.04,
} as const;

const panelDescriptionStyle = {
  margin: "10px 0 0",
  fontSize: 10,
  letterSpacing: "0.05em",
  lineHeight: 1.7,
  color: "var(--dossier-text-secondary)",
  maxWidth: 560,
} as const;

const metaGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
  gap: 12,
  marginTop: 18,
} as const;

const metaCardStyle = {
  border: "1px solid var(--dossier-border)",
  backgroundColor: "var(--dossier-surface-muted)",
  padding: "12px 14px",
  fontSize: 10,
  letterSpacing: "0.12em",
  lineHeight: 1.75,
} as const;

const helperTextStyle = {
  margin: "0 0 20px",
  fontSize: 10,
  letterSpacing: "0.05em",
  lineHeight: 1.8,
  color: "var(--dossier-text-secondary)",
  maxWidth: 720,
} as const;

const fieldGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: 12,
} as const;

const fieldBlockStyle = {
  display: "flex",
  flexDirection: "column" as const,
} as const;

const fullWidthFieldStyle = {
  ...fieldBlockStyle,
  gridColumn: "1 / -1",
} as const;

const labelTextStyle = {
  display: "block",
  marginBottom: 6,
  fontSize: 10,
  letterSpacing: "0.16em",
  color: "var(--dossier-text-secondary)",
  textTransform: "uppercase" as const,
} as const;

const inputStyle = {
  display: "block",
  width: "100%",
  boxSizing: "border-box" as const,
  border: "1px solid var(--dossier-border-strong)",
  backgroundColor: "var(--dossier-input-bg)",
  color: "var(--dossier-text-primary)",
  padding: "13px 14px",
  fontFamily: "var(--dossier-font-body)",
  fontSize: 13,
  lineHeight: 1.5,
  borderRadius: 0,
  outline: "none",
} as const;

const checkboxRowStyle = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  minHeight: 52,
  border: "1px solid var(--dossier-border-strong)",
  backgroundColor: "var(--dossier-input-bg)",
  padding: "12px 14px",
  marginTop: 18,
} as const;

const actionPanelStyle = {
  marginTop: 18,
  borderTop: "1px solid var(--dossier-border)",
  paddingTop: 16,
} as const;

const primaryButtonStyle = {
  border: "2px solid var(--dossier-button-border)",
  backgroundColor: "var(--dossier-button-bg)",
  color: "var(--dossier-button-text)",
  padding: "12px 16px",
  fontFamily: "var(--dossier-font-body)",
  fontSize: 12,
  letterSpacing: "0.18em",
  textTransform: "uppercase" as const,
  cursor: "pointer",
  borderRadius: 0,
} as const;

const unlockButtonStyle = {
  ...primaryButtonStyle,
  backgroundColor: "var(--dossier-button-alt-bg)",
} as const;

const downloadButtonStyle = {
  ...primaryButtonStyle,
  backgroundColor: "var(--dossier-button-dark-bg)",
  color: "var(--dossier-button-text)",
} as const;

const secondaryButtonStyle = {
  ...downloadButtonStyle,
  backgroundColor: "var(--dossier-panel-bg)",
} as const;

const outputBodyStyle = {
  padding: 20,
  display: "flex",
  flexDirection: "column" as const,
  gap: 12,
  flex: 1,
} as const;

const nextActionsWrapStyle = {
  display: "flex",
  flexDirection: "column" as const,
  gap: 14,
} as const;

const operationsPanelStyle = {
  border: "2px solid var(--dossier-border-strong)",
  backgroundColor: "var(--dossier-panel-surface)",
} as const;

const actionRowStyle = {
  border: "1px solid var(--dossier-border)",
  backgroundColor: "var(--dossier-surface-muted)",
  padding: "15px 16px",
  opacity: 1,
} as const;

const actionButtonRowStyle = {
  ...actionRowStyle,
  display: "block",
  width: "100%",
  textAlign: "left" as const,
  fontFamily: "var(--dossier-font-body)",
  color: "var(--dossier-text-primary)",
  borderRadius: 0,
  cursor: "pointer",
} as const;

const commandBodyStyle = {
  display: "flex",
  flexDirection: "column" as const,
  gap: 6,
} as const;

const headerStatusStackStyle = {
  marginTop: 14,
  display: "flex",
  flexDirection: "column" as const,
  gap: 4,
  fontSize: 9,
  letterSpacing: "0.2em",
  color: "var(--dossier-text-secondary)",
} as const;

const terminalCursorStyle = {
  display: "inline-block",
  marginLeft: 4,
  animation: "dossierCursorBlink 1s steps(1, end) infinite",
} as const;

const commandOutputDividerStyle = {
  marginTop: 10,
  padding: "8px 12px",
  border: "1px solid var(--dossier-border-strong)",
  backgroundColor: "var(--dossier-output-bg)",
  color: "var(--dossier-text-secondary)",
  fontSize: 10,
  letterSpacing: "0.18em",
} as const;

const modePanelStyle = {
  border: "2px solid var(--dossier-border-strong)",
  backgroundColor: "var(--dossier-panel-surface)",
} as const;

const previewRowStyle = {
  border:
    "1px solid color-mix(in srgb, var(--dossier-border) 72%, transparent)",
  padding: "12px 14px",
  backgroundColor: "var(--dossier-panel-surface)",
  fontSize: 11,
  lineHeight: 1.7,
} as const;

const recordBadgeStyle = {
  display: "inline-block",
  padding: "6px 10px",
  border: "1px solid var(--dossier-border)",
  backgroundColor: "var(--dossier-surface-muted)",
  fontSize: 9,
  letterSpacing: "0.18em",
  textTransform: "uppercase" as const,
  color: "var(--dossier-text-secondary)",
} as const;

const desktopGridStyle = {
  display: "grid",
  gridTemplateColumns: "240px minmax(0, 1fr)",
  gap: 0,
  alignItems: "stretch",
  minHeight: 0,
  height: "100%",
} as const;

const explorerShellStyle = {
  width: 60,
  minWidth: 60,
  minHeight: 0,
  height: "100%",
  display: "flex",
  flexDirection: "column" as const,
  alignItems: "stretch",
  justifyContent: "flex-start",
  borderRight:
    "1px solid color-mix(in srgb, var(--dossier-border-strong) 28%, transparent)",
  backgroundColor: "transparent",
} as const;

const explorerHeaderStyle = {
  display: "none",
} as const;

const explorerBodyStyle = {
  padding: "12px 0",
  display: "flex",
  flexDirection: "column" as const,
  gap: 6,
  minHeight: 0,
  height: "100%",
  overflowY: "auto" as const,
} as const;

const explorerGroupStyle = {
  display: "flex",
  flexDirection: "column" as const,
  gap: 6,
} as const;

const explorerGroupLabelStyle = {
  padding: "0 8px",
  fontSize: 9,
  letterSpacing: "0.18em",
  color: "var(--dossier-text-secondary)",
} as const;

const workspaceColumnStyle = {
  minWidth: 0,
  minHeight: 0,
  height: "100%",
  display: "flex",
  flexDirection: "column" as const,
  gap: 0,
} as const;

const focusCanvasStyle = {
  width: "100%",
  maxWidth: "none",
  margin: 0,
  height: "100%",
} as const;

const taskPanelGridStyle = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: 14,
} as const;

const taskFormRowStyle = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 180px 180px auto",
  gap: 10,
  alignItems: "end",
} as const;

const taskListStyle = {
  display: "flex",
  flexDirection: "column" as const,
  gap: 10,
} as const;

const taskRowStyle = {
  border: "1px solid var(--dossier-border)",
  backgroundColor: "var(--dossier-panel-surface)",
  padding: "12px 14px",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: 12,
} as const;

const taskMetaStyle = {
  display: "flex",
  flexWrap: "wrap" as const,
  gap: 8,
  marginTop: 8,
} as const;

const workspaceWindowStyle = {
  border:
    "1px solid color-mix(in srgb, var(--dossier-border-strong) 34%, transparent)",
  backgroundColor:
    "color-mix(in srgb, var(--dossier-panel-surface) 96%, var(--dossier-shell-bg))",
  minHeight: 0,
  height: "100%",
  display: "flex",
  flexDirection: "column" as const,
  overflow: "hidden" as const,
} as const;

const workspaceWindowBodyStyle = {
  padding: 24,
  display: "flex",
  flexDirection: "column" as const,
  gap: 18,
  flex: 1,
  minHeight: 0,
  overflowY: "auto" as const,
} as const;

const windowCardStyle = {
  border:
    "1px solid color-mix(in srgb, var(--dossier-border-strong) 28%, transparent)",
  backgroundColor:
    "color-mix(in srgb, var(--dossier-panel-surface) 94%, var(--dossier-shell-bg))",
  padding: 16,
  display: "flex",
  flexDirection: "column" as const,
  gap: 12,
} as const;

const previewPanelStyle = {
  display: "flex",
  flexDirection: "column" as const,
  gap: 8,
} as const;

const unifiedProjectContextPanelStyle = {
  position: "absolute" as const,
  left: 18,
  top: 18,
  width: 356,
  maxWidth: "calc(100% - 36px)",
  zIndex: 3,
  border:
    "1px solid color-mix(in srgb, var(--dossier-border-strong) 34%, transparent)",
  backgroundColor:
    "color-mix(in srgb, var(--dossier-panel-surface) 94%, var(--dossier-shell-bg))",
  padding: "12px 14px",
  display: "flex",
  flexDirection: "column" as const,
  gap: 8,
  pointerEvents: "auto" as const,
} as const;

const desktopSystemDirectivePanelStyle = {
  position: "absolute" as const,
  right: 18,
  bottom: 110,
  width: 360,
  maxWidth: "calc(100% - 36px)",
  zIndex: 3,
  border:
    "1px solid color-mix(in srgb, var(--dossier-border-strong) 42%, transparent)",
  backgroundColor:
    "color-mix(in srgb, var(--dossier-output-bg) 88%, var(--dossier-panel-surface))",
  padding: "12px 14px",
  display: "flex",
  flexDirection: "column" as const,
  gap: 8,
  pointerEvents: "auto" as const,
} as const;

const searchOverlayShellStyle = {
  position: "fixed" as const,
  inset: 0,
  zIndex: 12,
  backgroundColor:
    "color-mix(in srgb, var(--dossier-shell-bg) 74%, transparent)",
  display: "flex",
  justifyContent: "center",
  alignItems: "flex-start",
  padding: "84px 20px 24px",
} as const;

const searchOverlayPanelStyle = {
  width: "min(760px, calc(100vw - 40px))",
  border:
    "1px solid color-mix(in srgb, var(--dossier-border-strong) 42%, transparent)",
  backgroundColor:
    "color-mix(in srgb, var(--dossier-panel-surface) 96%, var(--dossier-shell-bg))",
  display: "flex",
  flexDirection: "column" as const,
  maxHeight: "min(72vh, 680px)",
} as const;

const desktopContextMenuStyle = {
  position: "absolute" as const,
  zIndex: 6,
  minWidth: 188,
  border:
    "1px solid color-mix(in srgb, var(--dossier-border-strong) 42%, transparent)",
  backgroundColor:
    "color-mix(in srgb, var(--dossier-panel-surface) 96%, var(--dossier-shell-bg))",
  padding: "6px",
  display: "flex",
  flexDirection: "column" as const,
  gap: 4,
  pointerEvents: "auto" as const,
} as const;

const desktopContextMenuButtonStyle = {
  ...utilityButtonStyle,
  width: "100%",
  justifyContent: "flex-start",
  textAlign: "left" as const,
  borderColor: "transparent",
  backgroundColor: "transparent",
  color: "var(--dossier-text-primary)",
  padding: "8px 10px",
  letterSpacing: "0.14em",
} as const;

const windowMetaRowStyle = {
  display: "flex",
  flexWrap: "wrap" as const,
  gap: 10,
  alignItems: "center",
} as const;

const brainShellStyle = {
  border:
    "1px solid color-mix(in srgb, var(--dossier-border-strong) 48%, transparent)",
  backgroundColor: "var(--dossier-panel-bg)",
  minHeight: 0,
  height: "100%",
  display: "flex",
  flexDirection: "column" as const,
  boxShadow:
    "0 0 0 1px color-mix(in srgb, var(--dossier-border-strong) 18%, transparent)",
} as const;

const brainBodyStyle = {
  padding: 18,
  display: "flex",
  flexDirection: "column" as const,
  gap: 14,
  overflowY: "auto" as const,
} as const;

const brainCardStyle = {
  backgroundColor:
    "color-mix(in srgb, var(--dossier-panel-surface) 94%, transparent)",
  padding: "14px 16px",
  display: "flex",
  flexDirection: "column" as const,
  gap: 8,
} as const;

const terminalShellStyle = {
  border: "2px solid var(--dossier-border-strong)",
  backgroundColor: "var(--dossier-output-bg)",
  minHeight: 220,
  display: "flex",
  flexDirection: "column" as const,
  position: "fixed" as const,
  right: 28,
  bottom: 22,
  width: 420,
  maxWidth: "calc(100vw - 28px)",
  zIndex: 5,
  boxShadow: "none",
} as const;

const terminalOutputStyle = {
  padding: "18px 20px 10px",
  display: "flex",
  flexDirection: "column" as const,
  gap: 12,
  minHeight: 180,
  maxHeight: 300,
  overflowY: "auto" as const,
} as const;

const terminalEntryStyle = {
  display: "flex",
  flexDirection: "column" as const,
  gap: 6,
  fontSize: 11,
  lineHeight: 1.9,
  letterSpacing: "0.08em",
  fontFamily: "var(--dossier-font-body)",
  whiteSpace: "pre-wrap" as const,
} as const;

const terminalInputRowStyle = {
  borderTop: "1px solid color-mix(in srgb, var(--dossier-border-strong) 52%, transparent)",
  padding: "14px 20px 16px",
  display: "flex",
  gap: 10,
  alignItems: "center",
  backgroundColor: "color-mix(in srgb, var(--dossier-output-bg) 80%, black)",
} as const;

const terminalSuggestionPanelStyle = {
  borderTop: "1px solid var(--dossier-border)",
  padding: "8px 12px 10px",
  display: "flex",
  flexDirection: "column" as const,
  gap: 4,
} as const;

const terminalSuggestionButtonStyle = {
  border: "1px solid transparent",
  backgroundColor: "transparent",
  color: "var(--dossier-text-secondary)",
  textAlign: "left" as const,
  padding: "4px 6px",
  fontFamily: "var(--dossier-font-body)",
  fontSize: 10,
  letterSpacing: "0.08em",
  cursor: "pointer",
} as const;

const terminalHintStyle = {
  borderTop: "1px solid var(--dossier-border)",
  padding: "8px 12px 10px",
  fontSize: 10,
  letterSpacing: "0.08em",
  color: "var(--dossier-text-secondary)",
} as const;

const terminalWindowHeaderStyle = {
  padding: "10px 14px 10px",
  borderBottom:
    "1px solid color-mix(in srgb, var(--dossier-border-strong) 54%, transparent)",
  backgroundColor: "var(--dossier-panel-header-bg)",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 12,
} as const;

const terminalWindowControlsStyle = {
  display: "flex",
  alignItems: "center",
  gap: 6,
} as const;

const terminalControlButtonStyle = {
  border:
    "1px solid color-mix(in srgb, var(--dossier-border) 76%, transparent)",
  backgroundColor:
    "color-mix(in srgb, var(--dossier-panel-surface) 88%, transparent)",
  color: "var(--dossier-text-primary)",
  padding: "4px 7px",
  fontFamily: "var(--dossier-font-body)",
  fontSize: 8,
  letterSpacing: "0.18em",
  textTransform: "uppercase" as const,
  cursor: "pointer",
  borderRadius: 0,
} as const;

const floatingTerminalLaunchStyle = {
  position: "fixed" as const,
  right: 28,
  bottom: 22,
  zIndex: 5,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  border: "2px solid var(--dossier-border-strong)",
  backgroundColor: "var(--dossier-output-bg)",
  width: 58,
  height: 58,
  fontFamily: "var(--dossier-font-body)",
  fontSize: 10,
  letterSpacing: "0.16em",
  textTransform: "uppercase" as const,
  cursor: "pointer",
  color: "var(--dossier-text-primary)",
  borderRadius: "999px",
} as const;

function SectionOutput({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div style={previewRowStyle}>
      <div style={{ fontSize: 12, letterSpacing: "0.08em", marginBottom: 8 }}>
        {title}
      </div>
      {children}
    </div>
  );
}

export default function DossierPage() {
  const initialLayoutMode = readStoredString(
    layoutModeStorageKey,
    ["navigation", "focus"] as const,
    "navigation",
  );
  const initialExplorerState = readStoredString(
    explorerStateStorageKey,
    ["expanded", "collapsed"] as const,
    initialLayoutMode === "focus" ? "collapsed" : "expanded",
  );
  const initialDesktopView = getInitialDesktopView();
  const [projects, setProjects] = useState<ProjectSessionRecord[]>(() =>
    readStoredJson<ProjectSessionRecord[]>(projectSystemStorageKey, []),
  );
  const [activeProjectId, setActiveProjectId] = useState<string | null>(() => {
    if (typeof window === "undefined") {
      return null;
    }

    return localStorage.getItem(activeProjectStorageKey);
  });
  const [hasEnteredDesktop, setHasEnteredDesktop] = useState(false);
  const [pendingProjectName, setPendingProjectName] = useState("");
  const [pendingProjectType, setPendingProjectType] =
    useState<ProjectType>("single");
  const [boxNotes, setBoxNotes] = useState("");
  const [isWarmMode, setIsWarmMode] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }

    return localStorage.getItem(warmModeStorageKey) === "warm";
  });
  const [isFullScreen, setIsFullScreen] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }

    return localStorage.getItem(fullScreenStorageKey) === "true";
  });
  const [isSearchOverlayOpen, setIsSearchOverlayOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSystemMode, setActiveSystemMode] = useState<SystemMode>(() =>
    readStoredString(
      systemModeStorageKey,
      ["box", "dossier"] as const,
      "dossier",
    ),
  );
  const [desktopContextMenu, setDesktopContextMenu] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [isLaunchpadOpen, setIsLaunchpadOpen] = useState(false);
  const [directiveInputValue, setDirectiveInputValue] = useState("");
  const [directiveConfirmation, setDirectiveConfirmation] = useState<
    string | null
  >(null);
  const [operatorDirective, setOperatorDirective] = useState("STANDBY");
  const [desktopNow, setDesktopNow] = useState(() => new Date());
  const [desktopSessionStartMs, setDesktopSessionStartMs] = useState<
    number | null
  >(null);
  const [drawerDirectiveInput, setDrawerDirectiveInput] = useState("");
  const [drawerDirectives, setDrawerDirectives] = useState<
    Array<{ id: string; text: string; done: boolean }>
  >([
    { id: "launch-1", text: "FINALIZE PROJECT CORE", done: false },
    { id: "launch-2", text: "VERIFY OWNERSHIP SPLIT", done: false },
    { id: "launch-3", text: "PREP EXPORT ARTIFACTS", done: true },
  ]);
  const [projectHydrationNonce, setProjectHydrationNonce] = useState(0);
  const [directiveWindowHighlightId, setDirectiveWindowHighlightId] = useState<
    string | null
  >(null);
  const [systemPulseToken, setSystemPulseToken] = useState(0);
  const [focusPreset, setFocusPreset] = useState<FocusPreset>("overview-mode");
  const [primaryWorkWindowId, setPrimaryWorkWindowId] = useState<string | null>(
    null,
  );
  const isHydratingProjectRef = useRef(false);
  const autoOpenedProjectWindowRef = useRef<string | null>(null);
  const previousDirectiveTitleRef = useRef<string | null>(null);
  const previousDirectiveSeverityRef = useRef<DirectiveSeverity | null>(null);
  const manualMonitorOpenRef = useRef(false);
  const pendingWorkspaceIntentRef = useRef<{
    projectId: string;
    view: WorkspaceView;
    trackId?: string;
  } | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [formData, setFormData] = useState<RecordFormData>(emptyFormData);
  const [dossier, setDossier] = useState<DossierData | null>(null);
  const [vaultRecords, setVaultRecords] = useState<DossierData[]>([]);
  const [paid, setPaid] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }

    return localStorage.getItem(modeStorageKey) === "dark";
  });
  const [activeTopLevelMode, setActiveTopLevelMode] = useState<TopLevelMode>(
    () => getModeForWorkspaceView(initialDesktopView),
  );
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(initialLayoutMode);
  const [isExplorerCollapsed, setIsExplorerCollapsed] = useState(
    initialExplorerState === "collapsed",
  );
  const [openSection, setOpenSection] = useState<SectionId>(() =>
    readStoredString(
      openSectionStorageKey,
      ["core", "ownership", "release", "identifiers", "distribution"] as const,
      "core",
    ),
  );
  const [activeWorkspaceView, setActiveWorkspaceView] =
    useState<WorkspaceView>(initialDesktopView);
  const [lastWorkingView, setLastWorkingView] = useState<WorkspaceView>(() =>
    normalizeWorkspaceView(
      readStoredString(
        lastWorkingViewStorageKey,
        [
          "core",
          "ownership",
          "release",
          "identifiers",
          "distribution",
          "creative-space",
          "dashboard-overview",
          "tasks",
          "dossier-record",
          "split-sheet",
          "distribution-record",
          "registration-file",
          "output-panel",
          "vault",
        ] as const,
        "core",
      ),
    ),
  );
  const [processing, setProcessing] = useState(false);
  const [isSystemBrainOpen, setIsSystemBrainOpen] = useState(false);
  const [isTerminalOpen, setIsTerminalOpen] = useState(false);
  const [isTerminalMinimized, setIsTerminalMinimized] = useState(false);
  const [isTerminalExpanded, setIsTerminalExpanded] = useState(false);
  const [terminalInput, setTerminalInput] = useState("");
  const [terminalSuggestionIndex, setTerminalSuggestionIndex] = useState(-1);
  const [isTerminalTypingActive, setIsTerminalTypingActive] = useState(false);
  const [terminalHistory, setTerminalHistory] = useState<TerminalEntry[]>(() =>
    readStoredJson<TerminalEntry[]>(terminalHistoryStorageKey, [
      {
        type: "system",
        text: "SYSTEM TERMINAL READY. TYPE HELP FOR AVAILABLE COMMANDS.",
      },
    ]),
  );
  const [isProcessingTerminalCommand, setIsProcessingTerminalCommand] =
    useState(false);
  const storedCommandOutputs: {
    splitSheetState: CommandState;
    distributionRecordState: CommandState;
    registrationFileState: CommandState;
  } = {
    splitSheetState: { status: "idle", message: null, document: null },
    distributionRecordState: { status: "idle", message: null, document: null },
    registrationFileState: { status: "idle", message: null, document: null },
  };
  const [splitSheetState, setSplitSheetState] = useState<CommandState>(
    storedCommandOutputs.splitSheetState,
  );
  const [distributionRecordState, setDistributionRecordState] =
    useState<CommandState>(storedCommandOutputs.distributionRecordState);
  const [registrationFileState, setRegistrationFileState] =
    useState<CommandState>(storedCommandOutputs.registrationFileState);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [taskInput, setTaskInput] = useState("");
  const [taskDueDateInput, setTaskDueDateInput] = useState("");
  const [taskRelatedAreaInput, setTaskRelatedAreaInput] = useState<
    WorkspaceView | ""
  >("");
  const [archiveSelectedRecordId, setArchiveSelectedRecordId] = useState<
    string | null
  >(null);
  const [flashingSections, setFlashingSections] = useState<
    Record<SectionId, boolean>
  >({
    core: false,
    ownership: false,
    release: false,
    identifiers: false,
    distribution: false,
  });
  const [desktopResponsiveBursts, setDesktopResponsiveBursts] = useState<
    Record<string, boolean>
  >({});
  const [hoveredButton, setHoveredButton] = useState<string | null>(null);
  const [pressedButton, setPressedButton] = useState<string | null>(null);
  const [desktopWindows, setDesktopWindows] = useState<DesktopWindowRecord[]>(
    () => [createDesktopWindowRecord(initialDesktopView, 2, 0)],
  );
  const [focusedWindowId, setFocusedWindowId] = useState<string | null>(
    getDesktopWindowId(initialDesktopView),
  );
  const previousSectionStatus = useRef<Record<SectionId, string> | null>(null);
  const hasLoggedInitialBootWindows = useRef(false);
  const [draggingWindowId, setDraggingWindowId] = useState<string | null>(null);
  const dragStateRef = useRef<WindowDragState | null>(null);
  const dragPointerRef = useRef<{ x: number; y: number } | null>(null);
  const dragRafRef = useRef<number | null>(null);
  const [resizingWindowId, setResizingWindowId] = useState<string | null>(null);
  const resizeStateRef = useRef<WindowResizeState | null>(null);
  const resizePointerRef = useRef<{ x: number; y: number } | null>(null);
  const resizeRafRef = useRef<number | null>(null);
  const terminalOutputRef = useRef<HTMLDivElement | null>(null);
  const terminalInputRef = useRef<HTMLInputElement | null>(null);
  const activeProject = useMemo(
    () => projects.find((project) => project.id === activeProjectId) ?? null,
    [projects, activeProjectId],
  );
  const recentProjects = useMemo(
    () =>
      [...projects]
        .sort((left, right) =>
          right.metadata.lastOpenedAt.localeCompare(left.metadata.lastOpenedAt),
        )
        .slice(0, 8),
    [projects],
  );
  const activeProjectTrack = useMemo(() => {
    if (!activeProject || activeProject.metadata.projectType !== "album") {
      return null;
    }

    return (
      activeProject.tracks.find(
        (track) => track.id === activeProject.activeTrackId,
      ) ?? null
    );
  }, [activeProject]);
  const globalSearchResults = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    if (!normalizedQuery) {
      return [] as Array<{
        id: string;
        type: "project" | "track" | "task";
        title: string;
        subtitle: string;
        projectId: string;
        view: WorkspaceView;
        trackId?: string;
      }>;
    }

    const results: Array<{
      id: string;
      type: "project" | "track" | "task";
      title: string;
      subtitle: string;
      projectId: string;
      view: WorkspaceView;
      trackId?: string;
    }> = [];

    projects.forEach((project) => {
      const baseSubtitle = `${project.metadata.projectType.toUpperCase()} PROJECT`;
      if (project.metadata.name.toLowerCase().includes(normalizedQuery)) {
        results.push({
          id: `project-${project.id}`,
          type: "project",
          title: project.metadata.name,
          subtitle: baseSubtitle,
          projectId: project.id,
          view: "core",
        });
      }

      project.tracks.forEach((track, index) => {
        const composite =
          `${track.title} ${track.artistName} ${track.isrc} ${track.upc}`.toLowerCase();
        if (composite.includes(normalizedQuery)) {
          results.push({
            id: `track-${project.id}-${track.id}`,
            type: "track",
            title: track.title || `Track ${String(index + 1).padStart(2, "0")}`,
            subtitle: `${project.metadata.name} · TRACK`,
            projectId: project.id,
            view: "release",
            trackId: track.id,
          });
        }
      });

      project.tasks.forEach((task) => {
        if (task.title.toLowerCase().includes(normalizedQuery)) {
          results.push({
            id: `task-${project.id}-${task.id}`,
            type: "task",
            title: task.title,
            subtitle: `${project.metadata.name} · TASK`,
            projectId: project.id,
            view: "tasks",
          });
        }
      });
    });

    return results.slice(0, 18);
  }, [projects, searchQuery]);
  const shouldShowProjectLauncher = !hasEnteredDesktop || !activeProject;

  const desktopElapsedSeconds = desktopSessionStartMs
    ? Math.max(0, Math.floor((desktopNow.getTime() - desktopSessionStartMs) / 1000))
    : 0;
  const desktopElapsedHh = Math.floor(desktopElapsedSeconds / 3600)
    .toString()
    .padStart(2, "0");
  const desktopElapsedMm = Math.floor((desktopElapsedSeconds % 3600) / 60)
    .toString()
    .padStart(2, "0");
  const desktopElapsedSs = (desktopElapsedSeconds % 60)
    .toString()
    .padStart(2, "0");
  const desktopElapsedDisplay = `${desktopElapsedHh}:${desktopElapsedMm}:${desktopElapsedSs}`;
  const desktopClockHh = desktopNow.getHours().toString().padStart(2, "0");
  const desktopClockMm = desktopNow.getMinutes().toString().padStart(2, "0");
  const desktopClockSs = desktopNow.getSeconds().toString().padStart(2, "0");
  const desktopClock24h = `${desktopClockHh}:${desktopClockMm}:${desktopClockSs}`;
  const desktopClockDate = (() => {
    const days = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    const months = [
      "JAN",
      "FEB",
      "MAR",
      "APR",
      "MAY",
      "JUN",
      "JUL",
      "AUG",
      "SEP",
      "OCT",
      "NOV",
      "DEC",
    ];
    return `${days[desktopNow.getDay()]} // ${desktopNow
      .getDate()
      .toString()
      .padStart(2, "0")}.${months[desktopNow.getMonth()]}.${desktopNow.getFullYear()}`;
  })();
  const desktopGreeting =
    desktopNow.getHours() < 12
      ? "GOOD MORNING"
      : desktopNow.getHours() < 17
        ? "GOOD AFTERNOON"
        : "GOOD EVENING";
  const machineTick = desktopNow.getSeconds();
  const machineSurfaceNudge = machineTick % 2 === 0 ? -1 : 1;
  const systemLogFlicker = machineTick % 9 === 0 ? 0.78 : 1;

  const activeModule =
    modules.find((module) => module.id === openSection) ?? modules[0];
  const formStatus = dossier ? "INPUT SEALED" : "AWAITING INPUT";
  const coreValues = [
    formData.trackTitle,
    formData.artistName,
    formData.releaseType,
  ];
  const ownershipValues = [
    formData.songwriters,
    formData.producers,
    formData.ownershipSplit,
  ];
  const releaseValues = [formData.releaseDate, formData.genre];
  const identifierValues = [formData.isrc, formData.upc];
  const distributionArtifactRecord = getArtifactRecord();
  const distributionStatusValues = [
    distributionArtifactRecord.trackTitle,
    distributionArtifactRecord.artistName,
    distributionArtifactRecord.releaseDate,
    distributionArtifactRecord.genre,
    distributionArtifactRecord.isrc,
    distributionArtifactRecord.upc,
    distributionArtifactRecord.platforms.join("; "),
    distributionArtifactRecord.notes,
  ];
  const distributionMissingFields = [
    !hasValue(distributionArtifactRecord.trackTitle) ? "title" : null,
    !hasValue(distributionArtifactRecord.artistName) ? "artist" : null,
    !hasValue(distributionArtifactRecord.releaseDate) ? "releaseDate" : null,
    !hasValue(distributionArtifactRecord.genre) ? "genre" : null,
    !hasValue(distributionArtifactRecord.isrc) ? "isrc" : null,
    !hasValue(distributionArtifactRecord.upc) ? "upc" : null,
    distributionArtifactRecord.platforms.length === 0 ? "platforms" : null,
    !hasValue(distributionArtifactRecord.notes) ? "notes" : null,
  ].filter(Boolean) as string[];
  const distributionComplete = distributionMissingFields.length === 0;
  const criticalSectionsComplete =
    hasAllValues(coreValues) && hasAllValues(ownershipValues);
  const allSectionsComplete =
    criticalSectionsComplete &&
    hasAllValues(releaseValues) &&
    hasAllValues(identifierValues) &&
    distributionComplete;

  function getSectionStatus(
    values: string[],
    options?: { blocked?: boolean },
  ): SectionState {
    if (options?.blocked && !hasAnyValues(values)) {
      return "BLOCKED";
    }

    const filledCount = values.filter((value) => hasValue(value)).length;

    if (filledCount === 0) {
      return "INCOMPLETE";
    }

    if (filledCount === values.length) {
      return "COMPLETE";
    }

    return "IN PROGRESS";
  }

  const sectionStatus = {
    core: getSectionStatus(coreValues),
    ownership: getSectionStatus(ownershipValues),
    release: getSectionStatus(releaseValues, {
      blocked: !criticalSectionsComplete,
    }),
    identifiers: getSectionStatus(identifierValues, {
      blocked: !criticalSectionsComplete,
    }),
    distribution: distributionComplete
      ? ("COMPLETE" as const)
      : getSectionStatus(distributionStatusValues, {
          blocked: !criticalSectionsComplete,
        }),
  };

  const ownershipMissing = !hasAnyValues(ownershipValues);
  const identifiersMissing = sectionStatus.identifiers !== "COMPLETE";
  const releaseDataMissing = sectionStatus.release !== "COMPLETE";
  const canInitializeRecord = criticalSectionsComplete && !processing;
  const validationMessage = allSectionsComplete
    ? "Record structure validated. Ready for export and submission."
    : null;
  const splitSheetSourceFormData = dossier
    ? getRecordFormData(dossier)
    : formData;
  const splitSheetValidationSource = dossier
    ? "compiled-dossier"
    : "form-fallback";
  const splitSheetArtifactRecord: ArtifactRecord = {
    trackTitle: splitSheetSourceFormData.trackTitle,
    artistName: splitSheetSourceFormData.artistName,
    songwriters: splitStructuredValues(splitSheetSourceFormData.songwriters),
    producers: splitStructuredValues(splitSheetSourceFormData.producers),
    ownershipSplit: splitSheetSourceFormData.ownershipSplit,
    releaseDate: splitSheetSourceFormData.releaseDate,
    genre: splitSheetSourceFormData.genre,
    explicit: splitSheetSourceFormData.explicit,
    isrc: splitSheetSourceFormData.isrc,
    upc: splitSheetSourceFormData.upc,
    platforms: splitStructuredValues(splitSheetSourceFormData.platforms),
    notes: splitSheetSourceFormData.notes,
  };
  const splitSheetOwnershipTotal = parseOwnershipTotal(
    splitSheetArtifactRecord.ownershipSplit,
  );
  const splitSheetOwnershipValidation = {
    songwritersPresent: splitSheetArtifactRecord.songwriters.length > 0,
    producersPresent: splitSheetArtifactRecord.producers.length > 0,
    splitPresent: hasValue(splitSheetArtifactRecord.ownershipSplit),
    splitTotalValid: splitSheetOwnershipTotal === 100,
  };
  function deriveRecordState(recordState: {
    sectionStatus: Record<SectionId, SectionState>;
    splitSheetValidation: typeof splitSheetOwnershipValidation;
    splitSheetMissingFields: string[];
    distributionMissingFields: string[];
    splitSheetSource: "compiled-dossier" | "form-fallback";
    distributionGenerated: boolean;
    registrationGenerated: boolean;
    paid: boolean;
    formData: RecordFormData;
  }): DerivedRecordState {
    const ownershipReady = recordState.sectionStatus.ownership === "COMPLETE";
    const releaseDataReady = recordState.sectionStatus.release === "COMPLETE";
    const identifiersReady =
      recordState.sectionStatus.identifiers === "COMPLETE";
    const ownershipFieldsPresent =
      recordState.splitSheetValidation.songwritersPresent &&
      recordState.splitSheetValidation.producersPresent &&
      recordState.splitSheetValidation.splitPresent;
    const ownershipSplitValid =
      !recordState.splitSheetValidation.splitPresent ||
      recordState.splitSheetValidation.splitTotalValid;
    const splitSheetReady = recordState.splitSheetMissingFields.length === 0;
    const distributionComplete =
      recordState.distributionMissingFields.length === 0;
    const distributionReady = distributionComplete;
    const registrationReady =
      recordState.sectionStatus.core === "COMPLETE" && ownershipReady;

    const blockedReasonMap = {
      splitSheet: splitSheetReady
        ? null
        : `SYSTEM BLOCK: ${recordState.splitSheetMissingFields.join(", ").toUpperCase()}.`,
      distribution: distributionReady
        ? null
        : `SYSTEM BLOCK: DISTRIBUTION DATA INCOMPLETE (${recordState.distributionMissingFields.join(", ").toUpperCase()}).`,
      registration: registrationReady
        ? null
        : "SYSTEM BLOCK: CORE RECORD AND OWNERSHIP REQUIRED.",
    };

    const blockedReasons = [
      blockedReasonMap.splitSheet,
      blockedReasonMap.distribution,
      blockedReasonMap.registration,
    ].filter((reason): reason is string => Boolean(reason));

    const warningItems: SystemWarningItem[] = [
      !ownershipReady
        ? {
            id: "ownership-warning",
            text: [
              "SYSTEM WARNING:",
              "Ownership data missing.",
              "",
              "REQUIRED:",
              "- Songwriter names",
              "- Producer credits",
              "- Ownership split percentages (must total 100%)",
              "",
              "Without this, revenue cannot be assigned correctly.",
            ].join("\n"),
            fixLabel: "OPEN OWNERSHIP",
            fixView: "ownership",
          }
        : null,
      !identifiersReady
        ? {
            id: "identifiers-warning",
            text: [
              "SYSTEM WARNING:",
              "Identifiers not assigned.",
              "",
              "REQUIRED:",
              "- ISRC (track identifier)",
              "- UPC (release identifier)",
              "",
              "Without these, distribution platforms cannot track or report your release.",
            ].join("\n"),
            fixLabel: "OPEN IDENTIFIERS",
            fixView: "identifiers",
          }
        : null,
      !releaseDataReady
        ? {
            id: "release-warning",
            text: [
              "SYSTEM WARNING:",
              "Release data incomplete.",
              "",
              "REQUIRED:",
              "- Release date",
              "- Genre classification",
              "",
              "This affects how your release is categorized and discovered.",
            ].join("\n"),
            fixLabel: "OPEN RELEASE DATA",
            fixView: "release",
          }
        : null,
    ].filter((warning): warning is SystemWarningItem => Boolean(warning));

    const warnings = warningItems.map((warning) => warning.text);

    const completedSectionCount = (
      Object.values(recordState.sectionStatus) as SectionState[]
    ).filter((status) => status === "COMPLETE").length;
    const completionPercent = Math.round(
      (completedSectionCount / modules.length) * 100,
    );

    const nextStep = !(recordState.sectionStatus.core === "COMPLETE")
      ? {
          file: "PROJECT CORE",
          view: "core" as const,
          directive: "Complete Project Core to continue the release chain.",
        }
      : !ownershipReady
        ? {
            file: "OWNERSHIP",
            view: "ownership" as const,
            directive: "Complete Ownership to continue the release chain.",
          }
        : !releaseDataReady
          ? {
              file: "RELEASE DATA",
              view: "release" as const,
              directive: "Complete Release Data to continue the release chain.",
            }
          : !identifiersReady
            ? {
                file: "IDENTIFIERS",
                view: "identifiers" as const,
                directive:
                  "Identifiers required before Distribution Record can be prepared.",
              }
            : !recordState.distributionGenerated
              ? {
                  file: "DISTRIBUTION RECORD",
                  view: "distribution-record" as const,
                  directive:
                    "Prepare Distribution Record after Release Data and Identifiers are complete.",
                }
              : !recordState.registrationGenerated
                ? {
                    file: "REGISTRATION FILE",
                    view: "registration-file" as const,
                    directive:
                      "Ownership required before Registration File can be prepared.",
                  }
                : !recordState.paid
                  ? {
                      file: "VERIFICATION",
                      view: "output-panel" as const,
                      directive: "Complete verification to unlock export.",
                    }
                  : {
                      file: "WORKFLOW CLEAR",
                      view: "output-panel" as const,
                      directive:
                        "Release chain complete. Export or archive the active artifact.",
                    };

    const missingFields = [
      !hasValue(recordState.formData.trackTitle) ? "Track Title" : null,
      !hasValue(recordState.formData.artistName) ? "Artist Name" : null,
      !hasValue(recordState.formData.releaseType) ? "Release Type" : null,
      !hasValue(recordState.formData.songwriters) ? "Songwriters" : null,
      !hasValue(recordState.formData.producers) ? "Producers" : null,
      !hasValue(recordState.formData.ownershipSplit) ? "Ownership Split" : null,
      !hasValue(recordState.formData.releaseDate) ? "Release Date" : null,
      !hasValue(recordState.formData.genre) ? "Genre" : null,
      !hasValue(recordState.formData.isrc) ? "ISRC" : null,
      !hasValue(recordState.formData.upc) ? "UPC" : null,
      !hasValue(recordState.formData.platforms) ? "Platforms" : null,
      !hasValue(recordState.formData.notes) ? "Distribution Notes" : null,
    ].filter(Boolean) as string[];

    const sectionMissingFields = {
      core: [
        !hasValue(recordState.formData.trackTitle) ? "track title" : null,
        !hasValue(recordState.formData.artistName) ? "artist name" : null,
        !hasValue(recordState.formData.releaseType) ? "release type" : null,
      ].filter(Boolean) as string[],
      ownership: [
        !hasValue(recordState.formData.songwriters) ? "songwriters" : null,
        !hasValue(recordState.formData.producers) ? "producers" : null,
        !hasValue(recordState.formData.ownershipSplit)
          ? "ownership split"
          : null,
        ownershipFieldsPresent && !ownershipSplitValid
          ? "ownership split must total 100%"
          : null,
      ].filter(Boolean) as string[],
      release: [
        !hasValue(recordState.formData.releaseDate) ? "release date" : null,
        !hasValue(recordState.formData.genre) ? "genre" : null,
      ].filter(Boolean) as string[],
      identifiers: [
        !hasValue(recordState.formData.isrc) ? "isrc" : null,
        !hasValue(recordState.formData.upc) ? "upc" : null,
      ].filter(Boolean) as string[],
      distribution: recordState.distributionMissingFields,
    } satisfies Record<SectionId, string[]>;

    const recordStatus: RecordState =
      recordState.sectionStatus.core === "COMPLETE" && ownershipReady
        ? recordState.paid
          ? "VERIFIED"
          : "READY FOR VERIFICATION"
        : "INCOMPLETE";

    const health =
      recordState.sectionStatus.core !== "COMPLETE" || !ownershipReady
        ? "critical"
        : blockedReasons.length > 0 || warnings.length > 0
          ? "warning"
          : "stable";

    return {
      completionPercent,
      health,
      nextRequiredFile: nextStep.file,
      nextDirective: nextStep.directive,
      nextRequiredView: nextStep.view,
      warnings,
      warningItems,
      blockedReasons,
      blockedReasonMap,
      missingFields,
      sectionMissingFields,
      splitSheetMissingFields: recordState.splitSheetMissingFields,
      distributionMissingFields: recordState.distributionMissingFields,
      ownershipFieldsPresent,
      ownershipSplitValid,
      ownershipReady,
      releaseDataReady,
      identifiersReady,
      splitSheetReady,
      distributionComplete,
      distributionReady,
      registrationReady,
      recordStatus,
    };
  }

  const splitSheetMissingFields = [
    !splitSheetOwnershipValidation.songwritersPresent ? "songwriters" : null,
    !splitSheetOwnershipValidation.producersPresent ? "producers" : null,
    !splitSheetOwnershipValidation.splitPresent ? "ownership split" : null,
    splitSheetOwnershipValidation.splitPresent &&
    !splitSheetOwnershipValidation.splitTotalValid
      ? "ownership split must total 100%"
      : null,
  ].filter(Boolean) as string[];

  const derivedRecordState = deriveRecordState({
    sectionStatus,
    splitSheetValidation: splitSheetOwnershipValidation,
    splitSheetMissingFields,
    distributionMissingFields,
    splitSheetSource: splitSheetValidationSource,
    distributionGenerated: distributionRecordState.status === "ready",
    registrationGenerated: registrationFileState.status === "ready",
    paid,
    formData,
  });

  const recordStatus = derivedRecordState.recordStatus;
  const canPrepareSplitSheet = derivedRecordState.splitSheetReady;
  const splitSheetBlockedReason =
    derivedRecordState.blockedReasonMap.splitSheet;
  const canPrepareDistributionRecord = derivedRecordState.distributionComplete;
  const canPrepareRegistrationFile = derivedRecordState.registrationReady;
  const systemWarningItems = derivedRecordState.warningItems;
  const systemWarnings = derivedRecordState.warnings;
  const nextRequiredFile = derivedRecordState.nextRequiredFile;
  const nextRequiredAction = derivedRecordState.nextDirective;
  const nextRequiredView = derivedRecordState.nextRequiredView;
  const releaseCompletionPercentage = derivedRecordState.completionPercent;

  const dueTasks = [...tasks]
    .filter((task) => task.dueDate && !task.completed)
    .sort(
      (left, right) =>
        getDaysUntil(left.dueDate ?? "") - getDaysUntil(right.dueDate ?? ""),
    );
  const openTaskCount = tasks.filter((task) => !task.completed).length;
  const nextDueTask = dueTasks[0] ?? null;
  const activeEnvironmentWindows = windowRailItems.filter((item) =>
    isWindowInEnvironment(item.view, activeTopLevelMode),
  );
  const primarySystemWarning = systemWarningItems[0] ?? null;
  const desktopSurfaceWindows = desktopWindows
    .filter((windowRecord) => windowRecord.state !== "closed")
    .sort((left, right) => left.zIndex - right.zIndex);
  const desktopCanvasWindows = desktopSurfaceWindows.filter(
    (windowRecord) => windowRecord.view !== "terminal",
  );
  const terminalWindowRecord =
    desktopWindows.find((windowRecord) => windowRecord.view === "terminal") ??
    null;
  const monitorWindowRecord =
    desktopWindows.find((windowRecord) => windowRecord.view === "monitor") ??
    null;
  const isTerminalWindowOpen = terminalWindowRecord?.state === "open";
  const isTerminalWindowMinimized = terminalWindowRecord?.state === "minimized";
  const isTerminalFocusMode =
    isTerminalWindowOpen && !isTerminalWindowMinimized;
  const focusedDesktopWindow =
    desktopSurfaceWindows.find(
      (windowRecord) => windowRecord.id === focusedWindowId,
    ) ?? null;
  const focusedWindowView = focusedDesktopWindow?.view ?? null;
  const directiveTaskItems = tasks.map((task) => ({
    id: task.id,
    title: task.title,
    dueDate: task.dueDate,
    completed: task.completed,
    daysUntilDue: task.dueDate ? getDaysUntil(task.dueDate) : null,
  }));
  const directiveTaskState = {
    tasks: directiveTaskItems,
    dueTasks: directiveTaskItems.filter(
      (task) => task.dueDate && !task.completed,
    ),
    overdueTasks: directiveTaskItems.filter(
      (task) => task.dueDate && !task.completed && (task.daysUntilDue ?? 0) < 0,
    ),
    urgentTasks: directiveTaskItems.filter(
      (task) =>
        task.dueDate &&
        !task.completed &&
        (task.daysUntilDue ?? Number.POSITIVE_INFINITY) >= 0 &&
        (task.daysUntilDue ?? Number.POSITIVE_INFINITY) <= 2,
    ),
  } satisfies SystemDirectiveTaskState;
  const systemDirectiveState = getSystemDirective(
    derivedRecordState,
    {
      activeWorkspaceView,
      focusedWindowView,
      artifactStates: [
        {
          view: "split-sheet",
          label: "SPLIT SHEET",
          ready: splitSheetState.status === "ready",
          blockedReason: derivedRecordState.blockedReasonMap.splitSheet,
        },
        {
          view: "distribution-record",
          label: "DISTRIBUTION RECORD",
          ready: distributionRecordState.status === "ready",
          blockedReason: derivedRecordState.blockedReasonMap.distribution,
        },
        {
          view: "registration-file",
          label: "REGISTRATION FILE",
          ready: registrationFileState.status === "ready",
          blockedReason: derivedRecordState.blockedReasonMap.registration,
        },
      ],
    },
    directiveTaskState,
  );
  const secondaryDirectiveAction =
    systemDirectiveState.secondaryActions[0] ?? null;
  const systemDirective = systemDirectiveState.directiveBody;
  const isDirectiveDominant = systemDirectiveState.severity === "blocked";
  const isWorkingDominant = !isDirectiveDominant && Boolean(focusedWindowId);
  const sessionStateLabel =
    systemDirectiveState.severity === "blocked"
      ? "BLOCKED"
      : systemDirectiveState.severity === "ready"
        ? "READY"
        : systemDirectiveState.severity === "warning"
          ? "WARNING"
          : "STABLE";
  const directiveMissingFieldLines = [
    ...Object.entries(derivedRecordState.sectionMissingFields).flatMap(
      ([section, fields]) =>
        fields.length > 0
          ? [`${section.toUpperCase()}: ${fields.join(", ").toUpperCase()}`]
          : [],
    ),
    ...derivedRecordState.blockedReasons,
  ].slice(0, 6);
  const desktopStateTone =
    systemDirectiveState.severity === "blocked"
      ? "blocked"
      : systemDirectiveState.severity === "ready"
        ? "ready"
        : "neutral";
  const projectStatusLabel =
    systemDirectiveState.severity === "blocked"
      ? "BLOCKED"
      : systemDirectiveState.severity === "ready"
        ? "VERIFIED"
        : "IN PROGRESS";
  const explorerRailGroups: Array<{
    title: string;
    entries: Array<{ view: WorkspaceView; label: string }>;
  }> = [
    {
      title: "WORKSPACE",
      entries: [
        { view: "dashboard-overview", label: "System Overview" },
        { view: "core", label: "Project Core" },
        { view: "ownership", label: "Ownership" },
        { view: "release", label: "Release Data" },
        { view: "identifiers", label: "Identifiers" },
        { view: "distribution", label: "Distribution" },
      ],
    },
    {
      title: "ARTIFACTS",
      entries: [
        { view: "split-sheet", label: "Split Sheet" },
        { view: "distribution-record", label: "Distribution Record" },
        { view: "registration-file", label: "Registration" },
        { view: "output-panel", label: "Dossier Output" },
      ],
    },
    {
      title: "UTILITIES",
      entries: [
        { view: "tasks", label: "Tasks" },
        { view: "vault", label: "Archive" },
      ],
    },
  ];
  const openDesktopWindowViews = useMemo(
    () =>
      new Set(
        desktopWindows
          .filter((windowRecord) => windowRecord.state === "open")
          .map((windowRecord) => windowRecord.view),
      ),
    [desktopWindows],
  );
  const rvrTaskbarWindows = useMemo(
    () =>
      desktopWindows
        .filter((windowRecord) => windowRecord.view !== "monitor")
        .sort((left, right) => left.zIndex - right.zIndex),
    [desktopWindows],
  );
  const rvrLauncherApps: Array<{
    id: LauncherAppTarget;
    label: string;
    tag: "WORKSPACE" | "ARTIFACT" | "UTILITY";
  }> = [
    { id: "core", label: "PROJECT CORE", tag: "WORKSPACE" },
    { id: "ownership", label: "OWNERSHIP", tag: "WORKSPACE" },
    { id: "release", label: "RELEASE DATA", tag: "WORKSPACE" },
    { id: "identifiers", label: "IDENTIFIERS", tag: "WORKSPACE" },
    { id: "distribution", label: "DISTRIBUTION", tag: "WORKSPACE" },
    { id: "split-sheet", label: "SPLIT SHEET", tag: "ARTIFACT" },
    {
      id: "distribution-record",
      label: "DISTRIBUTION RECORD",
      tag: "ARTIFACT",
    },
    {
      id: "registration-file",
      label: "REGISTRATION FILE",
      tag: "ARTIFACT",
    },
    { id: "output-panel", label: "DOSSIER OUTPUT", tag: "ARTIFACT" },
    { id: "tasks", label: "TASKS", tag: "UTILITY" },
    { id: "vault", label: "ARCHIVE", tag: "UTILITY" },
    { id: "terminal", label: "TERMINAL", tag: "UTILITY" },
  ];
  const desktopIconStateMap = useMemo<
    Record<WorkspaceView, DesktopResponsiveState>
  >(
    () => ({
      "dashboard-overview": openDesktopWindowViews.has("dashboard-overview")
        ? "active"
        : systemDirectiveState.severity === "blocked"
          ? "blocked"
          : systemDirectiveState.nextAvailableArtifact
            ? "ready"
            : "idle",
      core: openDesktopWindowViews.has("core")
        ? "active"
        : sectionStatus.core === "COMPLETE"
          ? "ready"
          : derivedRecordState.sectionMissingFields.core.length > 0
            ? "blocked"
            : "idle",
      ownership: openDesktopWindowViews.has("ownership")
        ? "active"
        : derivedRecordState.ownershipReady
          ? "ready"
          : derivedRecordState.sectionMissingFields.ownership.length > 0
            ? "blocked"
            : "idle",
      release: openDesktopWindowViews.has("release")
        ? "active"
        : derivedRecordState.releaseDataReady
          ? "ready"
          : derivedRecordState.sectionMissingFields.release.length > 0
            ? "blocked"
            : "idle",
      identifiers: openDesktopWindowViews.has("identifiers")
        ? "active"
        : derivedRecordState.identifiersReady
          ? "ready"
          : derivedRecordState.sectionMissingFields.identifiers.length > 0
            ? "blocked"
            : "idle",
      distribution: openDesktopWindowViews.has("distribution")
        ? "active"
        : derivedRecordState.distributionComplete
          ? "ready"
          : derivedRecordState.distributionMissingFields.length > 0
            ? "blocked"
            : "idle",
      "creative-space": "idle",
      tasks: openDesktopWindowViews.has("tasks")
        ? "active"
        : dueTasks.length > 0
          ? "ready"
          : "idle",
      "dossier-record": openDesktopWindowViews.has("dossier-record")
        ? "active"
        : dossier
          ? "ready"
          : "idle",
      "split-sheet": openDesktopWindowViews.has("split-sheet")
        ? "active"
        : splitSheetState.status === "ready" ||
            derivedRecordState.splitSheetReady
          ? "ready"
          : "blocked",
      "distribution-record": openDesktopWindowViews.has("distribution-record")
        ? "active"
        : distributionRecordState.status === "ready" ||
            canPrepareDistributionRecord
          ? "ready"
          : "blocked",
      "registration-file": openDesktopWindowViews.has("registration-file")
        ? "active"
        : registrationFileState.status === "ready" || canPrepareRegistrationFile
          ? "ready"
          : "blocked",
      "output-panel": openDesktopWindowViews.has("output-panel")
        ? "active"
        : systemDirectiveState.nextAvailableArtifact
          ? "ready"
          : "idle",
      vault: openDesktopWindowViews.has("vault")
        ? "active"
        : vaultRecords.length > 0
          ? "ready"
          : "idle",
    }),
    [
      canPrepareDistributionRecord,
      canPrepareRegistrationFile,
      derivedRecordState.distributionComplete,
      derivedRecordState.identifiersReady,
      derivedRecordState.ownershipReady,
      derivedRecordState.releaseDataReady,
      derivedRecordState.sectionMissingFields.core.length,
      derivedRecordState.sectionMissingFields.identifiers.length,
      derivedRecordState.sectionMissingFields.ownership.length,
      derivedRecordState.sectionMissingFields.release.length,
      derivedRecordState.splitSheetReady,
      derivedRecordState.distributionMissingFields.length,
      distributionRecordState.status,
      dossier,
      dueTasks.length,
      openDesktopWindowViews,
      registrationFileState.status,
      sectionStatus.core,
      splitSheetState.status,
      systemDirectiveState.nextAvailableArtifact,
      systemDirectiveState.severity,
      vaultRecords.length,
    ],
  );
  const desktopDockStateMap = useMemo<
    Record<DesktopWindowView, DesktopResponsiveState>
  >(
    () => ({
      terminal: openDesktopWindowViews.has("terminal")
        ? "active"
        : systemDirectiveState.primaryAction.actionType === "focus-terminal"
          ? "ready"
          : "idle",
      monitor: openDesktopWindowViews.has("monitor")
        ? "active"
        : systemDirectiveState.nextAvailableArtifact ||
            systemDirectiveState.severity === "blocked"
          ? "ready"
          : "idle",
      vault: openDesktopWindowViews.has("vault")
        ? "active"
        : vaultRecords.length > 0
          ? "ready"
          : "idle",
      tasks: openDesktopWindowViews.has("tasks")
        ? "active"
        : dueTasks.length > 0
          ? "ready"
          : "idle",
      "dashboard-overview": desktopIconStateMap["dashboard-overview"],
      core: desktopIconStateMap.core,
      ownership: desktopIconStateMap.ownership,
      release: desktopIconStateMap.release,
      identifiers: desktopIconStateMap.identifiers,
      distribution: desktopIconStateMap.distribution,
      "creative-space": desktopIconStateMap["creative-space"],
      "dossier-record": desktopIconStateMap["dossier-record"],
      "split-sheet": desktopIconStateMap["split-sheet"],
      "distribution-record": desktopIconStateMap["distribution-record"],
      "registration-file": desktopIconStateMap["registration-file"],
      "output-panel": desktopIconStateMap["output-panel"],
    }),
    [
      desktopIconStateMap,
      dueTasks.length,
      openDesktopWindowViews,
      systemDirectiveState.nextAvailableArtifact,
      systemDirectiveState.primaryAction.actionType,
      systemDirectiveState.severity,
      vaultRecords.length,
    ],
  );
  const terminalSuggestions = getMatchingTerminalCommandSuggestions(
    terminalInput,
    terminalCommandCatalog,
  );
  const topTerminalSuggestion = terminalSuggestions[0] ?? null;
  const activeTerminalSuggestion =
    terminalSuggestionIndex >= 0
      ? (terminalSuggestions[terminalSuggestionIndex] ?? null)
      : null;
  const terminalSystemHint = getTerminalDirectiveHint(systemDirectiveState);
  const showTerminalSystemHint = Boolean(
    terminalSystemHint &&
    terminalInput.trim().length > 0 &&
    !isTerminalTypingActive &&
    terminalSuggestions.length === 0,
  );

  useEffect(() => {
    if (terminalInput.trim().length === 0) {
      setIsTerminalTypingActive(false);
      return;
    }

    setIsTerminalTypingActive(true);
    const timeoutId = window.setTimeout(() => {
      setIsTerminalTypingActive(false);
    }, 480);

    return () => window.clearTimeout(timeoutId);
  }, [terminalInput]);

  useEffect(() => {
    if (terminalSuggestions.length === 0) {
      if (terminalSuggestionIndex !== -1) {
        setTerminalSuggestionIndex(-1);
      }
      return;
    }

    if (terminalSuggestionIndex >= terminalSuggestions.length) {
      setTerminalSuggestionIndex(terminalSuggestions.length - 1);
    }
  }, [terminalSuggestions, terminalSuggestionIndex]);

  useEffect(() => {
    if (import.meta.env.DEV) {
      console.log("distributionComplete check", {
        source: "artifact-record",
        title: distributionArtifactRecord.trackTitle,
        artist: distributionArtifactRecord.artistName,
        releaseDate: distributionArtifactRecord.releaseDate,
        genre: distributionArtifactRecord.genre,
        explicit: distributionArtifactRecord.explicit,
        isrc: distributionArtifactRecord.isrc,
        upc: distributionArtifactRecord.upc,
        platforms: distributionArtifactRecord.platforms,
        notes: distributionArtifactRecord.notes,
        missingFields: distributionMissingFields,
        distributionComplete: derivedRecordState.distributionComplete,
      });
    }
  }, [
    distributionArtifactRecord.trackTitle,
    distributionArtifactRecord.artistName,
    distributionArtifactRecord.releaseDate,
    distributionArtifactRecord.genre,
    distributionArtifactRecord.explicit,
    distributionArtifactRecord.isrc,
    distributionArtifactRecord.upc,
    distributionArtifactRecord.platforms,
    distributionArtifactRecord.notes,
    distributionMissingFields,
    derivedRecordState.distributionComplete,
  ]);

  useEffect(() => {
    console.debug("[dossier/split-sheet-validation]", {
      source: splitSheetValidationSource,
      isReady: canPrepareSplitSheet,
      missingFields: splitSheetMissingFields,
      ownershipValues: {
        songwriters: splitSheetArtifactRecord.songwriters,
        producers: splitSheetArtifactRecord.producers,
        ownershipSplit: splitSheetArtifactRecord.ownershipSplit,
        ownershipTotal: splitSheetOwnershipTotal,
      },
    });
  }, [
    splitSheetValidationSource,
    canPrepareSplitSheet,
    splitSheetMissingFields,
    splitSheetArtifactRecord.songwriters,
    splitSheetArtifactRecord.producers,
    splitSheetArtifactRecord.ownershipSplit,
    splitSheetOwnershipTotal,
  ]);

  useEffect(() => {
    console.debug("[dossier/derived-state] app-load", {
      source: splitSheetValidationSource,
      derivedRecordState,
    });
  }, []);

  const explorerGroups: Array<{
    label: string;
    glyph: string;
    railTarget: WorkspaceView;
    items: Array<{ id: WorkspaceView; label: string }>;
  }> = [
    {
      label: "CREATIVE SPACE",
      glyph: "[●]",
      railTarget: "creative-space",
      items: [
        { id: "creative-space", label: "Workspace Root" },
        { id: "core", label: "Project Core" },
        { id: "ownership", label: "Ownership" },
        { id: "release", label: "Release Data" },
        { id: "identifiers", label: "Identifiers" },
        { id: "distribution", label: "Distribution" },
      ],
    },
    {
      label: "DOSSIERS",
      glyph: "[■]",
      railTarget: "dossier-record",
      items: [{ id: "dossier-record", label: "Compiled Record" }],
    },
    {
      label: "SPLIT SHEETS",
      glyph: "[▲]",
      railTarget: "split-sheet",
      items: [{ id: "split-sheet", label: "Current Split Sheet" }],
    },
    {
      label: "DISTRIBUTION RECORDS",
      glyph: "[◆]",
      railTarget: "distribution-record",
      items: [
        { id: "distribution-record", label: "Current Distribution Record" },
      ],
    },
    {
      label: "REGISTRATION FILES",
      glyph: "[✱]",
      railTarget: "registration-file",
      items: [{ id: "registration-file", label: "Current Registration File" }],
    },
    {
      label: "VAULT",
      glyph: "[▣]",
      railTarget: "vault",
      items: [{ id: "vault", label: "Local Vault" }],
    },
  ];

  function isSectionView(view: WorkspaceView): view is SectionId {
    return [
      "core",
      "ownership",
      "release",
      "identifiers",
      "distribution",
    ].includes(view);
  }

  function getModeForWorkspaceView(view: WorkspaceView): TopLevelMode {
    switch (view) {
      case "dashboard-overview":
        return "dashboard";
      case "tasks":
        return "workspace";
      case "dossier-record":
        return "dossier";
      case "split-sheet":
      case "distribution-record":
      case "registration-file":
      case "output-panel":
        return "output";
      case "vault":
        return "archive";
      default:
        return "workspace";
    }
  }

  function isOverviewWindowView(view: DesktopWindowView) {
    return view === "dashboard-overview";
  }

  function isUtilityWindowView(view: DesktopWindowView) {
    return (
      view === "tasks" ||
      view === "vault" ||
      view === "terminal" ||
      view === "monitor"
    );
  }

  function isWorkWindowView(view: DesktopWindowView) {
    return !isOverviewWindowView(view) && !isUtilityWindowView(view);
  }

  function applyFocusPresetToWindows(
    windows: DesktopWindowRecord[],
    targetView: DesktopWindowView,
    targetWindowId: string,
    preset: FocusPreset,
    source: WindowOpenSource,
  ): DesktopWindowRecord[] {
    return windows.map((windowRecord) => {
      if (windowRecord.id === targetWindowId) {
        return windowRecord;
      }

      if (preset === "overview-mode") {
        return isOverviewWindowView(windowRecord.view)
          ? {
              ...windowRecord,
              state: "open" as WindowLifecycleState,
            }
          : {
              ...windowRecord,
              state: (windowRecord.state === "closed"
                ? "closed"
                : "minimized") as WindowLifecycleState,
            };
      }

      if (preset === "blocked-guidance-mode" || preset === "active-work-mode") {
        if (isOverviewWindowView(windowRecord.view)) {
          return {
            ...windowRecord,
            state: "minimized" as WindowLifecycleState,
          };
        }

        if (isWorkWindowView(windowRecord.view)) {
          return {
            ...windowRecord,
            state: (windowRecord.state === "closed"
              ? "closed"
              : "minimized") as WindowLifecycleState,
          };
        }

        if (windowRecord.view === "monitor") {
          if (!manualMonitorOpenRef.current) {
            return {
              ...windowRecord,
              state: "minimized" as WindowLifecycleState,
            };
          }

          return windowRecord;
        }

        if (windowRecord.view === "tasks" || windowRecord.view === "vault") {
          return {
            ...windowRecord,
            state: (windowRecord.state === "closed"
              ? "closed"
              : "minimized") as WindowLifecycleState,
          };
        }

        return windowRecord;
      }

      if (preset === "utility-mode") {
        if (windowRecord.view === "monitor") {
          if (source !== "user" && !manualMonitorOpenRef.current) {
            return {
              ...windowRecord,
              state: "minimized" as WindowLifecycleState,
            };
          }
        }

        return windowRecord;
      }

      return windowRecord;
    });
  }

  function getFocusPresetForWindow(
    view: DesktopWindowView,
    source: WindowOpenSource,
  ): FocusPreset {
    if (isOverviewWindowView(view)) {
      return "overview-mode";
    }

    if (isUtilityWindowView(view)) {
      return "utility-mode";
    }

    if (source === "directive" && systemDirectiveState.severity === "blocked") {
      return "blocked-guidance-mode";
    }

    return "active-work-mode";
  }

  function syncFocusedWorkspaceView(view: DesktopWindowView) {
    if (view === "terminal" || view === "monitor") {
      return;
    }

    const normalizedView = normalizeWorkspaceView(view);

    if (isSectionView(normalizedView)) {
      setOpenSection(normalizedView);
    }

    if (
      normalizedView === "dashboard-overview" ||
      isSectionView(normalizedView)
    ) {
      setLastWorkingView(normalizedView);
    }

    setActiveWorkspaceView(normalizedView);
    setActiveTopLevelMode(getModeForWorkspaceView(normalizedView));
  }

  function focusDesktopWindow(windowId: string) {
    const targetWindow = desktopWindows.find(
      (windowRecord) => windowRecord.id === windowId,
    );
    if (!targetWindow || targetWindow.state !== "open") {
      return;
    }

    setDesktopWindows((current) => {
      const nextZIndex =
        current.reduce(
          (highest, windowRecord) => Math.max(highest, windowRecord.zIndex),
          1,
        ) + 1;

      return current.map((windowRecord) =>
        windowRecord.id === windowId
          ? {
              ...windowRecord,
              zIndex: nextZIndex,
            }
          : windowRecord,
      );
    });
    setFocusedWindowId(windowId);
    syncFocusedWorkspaceView(targetWindow.view);
    if (isOverviewWindowView(targetWindow.view)) {
      setFocusPreset("overview-mode");
      return;
    }

    if (isUtilityWindowView(targetWindow.view)) {
      setFocusPreset("utility-mode");
      return;
    }

    setPrimaryWorkWindowId(windowId);
    setFocusPreset(
      systemDirectiveState.severity === "blocked"
        ? "blocked-guidance-mode"
        : "active-work-mode",
    );
  }

  function openDesktopWindow(
    view: DesktopWindowView,
    options?: {
      source?: WindowOpenSource;
      preset?: FocusPreset;
    },
  ) {
    const source = options?.source ?? "user";
    const preset = options?.preset ?? getFocusPresetForWindow(view, source);
    const windowId = getDesktopWindowId(view);

    if (view === "monitor") {
      manualMonitorOpenRef.current = source === "user";
    }

    setDesktopWindows((current) => {
      const nextZIndex =
        current.reduce(
          (highest, windowRecord) => Math.max(highest, windowRecord.zIndex),
          1,
        ) + 1;
      const existingWindow = current.find(
        (windowRecord) => windowRecord.id === windowId,
      );

      if (existingWindow) {
        const nextWindows = current.map((windowRecord) =>
          windowRecord.id === windowId
            ? {
                ...windowRecord,
                state: "open" as WindowLifecycleState,
                zIndex: nextZIndex,
              }
            : windowRecord,
        );

        return applyFocusPresetToWindows(
          nextWindows,
          view,
          windowId,
          preset,
          source,
        );
      }

      const openWindowCount = current.filter(
        (windowRecord) => windowRecord.state === "open",
      ).length;
      const nextWindows = [
        ...current,
        createDesktopWindowRecord(view, nextZIndex, openWindowCount),
      ];

      return applyFocusPresetToWindows(
        nextWindows,
        view,
        windowId,
        preset,
        source,
      );
    });

    setFocusedWindowId(windowId);
    syncFocusedWorkspaceView(view);
    setFocusPreset(preset);
    if (isWorkWindowView(view)) {
      setPrimaryWorkWindowId(windowId);
    }
  }

  function minimizeDesktopWindow(windowId: string) {
    setDesktopWindows((current) =>
      current.map((windowRecord) =>
        windowRecord.id === windowId
          ? {
              ...windowRecord,
              state: "minimized",
            }
          : windowRecord,
      ),
    );
  }

  function closeDesktopWindow(windowId: string) {
    setDesktopWindows((current) =>
      current.map((windowRecord) =>
        windowRecord.id === windowId
          ? {
              ...windowRecord,
              state: "closed",
            }
          : windowRecord,
      ),
    );
  }

  function toggleDesktopWindowExpand(windowId: string) {
    setDesktopWindows((current) =>
      current.map((windowRecord) => {
        if (windowRecord.id !== windowId) {
          return windowRecord;
        }

        if (windowRecord.isExpanded) {
          return {
            ...windowRecord,
            isExpanded: false,
            frame:
              windowRecord.restoreFrame ??
              getDefaultWindowFrame(windowRecord.view),
            restoreFrame: null,
          };
        }

        return {
          ...windowRecord,
          isExpanded: true,
          restoreFrame: windowRecord.frame,
        };
      }),
    );
  }

  function handleWindowTitlePointerDown(
    windowRecord: DesktopWindowRecord,
    event: ReactPointerEvent<HTMLDivElement>,
  ) {
    if (event.button !== 0) {
      return;
    }

    const eventTarget = event.target;
    if (eventTarget instanceof HTMLElement && eventTarget.closest("button")) {
      return;
    }

    if (windowRecord.isExpanded || windowRecord.state !== "open") {
      focusDesktopWindow(windowRecord.id);
      return;
    }

    focusDesktopWindow(windowRecord.id);
    dragStateRef.current = {
      windowId: windowRecord.id,
      startX: event.clientX,
      startY: event.clientY,
      originFrame: windowRecord.frame,
    };
    dragPointerRef.current = { x: event.clientX, y: event.clientY };
    setDraggingWindowId(windowRecord.id);
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function handleWindowResizePointerDown(
    windowRecord: DesktopWindowRecord,
    direction: WindowResizeDirection,
    event: ReactPointerEvent<HTMLDivElement>,
  ) {
    if (
      event.button !== 0 ||
      windowRecord.isExpanded ||
      windowRecord.state !== "open"
    ) {
      return;
    }

    const minFrame = getWindowMinFrame(windowRecord.view);
    focusDesktopWindow(windowRecord.id);
    resizeStateRef.current = {
      windowId: windowRecord.id,
      direction,
      startX: event.clientX,
      startY: event.clientY,
      originFrame: windowRecord.frame,
      minWidth: minFrame.width,
      minHeight: minFrame.height,
    };
    resizePointerRef.current = { x: event.clientX, y: event.clientY };
    setResizingWindowId(windowRecord.id);
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
  }

  useEffect(() => {
    if (!draggingWindowId) {
      return;
    }

    function handlePointerMove(event: PointerEvent) {
      dragPointerRef.current = {
        x: event.clientX,
        y: event.clientY,
      };

      if (dragRafRef.current !== null) {
        return;
      }

      dragRafRef.current = window.requestAnimationFrame(() => {
        dragRafRef.current = null;
        const dragState = dragStateRef.current;
        const pointer = dragPointerRef.current;

        if (!dragState || !pointer) {
          return;
        }

        const deltaX = pointer.x - dragState.startX;
        const deltaY = pointer.y - dragState.startY;
        const nextFrame = {
          ...dragState.originFrame,
          x: dragState.originFrame.x + deltaX,
          y: dragState.originFrame.y + deltaY,
        };
        const { width: desktopWidth, height: desktopHeight } =
          getDesktopViewport();
        const clampedFrame = clampDraggedFrame(
          nextFrame,
          desktopWidth,
          desktopHeight,
        );

        setDesktopWindows((current) =>
          current.map((windowRecord) =>
            windowRecord.id === dragState.windowId
              ? {
                  ...windowRecord,
                  frame: clampedFrame,
                }
              : windowRecord,
          ),
        );
      });
    }

    function handlePointerUp() {
      setDraggingWindowId(null);
      dragStateRef.current = null;
      dragPointerRef.current = null;

      if (dragRafRef.current !== null) {
        window.cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = null;
      }
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);

      if (dragRafRef.current !== null) {
        window.cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = null;
      }
    };
  }, [draggingWindowId]);

  useEffect(() => {
    if (!resizingWindowId) {
      return;
    }

    function handlePointerMove(event: PointerEvent) {
      resizePointerRef.current = {
        x: event.clientX,
        y: event.clientY,
      };

      if (resizeRafRef.current !== null) {
        return;
      }

      resizeRafRef.current = window.requestAnimationFrame(() => {
        resizeRafRef.current = null;
        const resizeState = resizeStateRef.current;
        const pointer = resizePointerRef.current;

        if (!resizeState || !pointer) {
          return;
        }

        const deltaX = pointer.x - resizeState.startX;
        const deltaY = pointer.y - resizeState.startY;
        const { width: desktopWidth, height: desktopHeight } =
          getDesktopViewport();
        const originFrame = resizeState.originFrame;
        const maxWidth = Math.max(
          resizeState.minWidth,
          desktopWidth - Math.max(0, originFrame.x) - 12,
        );
        const maxHeight = Math.max(
          resizeState.minHeight,
          desktopHeight - Math.max(0, originFrame.y) - 8,
        );

        const nextWidth =
          resizeState.direction === "right" ||
          resizeState.direction === "corner"
            ? Math.round(
                Math.max(
                  resizeState.minWidth,
                  Math.min(maxWidth, originFrame.width + deltaX),
                ),
              )
            : originFrame.width;
        const nextHeight =
          resizeState.direction === "bottom" ||
          resizeState.direction === "corner"
            ? Math.round(
                Math.max(
                  resizeState.minHeight,
                  Math.min(maxHeight, originFrame.height + deltaY),
                ),
              )
            : originFrame.height;

        setDesktopWindows((current) =>
          current.map((windowRecord) =>
            windowRecord.id === resizeState.windowId
              ? {
                  ...windowRecord,
                  frame: {
                    ...windowRecord.frame,
                    width: nextWidth,
                    height: nextHeight,
                  },
                }
              : windowRecord,
          ),
        );
      });
    }

    function handlePointerUp() {
      setResizingWindowId(null);
      resizeStateRef.current = null;
      resizePointerRef.current = null;

      if (resizeRafRef.current !== null) {
        window.cancelAnimationFrame(resizeRafRef.current);
        resizeRafRef.current = null;
      }
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);

      if (resizeRafRef.current !== null) {
        window.cancelAnimationFrame(resizeRafRef.current);
        resizeRafRef.current = null;
      }
    };
  }, [resizingWindowId]);

  function openWorkspaceView(
    view: WorkspaceView,
    options?: {
      source?: WindowOpenSource;
      preset?: FocusPreset;
    },
  ) {
    if (normalizeWorkspaceView(view) === "split-sheet") {
      console.debug("[dossier/derived-state] open-split-sheet", {
        source: splitSheetValidationSource,
        splitSheetReady: derivedRecordState.splitSheetReady,
        splitSheetBlockedReason: derivedRecordState.blockedReasonMap.splitSheet,
      });
    }

    console.debug("[dossier/click] openWorkspaceView", {
      requestedView: view,
      normalizedView: normalizeWorkspaceView(view),
    });
    openDesktopWindow(normalizeWorkspaceView(view), options);
  }

  function handleDesktopIconClick(view: WorkspaceView) {
    console.debug("[dossier/click] desktop icon", { view });
    openWorkspaceView(view, { source: "user" });
  }

  function handleTopLevelModeSelect(mode: TopLevelMode) {
    console.debug("[dossier/click] top nav", { mode });
    setActiveTopLevelMode(mode);

    const modeDefaultView: Record<TopLevelMode, WorkspaceView> = {
      dashboard: "dashboard-overview",
      workspace: "core",
      dossier: "dossier-record",
      output: "output-panel",
      archive: "vault",
    };

    openWorkspaceView(modeDefaultView[mode], { source: "user" });
  }

  function getMissingItemsSummary() {
    const missingItems: string[] = [];

    if (sectionStatus.core !== "COMPLETE") {
      missingItems.push("PROJECT CORE");
    }

    if (sectionStatus.ownership !== "COMPLETE") {
      missingItems.push("OWNERSHIP");
    }

    if (sectionStatus.release !== "COMPLETE") {
      missingItems.push("RELEASE DATA");
    }

    if (sectionStatus.identifiers !== "COMPLETE") {
      missingItems.push("IDENTIFIERS");
    }

    if (sectionStatus.distribution !== "COMPLETE") {
      missingItems.push("DISTRIBUTION");
    }

    return missingItems.length === 0
      ? "NO MISSING SECTIONS. WORKFLOW CLEAR."
      : `MISSING: ${missingItems.join(" / ")}`;
  }

  function getSectionLabel(sectionId: SectionId) {
    return (
      modules.find((module) => module.id === sectionId)?.title ??
      sectionId.toUpperCase()
    );
  }

  function getWorkspaceViewLabel(view: WorkspaceView) {
    if (isSectionView(view)) {
      return getSectionLabel(view);
    }

    switch (view) {
      case "creative-space":
        return "CREATIVE SPACE";
      case "dashboard-overview":
        return "SYSTEM OVERVIEW";
      case "tasks":
        return "TASKS // RELEASE OPERATIONS";
      case "dossier-record":
        return "DOSSIER";
      case "split-sheet":
        return "SPLIT SHEET";
      case "distribution-record":
        return "DISTRIBUTION RECORD";
      case "registration-file":
        return "REGISTRATION FILE";
      case "output-panel":
        return "OUTPUT PANEL";
      case "vault":
        return "ARCHIVE";
      default:
        return "WORKSPACE";
    }
  }

  function resolveWorkspaceTarget(rawTarget: string) {
    const target = rawTarget.toLowerCase().trim();
    const viewMap: Record<string, WorkspaceView> = {
      overview: "dashboard-overview",
      "system overview": "dashboard-overview",
      "project core": "core",
      core: "core",
      tasks: "tasks",
      task: "tasks",
      reminders: "tasks",
      reminder: "tasks",
      ownership: "ownership",
      "release data": "release",
      release: "release",
      identifiers: "identifiers",
      identifier: "identifiers",
      distribution: "distribution",
      split: "split-sheet",
      "split sheet": "split-sheet",
      dossier: "dossier-record",
      "dossier record": "dossier-record",
      output: "output-panel",
      "output panel": "output-panel",
      archive: "vault",
      vault: "vault",
      "distribution record": "distribution-record",
      "registration file": "registration-file",
      verification: "output-panel",
    };

    const view = viewMap[target];
    if (!view) {
      return null;
    }

    return {
      view,
      label: getWorkspaceViewLabel(view),
    };
  }

  function executeOpenView(view: WorkspaceView) {
    openWorkspaceView(view, { source: "user" });
    return `SYSTEM: Opening ${getWorkspaceViewLabel(view)} module...`;
  }

  function executeDirectiveAction(action: DirectiveAction) {
    if (action.actionType === "open-window") {
      if (action.target === "terminal" || action.target === "monitor") {
        openDesktopWindow(action.target, {
          source: "directive",
          preset: "utility-mode",
        });
      } else {
        openWorkspaceView(action.target as WorkspaceView, {
          source: "directive",
          preset:
            systemDirectiveState.severity === "blocked"
              ? "blocked-guidance-mode"
              : "active-work-mode",
        });
      }
      return `SYSTEM: OPENING ${action.label.replace("OPEN ", "")}.`;
    }

    if (action.actionType === "open-utility") {
      if (action.target === "tasks") {
        openWorkspaceView("tasks", {
          source: "directive",
          preset: "utility-mode",
        });
      } else if (action.target === "monitor") {
        openDesktopWindow("monitor", {
          source: "directive",
          preset: "utility-mode",
        });
      } else if (action.target === "terminal") {
        openDesktopWindow("terminal", {
          source: "directive",
          preset: "utility-mode",
        });
      } else {
        openWorkspaceView(action.target as WorkspaceView, {
          source: "directive",
          preset: "utility-mode",
        });
      }

      return `SYSTEM: OPENING ${action.label.replace("OPEN ", "")}.`;
    }

    if (action.actionType === "focus-terminal") {
      openDesktopWindow("terminal", {
        source: "directive",
        preset: "utility-mode",
      });
      return "SYSTEM: TERMINAL FOCUSED.";
    }

    if (action.actionType === "export-artifact") {
      if (action.target === "split-sheet") {
        if (!canPrepareSplitSheet) {
          return (
            splitSheetBlockedReason ??
            getBlockedReasonText("ownership data required")
          );
        }
        openWorkspaceView("split-sheet", {
          source: "directive",
          preset: "active-work-mode",
        });
        exportSplitSheetArtifact();
        return "SYSTEM: EXPORTING SPLIT SHEET.";
      }

      if (action.target === "distribution-record") {
        if (!canPrepareDistributionRecord) {
          return (
            derivedRecordState.blockedReasonMap.distribution ??
            getBlockedReasonText("distribution data incomplete")
          );
        }
        openWorkspaceView("distribution-record", {
          source: "directive",
          preset: "active-work-mode",
        });
        exportDistributionRecordArtifact();
        return "SYSTEM: EXPORTING DISTRIBUTION RECORD.";
      }

      if (action.target === "registration-file") {
        if (!canPrepareRegistrationFile) {
          return (
            derivedRecordState.blockedReasonMap.registration ??
            getBlockedReasonText("core record and ownership required")
          );
        }
        openWorkspaceView("registration-file", {
          source: "directive",
          preset: "active-work-mode",
        });
        exportRegistrationFileArtifact();
        return "SYSTEM: EXPORTING REGISTRATION FILE.";
      }
    }

    if (action.target === "split-sheet") {
      exportSplitSheetArtifact();
    } else if (action.target === "distribution-record") {
      exportDistributionRecordArtifact();
    } else if (action.target === "registration-file") {
      exportRegistrationFileArtifact();
    }

    return `SYSTEM: ${action.label}.`;
  }

  function getDirectiveActionWindowId(action: DirectiveAction) {
    if (action.actionType === "focus-terminal") {
      return getDesktopWindowId("terminal");
    }

    if (action.actionType === "open-utility") {
      if (action.target === "terminal" || action.target === "monitor") {
        return getDesktopWindowId(action.target);
      }

      return getDesktopWindowId(action.target as DesktopWindowView);
    }

    if (action.actionType === "open-window") {
      if (action.target === "terminal" || action.target === "monitor") {
        return getDesktopWindowId(action.target);
      }

      return getDesktopWindowId(action.target as DesktopWindowView);
    }

    if (action.actionType === "export-artifact") {
      return getDesktopWindowId(action.target as DesktopWindowView);
    }

    return null;
  }

  function handleDirectivePanelAction(action: DirectiveAction) {
    const targetWindowId = getDirectiveActionWindowId(action);
    const resultText = executeDirectiveAction(action);
    const isBlockedMessage =
      resultText.startsWith("REASON:") ||
      resultText.toUpperCase().startsWith("SYSTEM BLOCK:") ||
      resultText.toUpperCase().startsWith("SYSTEM: EXPORT BLOCKED");

    if (targetWindowId && !isBlockedMessage) {
      setDirectiveWindowHighlightId(targetWindowId);
    }

    appendTerminalEntries([
      {
        type: isBlockedMessage ? "error" : "system",
        text: isBlockedMessage
          ? toBlockedExportMessage(resultText)
          : resultText,
      },
    ]);
  }

  function executeNextRequiredNavigation() {
    return executeDirectiveAction(systemDirectiveState.primaryAction);

    if (nextRequiredFile === "WORKFLOW CLEAR") {
      return "RELEASE CHAIN CLEAR. NO NEXT FILE REQUIRED.";
    }

    openWorkspaceView(nextRequiredView);
    return [
      `ACTIVE WINDOW SHIFTED TO ${nextRequiredFile}.`,
      `NEXT REQUIRED ACTION: ${systemDirective}`,
    ].join("\n");
  }

  function getSectionIssueReason(sectionId: SectionId, status: SectionState) {
    if (status === "BLOCKED") {
      return "awaiting project core and ownership completion";
    }

    switch (sectionId) {
      case "core": {
        const missingFields = [
          !hasValue(formData.trackTitle) ? "track title" : null,
          !hasValue(formData.artistName) ? "artist name" : null,
          !hasValue(formData.releaseType) ? "release type" : null,
        ].filter(Boolean);
        return `missing ${missingFields.join(", ")}`;
      }
      case "ownership": {
        const missingFields = [
          !hasValue(formData.songwriters) ? "songwriters" : null,
          !hasValue(formData.producers) ? "producers" : null,
          !hasValue(formData.ownershipSplit) ? "ownership split" : null,
        ].filter(Boolean);
        return `missing ${missingFields.join(", ")}`;
      }
      case "release": {
        const missingFields = [
          !hasValue(formData.releaseDate) ? "release date" : null,
          !hasValue(formData.genre) ? "genre" : null,
        ].filter(Boolean);
        return `missing ${missingFields.join(", ")}`;
      }
      case "identifiers": {
        const missingFields = [
          !hasValue(formData.isrc) ? "isrc" : null,
          !hasValue(formData.upc) ? "upc" : null,
        ].filter(Boolean);
        return `missing ${missingFields.join(", ")}`;
      }
      case "distribution": {
        return distributionMissingFields.length === 0
          ? "complete"
          : `missing ${distributionMissingFields.join(", ")}`;
      }
      default:
        return "incomplete";
    }
  }

  function buildHelpText() {
    return [
      "AVAILABLE COMMANDS",
      "HELP",
      "CLEAR",
      "STATUS",
      "NEXT",
      "WHY BLOCKED",
      "TASKS",
      "WHAT'S DUE",
      "ADD TASK [TEXT]",
      "ADD REMINDER [TEXT] /BY [YYYY-MM-DD]",
      "WHAT\'S MISSING",
      "WHAT CAN I EXPORT",
      "-O [OWN|REL|ID|DIS|SPL|REG|T|TAS|ARC]",
      "-E [SPL|DIS|REG]",
      "-C [SPL|DIS]",
      '-A [T|TAS] "TASK TEXT"',
      '-A REM "REMINDER TEXT" [MMDDYYYY]',
      "-T",
      "FULL",
      "EXIT FULL",
      "SEARCH [QUERY]",
      "OPEN PROJECT CORE",
      "OPEN OWNERSHIP",
      "OPEN RELEASE DATA",
      "OPEN IDENTIFIERS",
      "OPEN DISTRIBUTION",
      "OPEN DOSSIER",
      "OPEN OUTPUT",
      "OPEN ARCHIVE",
      "OPEN TASKS",
      "CREATE SPLIT SHEET",
      "EXPORT SPLIT SHEET",
      "EXPORT DISTRIBUTION RECORD",
      "EXPORT REGISTRATION FILE",
      "EXPORT RELEASE",
    ].join("\n");
  }

  function buildStatusText() {
    return [
      `RECORD STATUS: ${recordStatus}`,
      `SYSTEM HEALTH: ${systemDirectiveState.severity.toUpperCase()}`,
      `FORM STATUS: ${formStatus}`,
      `RELEASE COMPLETION: ${derivedRecordState.completionPercent}%`,
      `DIRECTIVE: ${systemDirectiveState.directiveTitle}`,
      `SUMMARY: ${systemDirectiveState.directiveBody}`,
      `NEXT REQUIRED FILE: ${systemDirectiveState.nextRequiredFile}`,
      `NEXT AVAILABLE ARTIFACT: ${systemDirectiveState.nextAvailableArtifact ?? "NONE"}`,
      `PRIMARY ACTION: ${systemDirectiveState.primaryAction.label}`,
      ...modules.map(
        (module) => `${module.title}: ${sectionStatus[module.id]}`,
      ),
    ].join("\n");
  }

  function buildMissingText() {
    if (systemDirectiveState.blockedReason) {
      return [
        systemDirectiveState.directiveTitle,
        systemDirectiveState.directiveBody,
        `BLOCKED REASON: ${systemDirectiveState.blockedReason.toUpperCase()}`,
      ].join("\n");
    }

    if (derivedRecordState.missingFields.length === 0) {
      return "SYSTEM: MISSING: NONE. CURRENT RECORD SATISFIES ALL REQUIRED FIELDS.";
    }

    return [
      `SYSTEM: MISSING: ${derivedRecordState.missingFields.join(", ")}`,
      ...derivedRecordState.blockedReasons,
    ].join("\n");
  }

  function buildNextText() {
    return [
      `DIRECTIVE: ${systemDirectiveState.directiveTitle}`,
      `NEXT REQUIRED FILE: ${systemDirectiveState.nextRequiredFile}`,
      `PRIMARY ACTION: ${systemDirectiveState.primaryAction.label}`,
      `RELEASE COMPLETION: ${releaseCompletionPercentage}%`,
    ].join("\n");
  }

  function buildBlockedText() {
    if (!systemDirectiveState.blockedReason) {
      return "SYSTEM: RELEASE CHAIN IS NOT CURRENTLY BLOCKED.";
    }

    return [
      systemDirectiveState.directiveTitle,
      systemDirectiveState.directiveBody,
      `BLOCKED REASON: ${systemDirectiveState.blockedReason.toUpperCase()}`,
      `NEXT REQUIRED FILE: ${systemDirectiveState.nextRequiredFile}`,
    ].join("\n");
  }

  function buildExportabilityText() {
    return systemDirectiveState.exportReadiness
      .map(
        (artifact) =>
          `${artifact.label}: ${artifact.status} // ${artifact.reason}`,
      )
      .join("\n");
  }

  function buildTasksText(items = tasks) {
    if (items.length === 0) {
      return "NO TASKS IN LOCAL QUEUE.";
    }

    return items
      .map((task) => {
        const dueLabel = task.dueDate ? ` // ${getDueLabel(task.dueDate)}` : "";
        const areaLabel = task.relatedArea
          ? ` // AREA: ${getWorkspaceViewLabel(task.relatedArea)}`
          : "";
        const completionLabel = task.completed ? "COMPLETE" : "OPEN";
        return `[${completionLabel}] ${task.title}${areaLabel}${dueLabel}`;
      })
      .join("\n");
  }

  function buildDueText() {
    if (dueTasks.length === 0) {
      return `DUE SUMMARY: ${systemDirectiveState.dueTasksSummary.toUpperCase()}`;
    }

    return [
      `DUE SUMMARY: ${systemDirectiveState.dueTasksSummary.toUpperCase()}`,
      ...dueTasks.map(
        (task) => `${task.title} // ${getDueLabel(task.dueDate ?? "")}`,
      ),
    ].join("\n");
  }

  function createTask(
    title: string,
    dueDate: string | null,
    relatedArea: WorkspaceView | null,
  ) {
    const normalizedTitle = title.trim();
    if (!normalizedTitle) {
      return null;
    }

    const nextTask = {
      id: createId(),
      title: normalizedTitle,
      dueDate,
      completed: false,
      relatedArea,
    } satisfies TaskItem;

    setTasks((current) => [nextTask, ...current]);
    return nextTask;
  }

  function handleCreateTask() {
    const nextTask = createTask(
      taskInput,
      taskDueDateInput || null,
      taskRelatedAreaInput || null,
    );
    if (!nextTask) {
      return;
    }

    setTaskInput("");
    setTaskDueDateInput("");
    setTaskRelatedAreaInput("");
  }

  function toggleTaskComplete(taskId: string) {
    setTasks((current) =>
      current.map((task) =>
        task.id === taskId
          ? {
              ...task,
              completed: !task.completed,
            }
          : task,
      ),
    );
  }

  function appendTerminalEntries(entries: TerminalEntry[]) {
    setTerminalHistory((current) => [...current, ...entries]);
  }

  function tokenizeTerminalInput(input: string) {
    const tokens: string[] = [];
    let current = "";
    let inQuotes = false;

    for (let index = 0; index < input.length; index += 1) {
      const character = input[index];

      if (character === '"') {
        inQuotes = !inQuotes;
        continue;
      }

      if (/\s/.test(character) && !inQuotes) {
        if (current) {
          tokens.push(current);
          current = "";
        }
        continue;
      }

      current += character;
    }

    if (inQuotes) {
      return { valid: false as const, tokens: [] as string[] };
    }

    if (current) {
      tokens.push(current);
    }

    return { valid: true as const, tokens };
  }

  function toIsoDateFromMMDDYYYY(compactDate: string) {
    if (!/^\d{8}$/.test(compactDate)) {
      return null;
    }

    const month = Number(compactDate.slice(0, 2));
    const day = Number(compactDate.slice(2, 4));
    const year = Number(compactDate.slice(4, 8));

    if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900) {
      return null;
    }

    const iso = `${year.toString().padStart(4, "0")}-${month
      .toString()
      .padStart(2, "0")}-${day.toString().padStart(2, "0")}`;
    const parsedDate = new Date(`${iso}T00:00:00`);

    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.getMonth() + 1 !== month ||
      parsedDate.getDate() !== day ||
      parsedDate.getFullYear() !== year
    ) {
      return null;
    }

    return iso;
  }

  function toBlockedExportMessage(reasonText: string) {
    const normalizedReason = reasonText.trim();

    if (normalizedReason.startsWith("REASON:")) {
      return `SYSTEM: EXPORT BLOCKED\n${normalizedReason}`;
    }

    if (normalizedReason.toUpperCase().startsWith("SYSTEM BLOCK:")) {
      return [
        "SYSTEM: EXPORT BLOCKED",
        `REASON: ${normalizedReason.replace(/^SYSTEM BLOCK:\s*/i, "")}`,
      ].join("\n");
    }

    return ["SYSTEM: EXPORT BLOCKED", `REASON: ${normalizedReason}`].join("\n");
  }

  async function executeStructuredTerminalCommand(rawInput: string) {
    const parsed = tokenizeTerminalInput(rawInput.trim());

    if (!parsed.valid) {
      return {
        type: "error" as const,
        text: "SYSTEM: INVALID COMMAND FORMAT",
      };
    }

    const tokens = parsed.tokens;
    if (tokens.length === 0) {
      return null;
    }

    const verb = tokens[0].toLowerCase();

    if (verb === "-t") {
      if (tokens.length !== 1) {
        return {
          type: "error" as const,
          text: "SYSTEM: INVALID COMMAND FORMAT",
        };
      }

      return {
        type: "system" as const,
        text: buildTasksText(),
      };
    }

    if (!["-o", "-e", "-c", "-a"].includes(verb)) {
      return null;
    }

    if (tokens.length < 2) {
      return {
        type: "error" as const,
        text: "SYSTEM: INVALID COMMAND FORMAT",
      };
    }

    const target = tokens[1].toLowerCase();

    if (verb === "-o") {
      const targetMap: Record<string, WorkspaceView> = {
        own: "ownership",
        rel: "release",
        id: "identifiers",
        dis: "distribution",
        spl: "split-sheet",
        reg: "registration-file",
        t: "tasks",
        tas: "tasks",
        arc: "vault",
      };

      const nextView = targetMap[target];
      if (!nextView || tokens.length !== 2) {
        return {
          type: "error" as const,
          text: "SYSTEM: INVALID COMMAND FORMAT",
        };
      }

      return {
        type: "system" as const,
        text: executeDirectiveAction({
          label: `OPEN ${getWorkspaceViewLabel(nextView)}`,
          actionType: nextView === "tasks" ? "open-utility" : "open-window",
          target: nextView,
        }),
      };
    }

    if (verb === "-e") {
      const targetMap: Record<string, DirectiveActionTarget> = {
        spl: "split-sheet",
        dis: "distribution-record",
        reg: "registration-file",
      };

      const exportTarget = targetMap[target];
      if (!exportTarget || tokens.length !== 2) {
        return {
          type: "error" as const,
          text: "SYSTEM: INVALID COMMAND FORMAT",
        };
      }

      const message = executeDirectiveAction({
        label:
          exportTarget === "split-sheet"
            ? "EXPORT SPLIT SHEET"
            : exportTarget === "distribution-record"
              ? "EXPORT DISTRIBUTION RECORD"
              : "EXPORT REGISTRATION FILE",
        actionType: "export-artifact",
        target: exportTarget,
      });

      const isBlocked =
        message.startsWith("REASON:") ||
        message.toUpperCase().startsWith("SYSTEM BLOCK:");

      if (isBlocked) {
        return {
          type: "error" as const,
          text: toBlockedExportMessage(message),
        };
      }

      return {
        type: "system" as const,
        text: message,
      };
    }

    if (verb === "-c") {
      if (tokens.length !== 2) {
        return {
          type: "error" as const,
          text: "SYSTEM: INVALID COMMAND FORMAT",
        };
      }

      if (target === "spl") {
        openWorkspaceView("split-sheet");
        if (!canPrepareSplitSheet) {
          return {
            type: "error" as const,
            text: toBlockedExportMessage(
              splitSheetBlockedReason ??
                getBlockedReasonText("ownership data required"),
            ),
          };
        }

        await handlePrepareSplitSheet();
        return {
          type: "system" as const,
          text: "SYSTEM: SPLIT SHEET READY",
        };
      }

      if (target === "dis") {
        openWorkspaceView("distribution-record");
        if (!canPrepareDistributionRecord) {
          return {
            type: "error" as const,
            text: toBlockedExportMessage(
              derivedRecordState.blockedReasonMap.distribution ??
                getBlockedReasonText("distribution data incomplete"),
            ),
          };
        }

        await handlePrepareDistributionRecord();
        return {
          type: "system" as const,
          text: "SYSTEM: DISTRIBUTION RECORD READY",
        };
      }

      return {
        type: "error" as const,
        text: "SYSTEM: INVALID COMMAND FORMAT",
      };
    }

    if (verb === "-a") {
      const valueTokens = tokens.slice(2);

      if (target === "t" || target === "tas") {
        const taskTitle = valueTokens.join(" ").trim();
        if (!taskTitle) {
          return {
            type: "error" as const,
            text: "SYSTEM: INVALID COMMAND FORMAT",
          };
        }

        const createdTask = createTask(taskTitle, null, null);
        return createdTask
          ? {
              type: "system" as const,
              text: "SYSTEM: TASK ADDED",
            }
          : {
              type: "error" as const,
              text: "SYSTEM: INVALID COMMAND FORMAT",
            };
      }

      if (target === "rem") {
        if (valueTokens.length === 0) {
          return {
            type: "error" as const,
            text: "SYSTEM: INVALID COMMAND FORMAT",
          };
        }

        const maybeDateToken = valueTokens[valueTokens.length - 1];
        const hasCompactDate = /^\d{8}$/.test(maybeDateToken);
        const titleTokens = hasCompactDate
          ? valueTokens.slice(0, -1)
          : valueTokens;
        const reminderTitle = titleTokens.join(" ").trim();

        if (!reminderTitle) {
          return {
            type: "error" as const,
            text: "SYSTEM: INVALID COMMAND FORMAT",
          };
        }

        const isoDate = hasCompactDate
          ? toIsoDateFromMMDDYYYY(maybeDateToken)
          : null;

        if (hasCompactDate && !isoDate) {
          return {
            type: "error" as const,
            text: "SYSTEM: INVALID COMMAND FORMAT",
          };
        }

        const reminderTask = createTask(reminderTitle, isoDate, null);
        if (!reminderTask) {
          return {
            type: "error" as const,
            text: "SYSTEM: INVALID COMMAND FORMAT",
          };
        }

        return {
          type: "system" as const,
          text: isoDate
            ? "SYSTEM: REMINDER SCHEDULED"
            : "SYSTEM: REMINDER ADDED",
        };
      }

      return {
        type: "error" as const,
        text: "SYSTEM: INVALID COMMAND FORMAT",
      };
    }

    return {
      type: "error" as const,
      text: "SYSTEM: INVALID COMMAND FORMAT",
    };
  }

  async function executeCommand(input: string) {
    const normalized = input.toLowerCase().trim();

    if (!normalized) {
      return {
        type: "error" as const,
        text: "SYSTEM ERROR: COMMAND NOT RECOGNIZED\nType HELP for available commands.",
      };
    }

    if (normalized === "help") {
      return { type: "system" as const, text: buildHelpText() };
    }

    if (normalized === "clear") {
      return {
        type: "system" as const,
        text: "SYSTEM TERMINAL CLEARED.",
        clearHistory: true,
      };
    }

    const structuredResult = await executeStructuredTerminalCommand(input);
    if (structuredResult) {
      return structuredResult;
    }

    if (normalized === "status") {
      return { type: "system" as const, text: buildStatusText() };
    }

    if (normalized === "full") {
      const message = await toggleFullScreen(true);
      return { type: "system" as const, text: message };
    }

    if (normalized === "exit full") {
      const message = await toggleFullScreen(false);
      return { type: "system" as const, text: message };
    }

    if (normalized.startsWith("search ")) {
      const nextQuery = input.slice(7).trim();
      setSearchQuery(nextQuery);
      setIsSearchOverlayOpen(true);
      return {
        type: "system" as const,
        text: nextQuery
          ? `SYSTEM: SEARCH READY // QUERY: ${nextQuery.toUpperCase()}`
          : "SYSTEM: SEARCH READY",
      };
    }

    if (normalized === "next") {
      return {
        type: "system" as const,
        text: `${buildNextText()}\n${executeNextRequiredNavigation()}`,
      };
    }

    if (normalized === "why blocked") {
      return { type: "system" as const, text: buildBlockedText() };
    }

    if (normalized === "export release") {
      const result = await handleExportReleaseArtifacts();
      return {
        type: result.ok ? ("system" as const) : ("error" as const),
        text: result.message,
      };
    }

    if (normalized === "tasks") {
      return { type: "system" as const, text: buildTasksText() };
    }

    if (normalized === "what's due" || normalized === "whats due") {
      return { type: "system" as const, text: buildDueText() };
    }

    if (normalized === "what's missing" || normalized === "whats missing") {
      return { type: "system" as const, text: buildMissingText() };
    }

    if (
      normalized === "what can i export" ||
      normalized === "what can i export?"
    ) {
      return { type: "system" as const, text: buildExportabilityText() };
    }

    if (normalized.startsWith("add task ")) {
      const title = input.slice(9).trim();
      const nextTask = createTask(title, null, null);

      return nextTask
        ? { type: "system" as const, text: `TASK CREATED: ${nextTask.title}` }
        : {
            type: "error" as const,
            text: "SYSTEM ERROR: TASK TITLE REQUIRED.",
          };
    }

    if (normalized.startsWith("add reminder ")) {
      const reminderBody = input.slice(13).trim();
      const splitIndex = reminderBody.toLowerCase().lastIndexOf("/by ");
      if (splitIndex === -1) {
        return {
          type: "error" as const,
          text: "SYSTEM ERROR: USE ADD REMINDER [TEXT] /BY [YYYY-MM-DD].",
        };
      }

      const title = reminderBody.slice(0, splitIndex).trim();
      const dueDate = reminderBody.slice(splitIndex + 4).trim();
      const isValidDate = /^\d{4}-\d{2}-\d{2}$/.test(dueDate);

      if (!title || !isValidDate) {
        return {
          type: "error" as const,
          text: "SYSTEM ERROR: USE ADD REMINDER [TEXT] /BY [YYYY-MM-DD].",
        };
      }

      const nextTask = createTask(title, dueDate, null);
      return nextTask
        ? {
            type: "system" as const,
            text: `REMINDER CREATED: ${nextTask.title} // ${getDueLabel(dueDate)}`,
          }
        : {
            type: "error" as const,
            text: "SYSTEM ERROR: REMINDER TITLE REQUIRED.",
          };
    }

    if (normalized.startsWith("open ")) {
      if (normalized === "open terminal") {
        openDesktopWindow("terminal");
        return {
          type: "system" as const,
          text: "SYSTEM: TERMINAL FOCUSED.",
        };
      }

      if (normalized === "open monitor") {
        openDesktopWindow("monitor");
        return {
          type: "system" as const,
          text: "SYSTEM: MONITOR FOCUSED.",
        };
      }

      const resolvedTarget = resolveWorkspaceTarget(input.slice(5));
      if (!resolvedTarget) {
        return {
          type: "error" as const,
          text: "SYSTEM ERROR: TARGET NOT FOUND.",
        };
      }

      return {
        type: "system" as const,
        text: executeOpenView(resolvedTarget.view),
      };
    }

    if (normalized.startsWith("fix ")) {
      const resolvedTarget = resolveWorkspaceTarget(input.slice(4));
      if (!resolvedTarget) {
        return {
          type: "error" as const,
          text: "SYSTEM ERROR: FIX TARGET NOT FOUND.",
        };
      }

      return {
        type: "system" as const,
        text: [
          `FIX ROUTE CONFIRMED.`,
          executeOpenView(resolvedTarget.view),
        ].join("\n"),
      };
    }

    if (normalized === "create split sheet") {
      openWorkspaceView("split-sheet");
      if (!canPrepareSplitSheet) {
        return {
          type: "error" as const,
          text: `SYSTEM: Unable to create split sheet.\n${getBlockedReasonText("ownership data required")}`,
        };
      }

      await handlePrepareSplitSheet();
      return {
        type: "system" as const,
        text: "SYSTEM: Split sheet generated.\nSYSTEM: Opening Split Sheet module...",
      };
    }

    if (normalized === "export split sheet") {
      openWorkspaceView("split-sheet");
      const result = await handleTerminalArtifactExport("split-sheet");
      return {
        type: result.ok ? ("system" as const) : ("error" as const),
        text: result.message,
      };
    }

    if (normalized === "export distribution record") {
      openWorkspaceView("distribution-record");
      const result = await handleTerminalArtifactExport("distribution-record");
      return {
        type: result.ok ? ("system" as const) : ("error" as const),
        text: result.message,
      };
    }

    if (normalized === "export registration file") {
      openWorkspaceView("registration-file");
      const result = await handleTerminalArtifactExport("registration-file");
      return {
        type: result.ok ? ("system" as const) : ("error" as const),
        text: result.message,
      };
    }

    return {
      type: "error" as const,
      text: "SYSTEM ERROR: COMMAND NOT RECOGNIZED\nType HELP for available commands.",
    };
  }

  function resetWorkspaceDesktopBoot() {
    const overviewWindowId = getDesktopWindowId("dashboard-overview");
    manualMonitorOpenRef.current = false;

    // Enforce a true clean boot: only System Overview starts open and focused.
    setDesktopWindows((current) => {
      const existingOverview = current.find(
        (windowRecord) => windowRecord.id === overviewWindowId,
      );

      if (existingOverview) {
        return [
          {
            ...existingOverview,
            state: "open",
            zIndex: 2,
            isExpanded: false,
            restoreFrame: null,
          },
        ];
      }

      return [createDesktopWindowRecord("dashboard-overview", 2, 0)];
    });

    setFocusedWindowId(overviewWindowId);
    setActiveWorkspaceView("dashboard-overview");
    setActiveTopLevelMode("dashboard");
    setIsSystemBrainOpen(false);
    setIsTerminalOpen(false);
    setIsTerminalMinimized(false);
    setIsTerminalExpanded(false);
    setPrimaryWorkWindowId(null);
    setFocusPreset("overview-mode");
  }

  useEffect(() => {
    if (!hasEnteredDesktop || !activeProjectId) {
      return;
    }

    if (projectHydrationNonce === 0) {
      return;
    }

    resetWorkspaceDesktopBoot();
    autoOpenedProjectWindowRef.current = null;
  }, [hasEnteredDesktop, activeProjectId, projectHydrationNonce]);

  useEffect(() => {
    if (!hasEnteredDesktop || !activeProjectId) {
      return;
    }

    if (autoOpenedProjectWindowRef.current === activeProjectId) {
      return;
    }
    autoOpenedProjectWindowRef.current = activeProjectId;
    appendTerminalEntries([
      {
        type: "system",
        text: `SYSTEM: PROJECT LOAD READY // OVERVIEW ACTIVE // NEXT REQUIRED: ${getWorkspaceViewLabel(nextRequiredView).toUpperCase()}`,
      },
    ]);
  }, [
    activeProjectId,
    hasEnteredDesktop,
    nextRequiredView,
    projectHydrationNonce,
  ]);

  useEffect(() => {
    if (!activeProjectId || projectHydrationNonce === 0) {
      return;
    }

    const intent = pendingWorkspaceIntentRef.current;
    if (!intent || intent.projectId !== activeProjectId) {
      return;
    }

    pendingWorkspaceIntentRef.current = null;
    if (intent.trackId) {
      handleActiveTrackSelect(intent.trackId);
    }
    openWorkspaceView(intent.view);
  }, [activeProjectId, projectHydrationNonce]);

  useEffect(() => {
    if (hasLoggedInitialBootWindows.current) {
      return;
    }

    const openWindows = desktopWindows
      .filter((windowRecord) => windowRecord.state === "open")
      .map((windowRecord) =>
        windowRecord.view === "dashboard-overview"
          ? "system-overview"
          : windowRecord.view,
      );

    if (openWindows.length === 0) {
      return;
    }

    hasLoggedInitialBootWindows.current = true;
    console.info("[dossier/boot] initial open windows", openWindows);
  }, [desktopWindows]);

  useEffect(() => {
    if (!previousSectionStatus.current) {
      previousSectionStatus.current = sectionStatus;
      return;
    }

    const nextFlashes: Partial<Record<SectionId, boolean>> = {};
    const timeoutIds: number[] = [];

    (Object.keys(sectionStatus) as SectionId[]).forEach((sectionId) => {
      if (
        previousSectionStatus.current?.[sectionId] !== "COMPLETE" &&
        sectionStatus[sectionId] === "COMPLETE"
      ) {
        nextFlashes[sectionId] = true;
        const timeoutId = window.setTimeout(() => {
          setFlashingSections((current) => ({
            ...current,
            [sectionId]: false,
          }));
        }, 260);
        timeoutIds.push(timeoutId);
      }
    });

    if (Object.keys(nextFlashes).length > 0) {
      setFlashingSections((current) => ({ ...current, ...nextFlashes }));
    }

    previousSectionStatus.current = sectionStatus;

    return () => {
      timeoutIds.forEach((timeoutId) => window.clearTimeout(timeoutId));
    };
  }, [sectionStatus]);

  const previousDirectiveSignals = useRef<{
    ownershipReady: boolean;
    splitSheetReady: boolean;
    distributionComplete: boolean;
    registrationReady: boolean;
  } | null>(null);
  const previousDesktopResponsiveStates = useRef<Record<
    string,
    DesktopResponsiveState
  > | null>(null);

  useEffect(() => {
    const currentSignals = {
      ownershipReady: derivedRecordState.ownershipReady,
      splitSheetReady: derivedRecordState.splitSheetReady,
      distributionComplete: derivedRecordState.distributionComplete,
      registrationReady: derivedRecordState.registrationReady,
    };

    if (!previousDirectiveSignals.current) {
      previousDirectiveSignals.current = currentSignals;
      return;
    }

    const nextEntries: TerminalEntry[] = [];

    if (
      !previousDirectiveSignals.current.ownershipReady &&
      currentSignals.ownershipReady
    ) {
      nextEntries.push({
        type: "system",
        text: "SYSTEM: OWNERSHIP VERIFIED",
      });
    }

    if (
      !previousDirectiveSignals.current.splitSheetReady &&
      currentSignals.splitSheetReady
    ) {
      nextEntries.push({
        type: "system",
        text: "SYSTEM: SPLIT SHEET UNLOCKED",
      });
    }

    if (
      !previousDirectiveSignals.current.distributionComplete &&
      currentSignals.distributionComplete
    ) {
      nextEntries.push({
        type: "system",
        text: "SYSTEM: DISTRIBUTION PATH CLEARED",
      });
    }

    if (
      !previousDirectiveSignals.current.registrationReady &&
      currentSignals.registrationReady
    ) {
      nextEntries.push({
        type: "system",
        text: "SYSTEM: REGISTRATION FILE READY FOR REVIEW",
      });
    }

    if (nextEntries.length > 0) {
      appendTerminalEntries(nextEntries);
    }

    previousDirectiveSignals.current = currentSignals;
  }, [
    derivedRecordState.distributionComplete,
    derivedRecordState.ownershipReady,
    derivedRecordState.registrationReady,
    derivedRecordState.splitSheetReady,
  ]);

  useEffect(() => {
    if (!hasEnteredDesktop || shouldShowProjectLauncher) {
      previousDirectiveTitleRef.current = systemDirectiveState.directiveTitle;
      return;
    }

    if (!previousDirectiveTitleRef.current) {
      previousDirectiveTitleRef.current = systemDirectiveState.directiveTitle;
      return;
    }

    if (
      previousDirectiveTitleRef.current !== systemDirectiveState.directiveTitle
    ) {
      appendTerminalEntries([
        {
          type: "system",
          text: `SYSTEM DIRECTIVE UPDATE: ${systemDirectiveState.directiveTitle}`,
        },
      ]);
      previousDirectiveTitleRef.current = systemDirectiveState.directiveTitle;
    }
  }, [
    hasEnteredDesktop,
    shouldShowProjectLauncher,
    systemDirectiveState.directiveTitle,
  ]);

  useEffect(() => {
    if (!hasEnteredDesktop || shouldShowProjectLauncher) {
      previousDirectiveSeverityRef.current = systemDirectiveState.severity;
      return;
    }

    if (!previousDirectiveSeverityRef.current) {
      previousDirectiveSeverityRef.current = systemDirectiveState.severity;
      return;
    }

    if (
      previousDirectiveSeverityRef.current !== systemDirectiveState.severity
    ) {
      appendTerminalEntries([
        {
          type:
            systemDirectiveState.severity === "blocked" ? "error" : "system",
          text: `SYSTEM STATE SHIFT: ${systemDirectiveState.severity.toUpperCase()}`,
        },
      ]);
      previousDirectiveSeverityRef.current = systemDirectiveState.severity;
    }
  }, [
    hasEnteredDesktop,
    shouldShowProjectLauncher,
    systemDirectiveState.severity,
  ]);

  useEffect(() => {
    if (!hasEnteredDesktop || shouldShowProjectLauncher) {
      return;
    }

    setSystemPulseToken((current) => current + 1);
  }, [
    hasEnteredDesktop,
    shouldShowProjectLauncher,
    systemDirectiveState.severity,
  ]);

  useEffect(() => {
    if (!directiveWindowHighlightId) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setDirectiveWindowHighlightId((current) =>
        current === directiveWindowHighlightId ? null : current,
      );
    }, 980);

    return () => window.clearTimeout(timeoutId);
  }, [directiveWindowHighlightId]);

  useEffect(() => {
    if (!desktopContextMenu) {
      return;
    }

    function handleCloseContextMenu() {
      setDesktopContextMenu(null);
    }

    function handleEscapeKey(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        setDesktopContextMenu(null);
      }
    }

    window.addEventListener("pointerdown", handleCloseContextMenu);
    window.addEventListener("contextmenu", handleCloseContextMenu);
    window.addEventListener("keydown", handleEscapeKey);

    return () => {
      window.removeEventListener("pointerdown", handleCloseContextMenu);
      window.removeEventListener("contextmenu", handleCloseContextMenu);
      window.removeEventListener("keydown", handleEscapeKey);
    };
  }, [desktopContextMenu]);

  useEffect(() => {
    const timerId = window.setInterval(() => {
      setDesktopNow(new Date());
    }, 1000);

    return () => window.clearInterval(timerId);
  }, []);

  useEffect(() => {
    if (!hasEnteredDesktop || shouldShowProjectLauncher) {
      return;
    }

    if (desktopSessionStartMs === null) {
      setDesktopSessionStartMs(Date.now());
    }
  }, [desktopSessionStartMs, hasEnteredDesktop, shouldShowProjectLauncher]);

  useEffect(() => {
    const currentResponsiveStates: Record<string, DesktopResponsiveState> = {
      ...Object.fromEntries(
        Object.entries(desktopIconStateMap).map(([view, state]) => [
          `icon:${view}`,
          state,
        ]),
      ),
      ...Object.fromEntries(
        Object.entries(desktopDockStateMap).map(([view, state]) => [
          `dock:${view}`,
          state,
        ]),
      ),
    };

    if (!previousDesktopResponsiveStates.current) {
      previousDesktopResponsiveStates.current = currentResponsiveStates;
      return;
    }

    const nextBursts: Record<string, boolean> = {};
    const timeoutIds: number[] = [];

    Object.entries(currentResponsiveStates).forEach(([key, state]) => {
      const previousState = previousDesktopResponsiveStates.current?.[key];

      if (previousState === "blocked" && state === "ready") {
        nextBursts[key] = true;
        const timeoutId = window.setTimeout(() => {
          setDesktopResponsiveBursts((current) => {
            const next = { ...current };
            delete next[key];
            return next;
          });
        }, 980);
        timeoutIds.push(timeoutId);
      }
    });

    if (Object.keys(nextBursts).length > 0) {
      setDesktopResponsiveBursts((current) => ({ ...current, ...nextBursts }));
    }

    previousDesktopResponsiveStates.current = currentResponsiveStates;

    return () => {
      timeoutIds.forEach((timeoutId) => window.clearTimeout(timeoutId));
    };
  }, [desktopDockStateMap, desktopIconStateMap]);

  useEffect(() => {
    if (projects.length === 0) {
      if (activeProjectId !== null) {
        setActiveProjectId(null);
      }
      return;
    }

    if (
      !activeProjectId ||
      !projects.some((project) => project.id === activeProjectId)
    ) {
      setActiveProjectId(projects[0].id);
    }
  }, [projects, activeProjectId]);

  useEffect(() => {
    localStorage.setItem(projectSystemStorageKey, JSON.stringify(projects));
  }, [projects]);

  useEffect(() => {
    if (!activeProjectId) {
      localStorage.removeItem(activeProjectStorageKey);
      return;
    }

    localStorage.setItem(activeProjectStorageKey, activeProjectId);
  }, [activeProjectId]);

  useEffect(() => {
    localStorage.setItem(systemModeStorageKey, activeSystemMode);
  }, [activeSystemMode]);

  useEffect(() => {
    localStorage.setItem(warmModeStorageKey, isWarmMode ? "warm" : "neutral");
  }, [isWarmMode]);

  useEffect(() => {
    localStorage.setItem(fullScreenStorageKey, isFullScreen ? "true" : "false");
  }, [isFullScreen]);

  useEffect(() => {
    function handleFullScreenState() {
      setIsFullScreen(Boolean(document.fullscreenElement));
    }

    document.addEventListener("fullscreenchange", handleFullScreenState);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullScreenState);
    };
  }, []);

  useEffect(() => {
    function handleGlobalKeys(event: globalThis.KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setIsSearchOverlayOpen(true);
        return;
      }

      if (event.key === "Escape" && isSearchOverlayOpen) {
        setIsSearchOverlayOpen(false);
      }
    }

    window.addEventListener("keydown", handleGlobalKeys);
    return () => {
      window.removeEventListener("keydown", handleGlobalKeys);
    };
  }, [isSearchOverlayOpen]);

  useEffect(() => {
    if (!isSearchOverlayOpen) {
      return;
    }

    const frameId = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [isSearchOverlayOpen]);

  useEffect(() => {
    if (!activeProjectId) {
      return;
    }

    const projectToHydrate =
      projects.find((project) => project.id === activeProjectId) ?? null;

    if (!projectToHydrate) {
      return;
    }

    isHydratingProjectRef.current = true;
    setFormData(projectToHydrate.formData);
    setDossier(projectToHydrate.artifacts.dossier);
    setVaultRecords(projectToHydrate.artifacts.vault);
    setPaid(projectToHydrate.paid);
    setTasks(projectToHydrate.tasks);
    setBoxNotes(projectToHydrate.boxNotes ?? "");
    setSplitSheetState(projectToHydrate.artifacts.splitSheetState);
    setDistributionRecordState(
      projectToHydrate.artifacts.distributionRecordState,
    );
    setRegistrationFileState(projectToHydrate.artifacts.registrationFileState);
    setArchiveSelectedRecordId(projectToHydrate.artifacts.vault[0]?.id ?? null);
    previousDirectiveSignals.current = null;
    previousDesktopResponsiveStates.current = null;
    previousSectionStatus.current = null;
    hasLoggedInitialBootWindows.current = false;
    setProjectHydrationNonce((current) => current + 1);
  }, [activeProjectId]);

  useEffect(() => {
    if (!activeProjectId) {
      return;
    }

    if (isHydratingProjectRef.current) {
      isHydratingProjectRef.current = false;
      return;
    }

    setProjects((current) =>
      current.map((project) => {
        if (project.id !== activeProjectId) {
          return project;
        }

        const timestamp = new Date().toISOString();
        const nextTracks =
          project.metadata.projectType === "album" && project.activeTrackId
            ? project.tracks.map((track) =>
                track.id === project.activeTrackId
                  ? {
                      ...track,
                      title: formData.trackTitle,
                      artistName: formData.artistName,
                      releaseType: formData.releaseType,
                      releaseDate: formData.releaseDate,
                      genre: formData.genre,
                      explicit: formData.explicit,
                      songwriters: formData.songwriters,
                      producers: formData.producers,
                      ownershipSplit: formData.ownershipSplit,
                      isrc: formData.isrc,
                      upc: formData.upc,
                    }
                  : track,
              )
            : project.tracks;

        return {
          ...project,
          metadata: {
            ...project.metadata,
            updatedAt: timestamp,
            lastOpenedAt: timestamp,
          },
          tracks: nextTracks,
          ownership: {
            songwriters: formData.songwriters,
            producers: formData.producers,
            ownershipSplit: formData.ownershipSplit,
          },
          identifiers: {
            isrc: formData.isrc,
            upc: formData.upc,
          },
          distribution: {
            platforms: formData.platforms,
            notes: formData.notes,
          },
          artifacts: {
            dossier,
            vault: vaultRecords,
            splitSheetState,
            distributionRecordState,
            registrationFileState,
          },
          tasks,
          boxNotes,
          formData,
          paid,
        };
      }),
    );
  }, [
    activeProjectId,
    boxNotes,
    distributionRecordState,
    dossier,
    formData,
    paid,
    registrationFileState,
    splitSheetState,
    tasks,
    vaultRecords,
  ]);

  useEffect(() => {
    if (!dossier) {
      return;
    }

    setVaultRecords((current) => {
      const nextVault = [
        dossier,
        ...current.filter((record) => record.id !== dossier.id),
      ];
      return nextVault;
    });
  }, [dossier]);

  useEffect(() => {
    localStorage.setItem(modeStorageKey, isDarkMode ? "dark" : "light");
  }, [isDarkMode]);

  useEffect(() => {
    localStorage.setItem(layoutModeStorageKey, layoutMode);
  }, [layoutMode]);

  useEffect(() => {
    localStorage.setItem(
      explorerStateStorageKey,
      isExplorerCollapsed ? "collapsed" : "expanded",
    );
  }, [isExplorerCollapsed]);

  useEffect(() => {
    if (layoutMode === "focus") {
      setIsExplorerCollapsed(true);
      setIsSystemBrainOpen(false);
      return;
    }

    setIsExplorerCollapsed(false);
  }, [layoutMode]);

  useEffect(() => {
    if (!enableSessionRestore) {
      return;
    }

    localStorage.setItem(activeTopModeStorageKey, activeTopLevelMode);
  }, [activeTopLevelMode]);

  useEffect(() => {
    if (!enableSessionRestore) {
      return;
    }

    localStorage.setItem(activeWorkspaceViewStorageKey, activeWorkspaceView);
  }, [activeWorkspaceView]);

  useEffect(() => {
    localStorage.setItem(openSectionStorageKey, openSection);
  }, [openSection]);

  useEffect(() => {
    localStorage.setItem(lastWorkingViewStorageKey, lastWorkingView);
  }, [lastWorkingView]);

  useEffect(() => {
    localStorage.setItem(
      terminalHistoryStorageKey,
      JSON.stringify(terminalHistory),
    );
  }, [terminalHistory]);

  useEffect(() => {
    if (!isTerminalWindowOpen || isTerminalWindowMinimized) {
      return;
    }

    const frameId = window.requestAnimationFrame(() => {
      const terminalOutput = terminalOutputRef.current;
      if (!terminalOutput) {
        return;
      }

      terminalOutput.scrollTop = terminalOutput.scrollHeight;
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [
    terminalHistory,
    isProcessingTerminalCommand,
    isTerminalWindowOpen,
    isTerminalWindowMinimized,
  ]);

  useEffect(() => {
    if (!isTerminalWindowOpen || isTerminalWindowMinimized) {
      return;
    }

    const frameId = window.requestAnimationFrame(() => {
      const terminalOutput = terminalOutputRef.current;
      if (!terminalOutput) {
        return;
      }

      terminalOutput.scrollTop = terminalOutput.scrollHeight;
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [isTerminalWindowOpen, isTerminalWindowMinimized]);

  useEffect(() => {
    const nextFocusedWindow = desktopWindows.find(
      (windowRecord) => windowRecord.id === focusedWindowId,
    );
    if (nextFocusedWindow && nextFocusedWindow.state === "open") {
      return;
    }

    const fallbackWindow =
      [...desktopWindows]
        .filter((windowRecord) => windowRecord.state === "open")
        .sort((left, right) => right.zIndex - left.zIndex)[0] ?? null;

    setFocusedWindowId(fallbackWindow?.id ?? null);

    if (fallbackWindow) {
      syncFocusedWorkspaceView(fallbackWindow.view);
    }
  }, [desktopWindows, focusedWindowId]);

  useEffect(() => {
    if (vaultRecords.length === 0) {
      setArchiveSelectedRecordId(null);
      return;
    }

    setArchiveSelectedRecordId((current) =>
      current && vaultRecords.some((record) => record.id === current)
        ? current
        : vaultRecords[0].id,
    );
  }, [vaultRecords]);

  function getRecordFormData(record: DossierData): RecordFormData {
    return {
      trackTitle: record.title,
      artistName: record.creator,
      releaseType:
        readDescriptionValue(record.description, "Release Type: ") || "Single",
      songwriters: readDescriptionValue(record.description, "Songwriters: "),
      producers: readDescriptionValue(record.description, "Producers: "),
      ownershipSplit: readDescriptionValue(
        record.description,
        "Ownership Split: ",
      ),
      releaseDate: readDescriptionValue(record.description, "Release Date: "),
      genre: readDescriptionValue(record.description, "Genre: "),
      explicit:
        readDescriptionValue(record.description, "Explicit: ") === "Yes",
      isrc: readDescriptionValue(record.description, "ISRC: "),
      upc: readDescriptionValue(record.description, "UPC: "),
      platforms: readDescriptionValue(record.description, "Platforms: "),
      notes: readDescriptionValue(record.description, "Notes: "),
    };
  }

  function getArchiveArtifactRecord(record: DossierData): ArtifactRecord {
    const parsedRecord = getRecordFormData(record);

    return {
      trackTitle: parsedRecord.trackTitle,
      artistName: parsedRecord.artistName,
      songwriters: splitStructuredValues(parsedRecord.songwriters),
      producers: splitStructuredValues(parsedRecord.producers),
      ownershipSplit: parsedRecord.ownershipSplit,
      releaseDate: parsedRecord.releaseDate,
      genre: parsedRecord.genre,
      explicit: parsedRecord.explicit,
      isrc: parsedRecord.isrc,
      upc: parsedRecord.upc,
      platforms: splitStructuredValues(parsedRecord.platforms),
      notes: parsedRecord.notes,
    };
  }

  function getArchiveSectionStatus(record: DossierData) {
    const parsedRecord = getRecordFormData(record);
    const archiveArtifactRecord = getArchiveArtifactRecord(record);
    const archiveDistributionValues = [
      archiveArtifactRecord.trackTitle,
      archiveArtifactRecord.artistName,
      archiveArtifactRecord.releaseDate,
      archiveArtifactRecord.genre,
      archiveArtifactRecord.isrc,
      archiveArtifactRecord.upc,
      archiveArtifactRecord.platforms.join("; "),
      archiveArtifactRecord.notes,
    ];
    const archiveDistributionMissingFields = [
      !hasValue(archiveArtifactRecord.trackTitle) ? "title" : null,
      !hasValue(archiveArtifactRecord.artistName) ? "artist" : null,
      !hasValue(archiveArtifactRecord.releaseDate) ? "releaseDate" : null,
      !hasValue(archiveArtifactRecord.genre) ? "genre" : null,
      !hasValue(archiveArtifactRecord.isrc) ? "isrc" : null,
      !hasValue(archiveArtifactRecord.upc) ? "upc" : null,
      archiveArtifactRecord.platforms.length === 0 ? "platforms" : null,
      !hasValue(archiveArtifactRecord.notes) ? "notes" : null,
    ].filter(Boolean) as string[];
    const archiveDistributionComplete =
      archiveDistributionMissingFields.length === 0;

    return {
      core: getSectionStatus([
        parsedRecord.trackTitle,
        parsedRecord.artistName,
        parsedRecord.releaseType,
      ]),
      ownership: getSectionStatus([
        parsedRecord.songwriters,
        parsedRecord.producers,
        parsedRecord.ownershipSplit,
      ]),
      release: getSectionStatus([parsedRecord.releaseDate, parsedRecord.genre]),
      identifiers: getSectionStatus([parsedRecord.isrc, parsedRecord.upc]),
      distribution: archiveDistributionComplete
        ? ("COMPLETE" as const)
        : getSectionStatus(archiveDistributionValues),
    };
  }

  function getArchiveRecordStatusLabel(record: DossierData) {
    const status = getArchiveSectionStatus(record);
    const allComplete = (Object.values(status) as SectionState[]).every(
      (value) => value === "COMPLETE",
    );

    if (record.id === dossier?.id && paid) {
      return "VERIFIED";
    }

    return allComplete ? "READY" : "IN PROGRESS";
  }

  function formatCreatedDate(value: string) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "2-digit",
    });
  }

  async function exportDossierRecord(record: DossierData) {
    const pdfBytes = await generatePDF(record);
    const pdfBuffer = pdfBytes.buffer.slice(
      pdfBytes.byteOffset,
      pdfBytes.byteOffset + pdfBytes.byteLength,
    ) as ArrayBuffer;
    downloadBlob(`${record.id}.pdf`, pdfBuffer, "application/pdf");
  }

  function openArchivedRecord(
    record: DossierData,
    targetView: WorkspaceView = "dossier-record",
  ) {
    const parsedRecord = getRecordFormData(record);
    setDossier(record);
    setFormData(parsedRecord);

    if (targetView === "split-sheet") {
      const archiveArtifactRecord = getArchiveArtifactRecord(record);
      const ownershipTotal = parseOwnershipTotal(
        archiveArtifactRecord.ownershipSplit,
      );

      if (
        archiveArtifactRecord.songwriters.length > 0 &&
        archiveArtifactRecord.producers.length > 0 &&
        ownershipTotal === 100
      ) {
        setSplitSheetState({
          status: "ready",
          message: null,
          document: generateSplitSheet(archiveArtifactRecord),
        });
      }
    }

    openWorkspaceView(targetView);
  }

  function handleOpenProjectLauncher() {
    setHasEnteredDesktop(false);
  }

  function handleSelectProject(mongoProject: any) {
    const timestamp = new Date().toISOString();
    
    // Check if we have this project locally already for workflow forms
    const existingLocal = projects.find(p => p.id === mongoProject._id);
    
    if (!existingLocal) {
      // Create a local bridge session for this mongo project
      const newLocalProject = createProjectSessionRecord(mongoProject.title || "Untitled", mongoProject.type === "album" ? "album" : "single");
      newLocalProject.id = mongoProject._id; // Force ID match
      
      setProjects((current) => [...current, newLocalProject]);
      setActiveProjectId(mongoProject._id);
    } else {
      setProjects((current) =>
        current.map((project) =>
          project.id === mongoProject._id
            ? {
                ...project,
                metadata: {
                  ...project.metadata,
                  lastOpenedAt: timestamp,
                },
              }
            : project,
        ),
      );
      setActiveProjectId(mongoProject._id);
    }
    
    setHasEnteredDesktop(true);
    setActiveSystemMode("dossier");
    appendTerminalEntries([
      {
        type: "system",
        text: `SYSTEM: PROJECT OPENED // ${mongoProject.title?.toUpperCase() || "UNTITLED"} [MANAGED]`,
      },
    ]);
  }


  function handleModeSwitch(nextMode: SystemMode) {
    if (nextMode === activeSystemMode) {
      return;
    }

    setActiveSystemMode(nextMode);
    appendTerminalEntries([
      {
        type: "system",
        text:
          nextMode === "box"
            ? "SYSTEM: MODE SWITCHED TO BOX"
            : "SYSTEM: MODE SWITCHED TO DOSSIER",
      },
    ]);
  }

  async function toggleFullScreen(nextState?: boolean) {
    const shouldEnable = nextState ?? !Boolean(document.fullscreenElement);

    if (shouldEnable) {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
      setIsFullScreen(true);
      return "SYSTEM: FULLSCREEN ENABLED.";
    }

    if (document.fullscreenElement) {
      await document.exitFullscreen();
    }
    setIsFullScreen(false);
    return "SYSTEM: FULLSCREEN DISABLED.";
  }

  function handleToggleWarmMode() {
    setIsWarmMode((current) => !current);
  }

  function handleDesktopSurfaceContextMenu(
    event: ReactMouseEvent<HTMLDivElement>,
  ) {
    if (activeSystemMode !== "dossier") {
      return;
    }

    event.preventDefault();
    const surfaceRect = event.currentTarget.getBoundingClientRect();
    setDesktopContextMenu({
      x: event.clientX - surfaceRect.left,
      y: event.clientY - surfaceRect.top,
    });
  }

  function handleDesktopContextAction(
    action: "open-terminal" | "open-archive" | "open-signal" | "open-system",
  ) {
    setDesktopContextMenu(null);

    if (action === "open-terminal") {
      openDesktopWindow("terminal");
      appendTerminalEntries([
        {
          type: "system",
          text: "SYSTEM: TERMINAL WINDOW OPEN",
        },
      ]);
      return;
    }

    if (action === "open-archive") {
      openDesktopWindow("vault", { source: "user", preset: "utility-mode" });
      appendTerminalEntries([
        {
          type: "system",
          text: "SYSTEM: ARCHIVE WINDOW OPEN",
        },
      ]);
      return;
    }

    if (action === "open-signal") {
      openDesktopWindow("monitor", { source: "user", preset: "utility-mode" });
      appendTerminalEntries([
        {
          type: "system",
          text: "SYSTEM: SIGNAL MONITOR OPEN",
        },
      ]);
      return;
    }

    openDesktopWindow("dashboard-overview", {
      source: "user",
      preset: "overview-mode",
    });
    appendTerminalEntries([
      {
        type: "system",
        text: "SYSTEM: OVERVIEW WINDOW OPEN",
      },
    ]);
  }

  function handleQuickLaunchOpen(
    target:
      | "terminal"
      | "vault"
      | "tasks"
      | "overview"
      | "core"
      | "ownership"
      | "release"
      | "identifiers"
      | "distribution"
      | "split-sheet"
      | "distribution-record"
      | "registration-file"
      | "output-panel",
  ) {
    if (target === "terminal") {
      openDesktopWindow("terminal", { source: "user", preset: "utility-mode" });
      return;
    }

    if (target === "vault") {
      openDesktopWindow("vault", { source: "user", preset: "utility-mode" });
      return;
    }

    if (target === "tasks") {
      openDesktopWindow("tasks", { source: "user", preset: "utility-mode" });
      return;
    }

    if (
      target === "core" ||
      target === "ownership" ||
      target === "release" ||
      target === "identifiers" ||
      target === "distribution" ||
      target === "split-sheet" ||
      target === "distribution-record" ||
      target === "registration-file" ||
      target === "output-panel"
    ) {
      openDesktopWindow(target, {
        source: "user",
        preset: target === "output-panel" ? "utility-mode" : "active-work-mode",
      });
      return;
    }

    openDesktopWindow("dashboard-overview", {
      source: "user",
      preset: "overview-mode",
    });
  }

  function handleDirectiveInputSubmit() {
    const normalized = directiveInputValue.trim().toUpperCase();
    if (!normalized) {
      return;
    }

    setOperatorDirective(normalized);
    setDirectiveConfirmation(normalized);
    setDirectiveInputValue("");
    appendTerminalEntries([
      {
        type: "system",
        text: `DIRECTIVE SET: ${normalized}`,
      },
    ]);
  }

  function toggleDrawerDirectiveItem(id: string) {
    setDrawerDirectives((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              done: !item.done,
            }
          : item,
      ),
    );
  }

  function addDrawerDirectiveItem() {
    const normalized = drawerDirectiveInput.trim().toUpperCase();
    if (!normalized) {
      return;
    }

    setDrawerDirectives((current) => [
      ...current,
      {
        id: createId(),
        text: normalized,
        done: false,
      },
    ]);
    setDrawerDirectiveInput("");
  }

  function handleActiveTrackSelect(trackId: string) {
    if (!activeProject || activeProject.metadata.projectType !== "album") {
      return;
    }

    const nextTrack = activeProject.tracks.find(
      (track) => track.id === trackId,
    );
    if (!nextTrack) {
      return;
    }

    setProjects((current) =>
      current.map((project) =>
        project.id === activeProject.id
          ? {
              ...project,
              activeTrackId: trackId,
              metadata: {
                ...project.metadata,
                updatedAt: new Date().toISOString(),
              },
            }
          : project,
      ),
    );

    setFormData((current) => ({
      ...current,
      trackTitle: nextTrack.title,
      artistName: nextTrack.artistName,
      releaseType: nextTrack.releaseType,
      releaseDate: nextTrack.releaseDate,
      genre: nextTrack.genre,
      explicit: nextTrack.explicit,
      songwriters: nextTrack.songwriters,
      producers: nextTrack.producers,
      ownershipSplit: nextTrack.ownershipSplit,
      isrc: nextTrack.isrc,
      upc: nextTrack.upc,
    }));

    appendTerminalEntries([
      {
        type: "system",
        text: `SYSTEM: TRACK CONTEXT ACTIVE // ${(nextTrack.title || "UNTITLED TRACK").toUpperCase()}`,
      },
    ]);
  }

  function handleAddAlbumTrack() {
    if (!activeProject || activeProject.metadata.projectType !== "album") {
      return;
    }

    const nextTrack = {
      id: `track-${createId()}`,
      title: `Track ${String(activeProject.tracks.length + 1).padStart(2, "0")}`,
      artistName: formData.artistName,
      releaseType: "Album",
      releaseDate: "",
      genre: "",
      explicit: false,
      songwriters: "",
      producers: "",
      ownershipSplit: "",
      isrc: "",
      upc: "",
    } satisfies ProjectTrack;

    setProjects((current) =>
      current.map((project) =>
        project.id === activeProject.id
          ? {
              ...project,
              tracks: [...project.tracks, nextTrack],
              activeTrackId: nextTrack.id,
              metadata: {
                ...project.metadata,
                updatedAt: new Date().toISOString(),
              },
            }
          : project,
      ),
    );

    setFormData((current) => ({
      ...current,
      trackTitle: nextTrack.title,
      releaseType: nextTrack.releaseType,
      releaseDate: nextTrack.releaseDate,
      genre: nextTrack.genre,
      explicit: nextTrack.explicit,
      songwriters: nextTrack.songwriters,
      producers: nextTrack.producers,
      ownershipSplit: nextTrack.ownershipSplit,
      isrc: nextTrack.isrc,
      upc: nextTrack.upc,
    }));

    appendTerminalEntries([
      {
        type: "system",
        text: `SYSTEM: TRACK CREATED // ${nextTrack.title.toUpperCase()}`,
      },
    ]);
  }

  function handleSearchResultSelect(result: {
    projectId: string;
    view: WorkspaceView;
    trackId?: string;
  }) {
    pendingWorkspaceIntentRef.current = {
      projectId: result.projectId,
      view: result.view,
      trackId: result.trackId,
    };

    if (result.projectId !== activeProjectId) {
      setActiveProjectId(result.projectId);
      setHasEnteredDesktop(true);
      setActiveSystemMode("dossier");
    } else {
      if (result.trackId) {
        handleActiveTrackSelect(result.trackId);
      }
      openWorkspaceView(result.view);
      pendingWorkspaceIntentRef.current = null;
    }

    setIsSearchOverlayOpen(false);
    setSearchQuery("");
  }

  function getArtifactRecord(): ArtifactRecord {
    return {
      trackTitle: formData.trackTitle,
      artistName: formData.artistName,
      songwriters: splitStructuredValues(formData.songwriters),
      producers: splitStructuredValues(formData.producers),
      ownershipSplit: formData.ownershipSplit,
      releaseDate: formData.releaseDate,
      genre: formData.genre,
      explicit: formData.explicit,
      isrc: formData.isrc,
      upc: formData.upc,
      platforms: splitStructuredValues(formData.platforms),
      notes: formData.notes,
    };
  }

  function generateSplitSheet(record: ArtifactRecord) {
    const ownershipTotal = parseOwnershipTotal(record.ownershipSplit);
    const fileId = dossier?.id ?? createId();
    const timestamp = new Date().toISOString();
    const allParties = [
      ...new Set([...record.songwriters, ...record.producers]),
    ].filter(Boolean);

    const signatureLines =
      allParties.length > 0
        ? allParties.map(
            (name) =>
              `${name}: _________________________________________________ Date: ___________`,
          )
        : [
            "[Party Name]: _________________________________________________ Date: ___________",
          ];

    return [
      "SPLIT SHEET // OWNERSHIP STRUCTURE",
      "================================================================",
      `DOSSIER ID: ${fileId.toUpperCase()}`,
      `GENERATED:  ${timestamp}`,
      "================================================================",
      "",
      `TRACK TITLE: ${displayValue(record.trackTitle)}`,
      `ARTIST:      ${displayValue(record.artistName)}`,
      "",
      "COLLABORATORS",
      "----------------------------------------------------------------",
      `SONGWRITERS: ${record.songwriters.length > 0 ? record.songwriters.join("; ") : "N/A"}`,
      `PRODUCERS:   ${record.producers.length > 0 ? record.producers.join("; ") : "N/A"}`,
      "",
      "OWNERSHIP SPLIT",
      "----------------------------------------------------------------",
      `PERCENTAGES:      ${displayValue(record.ownershipSplit)}`,
      `TOTAL VALIDATION: ${ownershipTotal}% ${ownershipTotal === 100 ? "// VERIFIED" : "// INVALID — MUST EQUAL 100%"}`,
      "",
      "SIGNATURES",
      "----------------------------------------------------------------",
      "By signing below, all parties confirm the ownership split above",
      "is accurate. This document is for internal record-keeping only.",
      "",
      ...signatureLines,
      "",
      "================================================================",
      "NOTE: Consult an entertainment attorney for legally binding",
      "ownership agreements.",
      "================================================================",
    ].join("\n");
  }

  function generateDistributionRecord(
    record: ArtifactRecord,
  ): DistributionRecordArtifact {
    return {
      title: record.trackTitle,
      artist: record.artistName,
      releaseDate: record.releaseDate,
      genre: record.genre,
      explicit: record.explicit,
      ISRC: record.isrc,
      UPC: record.upc,
      platforms: record.platforms,
      notes: record.notes,
    };
  }

  function generateRegistrationFile(
    record: ArtifactRecord,
  ): RegistrationFileArtifact {
    return {
      proRegistration: {
        title: record.trackTitle,
        artist: record.artistName,
        songwriters: record.songwriters,
        producers: record.producers,
        ownershipSplit: record.ownershipSplit,
      },
      rightsTracking: {
        releaseDate: record.releaseDate,
        isrc: record.isrc,
        upc: record.upc,
        genre: record.genre,
        explicit: record.explicit,
        notes: record.notes,
      },
    };
  }

  function validateArtifactExport() {
    if (!canPrepareSplitSheet) {
      return splitSheetBlockedReason;
    }

    if (!canPrepareDistributionRecord) {
      return (
        derivedRecordState.blockedReasonMap.distribution ??
        getBlockedReasonText("distribution data incomplete")
      );
    }

    if (!canPrepareRegistrationFile) {
      return (
        derivedRecordState.blockedReasonMap.registration ??
        getBlockedReasonText("core record and ownership required")
      );
    }

    return null;
  }

  function exportSplitSheetArtifact() {
    const document =
      splitSheetState.document ?? generateSplitSheet(splitSheetArtifactRecord);
    const fileId = dossier?.id ?? createId();
    downloadBlob(
      `${fileId}-split-sheet.txt`,
      document,
      "text/plain;charset=utf-8",
    );
  }

  function exportDistributionRecordArtifact() {
    // Always regenerate from current form data so stale prepared documents
    // never produce N/A fields after the user updates platforms/notes.
    const artifact = generateDistributionRecord(getArtifactRecord());
    const fileId = dossier?.id ?? createId();
    downloadBlob(
      `${fileId}-distribution-record.json`,
      JSON.stringify(artifact, null, 2),
      "application/json",
    );
  }

  function exportRegistrationFileArtifact() {
    // Always regenerate from current form data so stale prepared documents
    // never produce N/A fields after the user updates ownership/release data.
    const artifact = generateRegistrationFile(getArtifactRecord());
    const fileId = dossier?.id ?? createId();
    downloadBlob(
      `${fileId}-registration-file.json`,
      JSON.stringify(artifact, null, 2),
      "application/json",
    );
  }

  function updateField<K extends keyof RecordFormData>(
    field: K,
    value: RecordFormData[K],
  ) {
    setFormData((current) => ({ ...current, [field]: value }));
  }

  function toggleMode() {
    setIsDarkMode((current) => !current);
  }

  async function runCommandSequence(
    setState: React.Dispatch<React.SetStateAction<CommandState>>,
    document: string,
  ) {
    const renderedSteps: string[] = [];

    setState({
      status: "processing",
      message: null,
      document: null,
    });

    for (const step of commandProcessingSteps) {
      renderedSteps.push(step);
      setState({
        status: "processing",
        message: renderedSteps.join("\n"),
        document: null,
      });
      await wait(300);
    }

    setState({
      status: "ready",
      message: null,
      document,
    });
  }

  async function handlePrepareSplitSheet() {
    if (splitSheetState.status === "processing") {
      return;
    }

    if (!canPrepareSplitSheet) {
      setSplitSheetState({
        status: "error",
        message: splitSheetBlockedReason,
        document: null,
      });
      return;
    }

    const splitSheetDocument = generateSplitSheet(splitSheetArtifactRecord);

    await runCommandSequence(setSplitSheetState, splitSheetDocument);
  }

  async function handlePrepareDistributionRecord() {
    if (distributionRecordState.status === "processing") {
      return;
    }

    if (!canPrepareDistributionRecord) {
      return;
    }

    const distributionDocument = JSON.stringify(
      generateDistributionRecord(getArtifactRecord()),
      null,
      2,
    );

    await runCommandSequence(setDistributionRecordState, distributionDocument);
  }

  async function handlePrepareRegistrationFile() {
    if (registrationFileState.status === "processing") {
      return;
    }

    if (!canPrepareRegistrationFile) {
      return;
    }

    const registrationDocument = JSON.stringify(
      generateRegistrationFile(getArtifactRecord()),
      null,
      2,
    );

    await runCommandSequence(setRegistrationFileState, registrationDocument);
  }

  async function handleExportReleaseArtifacts() {
    console.debug("[dossier/derived-state] export-attempt", {
      artifact: "release-bundle",
      source: splitSheetValidationSource,
      splitSheetReady: derivedRecordState.splitSheetReady,
      distributionReady: derivedRecordState.distributionReady,
      registrationReady: derivedRecordState.registrationReady,
      blockedReasons: derivedRecordState.blockedReasons,
    });

    const validationError = validateArtifactExport();
    if (validationError) {
      return { ok: false as const, message: validationError };
    }

    await handlePrepareSplitSheet();
    await handlePrepareDistributionRecord();
    await handlePrepareRegistrationFile();

    return {
      ok: true as const,
      message: [
        "Split Sheet Generated",
        "Distribution Record Ready",
        "Registration File Created",
      ].join("\n"),
    };
  }

  async function handleTerminalArtifactExport(
    artifact: "split-sheet" | "distribution-record" | "registration-file",
  ) {
    console.debug("[dossier/derived-state] export-attempt", {
      artifact,
      source: splitSheetValidationSource,
      splitSheetReady: derivedRecordState.splitSheetReady,
      distributionReady: derivedRecordState.distributionReady,
      registrationReady: derivedRecordState.registrationReady,
      blockedReasons: derivedRecordState.blockedReasons,
    });

    if (artifact === "split-sheet") {
      if (!canPrepareSplitSheet) {
        return {
          ok: false as const,
          message: `SYSTEM: Unable to export split sheet.\n${splitSheetBlockedReason}`,
        };
      }

      if (splitSheetState.status !== "ready") {
        await handlePrepareSplitSheet();
      }

      exportSplitSheetArtifact();
      return {
        ok: true as const,
        message:
          "SYSTEM: Split Sheet export prepared.\nSYSTEM: Download ready.",
      };
    }

    if (artifact === "distribution-record") {
      if (!canPrepareDistributionRecord) {
        return {
          ok: false as const,
          message: `SYSTEM: Unable to export distribution record.\n${
            derivedRecordState.blockedReasonMap.distribution ??
            getBlockedReasonText("distribution data incomplete")
          }`,
        };
      }

      if (distributionRecordState.status !== "ready") {
        await handlePrepareDistributionRecord();
      }

      exportDistributionRecordArtifact();
      return {
        ok: true as const,
        message:
          "SYSTEM: Distribution Record export prepared.\nSYSTEM: Download ready.",
      };
    }

    if (!canPrepareRegistrationFile) {
      return {
        ok: false as const,
        message: `SYSTEM: Unable to export registration file.\n${
          derivedRecordState.blockedReasonMap.registration ??
          getBlockedReasonText("core record and ownership required")
        }`,
      };
    }

    if (registrationFileState.status !== "ready") {
      await handlePrepareRegistrationFile();
    }

    exportRegistrationFileArtifact();
    return {
      ok: true as const,
      message:
        "SYSTEM: Registration File export prepared.\nSYSTEM: Download ready.",
    };
  }

  function getCommandStatusLabel(state: CommandState, available: boolean) {
    if (state.status === "processing") {
      return "EXECUTING...";
    }

    if (state.status === "ready") {
      return "COMPLETE";
    }

    if (!available) {
      return "BLOCKED";
    }

    return "AVAILABLE";
  }

  function getBlockedReasonText(reason: string) {
    return `REASON: ${reason.toUpperCase()} // ACCESS DENIED`;
  }

  function renderCommandResult(state: CommandState, title: string) {
    if (
      (state.status === "processing" || state.status === "error") &&
      state.message
    ) {
      return (
        <div
          style={{
            ...previewRowStyle,
            marginTop: 6,
            whiteSpace: "pre-wrap",
            backgroundColor: "var(--dossier-log-bg)",
            color:
              state.status === "error"
                ? "var(--dossier-warning-text)"
                : "var(--dossier-log-text)",
            border:
              state.status === "error"
                ? "1px solid var(--dossier-warning-border)"
                : "1px solid var(--dossier-border-strong)",
            letterSpacing: "0.08em",
          }}
        >
          {state.message}
        </div>
      );
    }

    if (state.status === "ready" && state.document) {
      return (
        <>
          <div style={commandOutputDividerStyle}>--- OUTPUT GENERATED ---</div>
          <div
            style={{
              ...modePanelStyle,
              marginTop: 8,
              backgroundColor: "var(--dossier-output-bg)",
            }}
          >
            <div style={panelHeaderStyle}>
              <div className="dossier-system-label" style={panelEyebrowStyle}>
                {title}
              </div>
            </div>

            <div style={{ ...panelBodyStyle, padding: 16 }}>
              <div
                style={{
                  ...previewRowStyle,
                  whiteSpace: "pre-wrap",
                  backgroundColor: "var(--dossier-output-bg)",
                  lineHeight: 1.58,
                  letterSpacing: "0.06em",
                }}
              >
                {state.document}
              </div>
            </div>
          </div>
        </>
      );
    }

    return null;
  }

  function renderArtifactExportControls(
    view: WorkspaceView,
    state: CommandState,
    options?: {
      forceVisible?: boolean;
      forceDisabled?: boolean;
      disabledReason?: string;
    },
  ) {
    const forceVisible = options?.forceVisible ?? false;
    const forceDisabled = options?.forceDisabled ?? false;
    const disabledReason = options?.disabledReason;

    if (!forceVisible && (state.status !== "ready" || !state.document)) {
      return null;
    }

    const exportConfig =
      view === "split-sheet"
        ? {
            label: "EXPORT: SPLIT SHEET",
            action: exportSplitSheetArtifact,
            buttonId: "export-split-sheet",
          }
        : view === "distribution-record"
          ? {
              label: "EXPORT: DISTRIBUTION RECORD",
              action: exportDistributionRecordArtifact,
              buttonId: "export-distribution-record",
            }
          : {
              label: "EXPORT: REGISTRATION FILE",
              action: exportRegistrationFileArtifact,
              buttonId: "export-registration-file",
            };

    const isDisabled =
      forceDisabled || state.status !== "ready" || !state.document;

    return (
      <div style={{ marginTop: 10 }}>
        <button
          type="button"
          onClick={isDisabled ? undefined : exportConfig.action}
          onMouseEnter={() => setHoveredButton(exportConfig.buttonId)}
          onMouseLeave={() => {
            setHoveredButton(null);
            setPressedButton(null);
          }}
          onMouseDown={() => setPressedButton(exportConfig.buttonId)}
          onMouseUp={() => setPressedButton(null)}
          disabled={isDisabled}
          style={getButtonStyle(
            downloadButtonStyle,
            exportConfig.buttonId,
            isDisabled,
          )}
        >
          {`> ${exportConfig.label}`}
        </button>
        {isDisabled && disabledReason ? (
          <div
            className="dossier-system-label"
            style={{
              marginTop: 8,
              fontSize: 10,
              letterSpacing: "0.12em",
              color: "var(--dossier-text-secondary)",
            }}
          >
            {disabledReason}
          </div>
        ) : null}
      </div>
    );
  }

  function getCommandButtonStyle(
    buttonId: string,
    state: CommandState,
    available: boolean,
  ) {
    const disabled = !available || state.status === "processing";
    const isHovered = hoveredButton === buttonId;
    const isComplete = state.status === "ready";
    const isAvailable =
      available && !isComplete && state.status !== "processing";

    return {
      ...getButtonStyle(actionButtonRowStyle, buttonId, disabled),
      cursor: disabled ? "not-allowed" : "pointer",
      border: isAvailable
        ? "1px solid var(--dossier-border-strong)"
        : isComplete
          ? "1px solid var(--dossier-border)"
          : actionButtonRowStyle.border,
      backgroundColor: isAvailable
        ? isHovered
          ? "var(--dossier-panel-surface)"
          : "var(--dossier-surface-muted)"
        : isComplete
          ? "var(--dossier-output-bg)"
          : actionButtonRowStyle.backgroundColor,
      color: isComplete
        ? "var(--dossier-text-secondary)"
        : "var(--dossier-text-primary)",
      boxShadow:
        isAvailable && isHovered
          ? "inset 0 0 0 1px var(--dossier-border-strong)"
          : "none",
      opacity: !available
        ? 0.45
        : isComplete
          ? 0.72
          : state.status === "processing"
            ? 1
            : 0.98,
    } as const;
  }

  function renderDossierView() {
    return (
      <section style={modePanelStyle}>
        <div style={panelHeaderStyle}>
          <div
            style={{ fontSize: 11, letterSpacing: "0.14em", marginBottom: 6 }}
          >
            DOSSIER VIEW // STRUCTURED RECORD
          </div>
          <h2 style={{ margin: 0, fontSize: 20, letterSpacing: "0.08em" }}>
            RECORD DOSSIER
          </h2>
          <p
            style={{
              margin: "8px 0 0",
              fontSize: 11,
              letterSpacing: "0.06em",
              lineHeight: 1.6,
            }}
          >
            Structured read-only record assembled from the current workspace
            state.
          </p>
        </div>

        <div style={panelBodyStyle}>
          <div style={metaGridStyle}>
            <div style={metaCardStyle}>
              <div
                style={{
                  fontSize: 10,
                  letterSpacing: "0.14em",
                  marginBottom: 4,
                }}
              >
                ACTIVE DOCUMENT
              </div>
              <div>{dossier ? "COMPILED DOSSIER" : "NO RECORD BUFFERED"}</div>
            </div>
            <div style={metaCardStyle}>
              <div
                style={{
                  fontSize: 10,
                  letterSpacing: "0.14em",
                  marginBottom: 4,
                }}
              >
                EXPORT ACCESS
              </div>
              <div>{paid ? "VERIFIED" : "RESTRICTED"}</div>
            </div>
            <div style={metaCardStyle}>
              <div
                style={{
                  fontSize: 10,
                  letterSpacing: "0.14em",
                  marginBottom: 4,
                }}
              >
                RECORD ID
              </div>
              <div>{dossier ? formatDisplayId(dossier.id) : "UNASSIGNED"}</div>
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            <SectionOutput title="01 -- PROJECT CORE">
              <div>Track Title: {displayValue(formData.trackTitle)}</div>
              <div>Artist Name: {displayValue(formData.artistName)}</div>
              <div>Release Type: {displayValue(formData.releaseType)}</div>
            </SectionOutput>
            <div style={{ marginTop: 10 }}>
              <SectionOutput title="02 -- OWNERSHIP">
                <div>Songwriters: {displayValue(formData.songwriters)}</div>
                <div>Producers: {displayValue(formData.producers)}</div>
                <div>
                  Ownership Split: {displayValue(formData.ownershipSplit)}
                </div>
              </SectionOutput>
            </div>
            <div style={{ marginTop: 10 }}>
              <SectionOutput title="03 -- RELEASE DATA">
                <div>Release Date: {displayValue(formData.releaseDate)}</div>
                <div>Genre: {displayValue(formData.genre)}</div>
                <div>Explicit: {formData.explicit ? "Yes" : "No"}</div>
              </SectionOutput>
            </div>
            <div style={{ marginTop: 10 }}>
              <SectionOutput title="04 -- IDENTIFIERS">
                <div>ISRC: {displayOptionalValue(formData.isrc)}</div>
                <div>UPC: {displayOptionalValue(formData.upc)}</div>
              </SectionOutput>
            </div>
            <div style={{ marginTop: 10 }}>
              <SectionOutput title="05 -- DISTRIBUTION">
                <div>Platforms: {displayValue(formData.platforms)}</div>
                <div style={{ whiteSpace: "pre-wrap" }}>
                  Notes: {displayValue(formData.notes)}
                </div>
              </SectionOutput>
            </div>
          </div>
        </div>
      </section>
    );
  }

  function renderTaskPanel() {
    return (
      <div style={taskPanelGridStyle}>
        <div style={{ ...windowMetaRowStyle, justifyContent: "space-between" }}>
          <div style={recordBadgeStyle}>TASKS: {openTaskCount} OPEN</div>
          <div style={recordBadgeStyle}>
            {nextDueTask
              ? `DUE NEXT: ${getDueLabel(nextDueTask.dueDate ?? "")}`
              : "DUE NEXT: NONE"}
          </div>
        </div>

        <div style={previewRowStyle}>
          <div
            style={{ fontSize: 12, letterSpacing: "0.08em", marginBottom: 10 }}
          >
            TASKS // RELEASE OPERATIONS
          </div>
          <div className="dossier-task-form" style={taskFormRowStyle}>
            <label style={fieldBlockStyle}>
              <span style={labelTextStyle}>Task</span>
              <input
                value={taskInput}
                onChange={(event) => setTaskInput(event.target.value)}
                type="text"
                style={inputStyle}
              />
            </label>
            <label style={fieldBlockStyle}>
              <span style={labelTextStyle}>Due Date</span>
              <input
                value={taskDueDateInput}
                onChange={(event) => setTaskDueDateInput(event.target.value)}
                type="date"
                style={inputStyle}
              />
            </label>
            <label style={fieldBlockStyle}>
              <span style={labelTextStyle}>Related Area</span>
              <select
                value={taskRelatedAreaInput}
                onChange={(event) =>
                  setTaskRelatedAreaInput(
                    event.target.value as WorkspaceView | "",
                  )
                }
                style={inputStyle}
              >
                <option value="">None</option>
                <option value="core">Project Core</option>
                <option value="ownership">Ownership</option>
                <option value="release">Release Data</option>
                <option value="identifiers">Identifiers</option>
                <option value="distribution">Distribution</option>
                <option value="distribution-record">Distribution Record</option>
                <option value="registration-file">Registration File</option>
                <option value="output-panel">Verification</option>
              </select>
            </label>
            <button
              type="button"
              onClick={handleCreateTask}
              style={getButtonStyle(
                primaryButtonStyle,
                "create-task",
                !taskInput.trim(),
              )}
              disabled={!taskInput.trim()}
            >
              Add Task
            </button>
          </div>
        </div>

        <div style={taskListStyle}>
          {tasks.length === 0 ? (
            <div style={previewRowStyle}>NO TASKS IN LOCAL QUEUE.</div>
          ) : (
            tasks.map((task) => (
              <div
                className="dossier-task-row"
                key={task.id}
                style={{ ...taskRowStyle, opacity: task.completed ? 0.62 : 1 }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 11,
                      letterSpacing: "0.08em",
                      lineHeight: 1.6,
                    }}
                  >
                    {task.title}
                  </div>
                  <div style={taskMetaStyle}>
                    {task.relatedArea ? (
                      <div style={recordBadgeStyle}>
                        AREA: {getWorkspaceViewLabel(task.relatedArea)}
                      </div>
                    ) : null}
                    {task.dueDate ? (
                      <div style={recordBadgeStyle}>
                        {getDueLabel(task.dueDate)}
                      </div>
                    ) : null}
                    <div style={recordBadgeStyle}>
                      {task.completed ? "COMPLETE" : "OPEN"}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => toggleTaskComplete(task.id)}
                  style={getButtonStyle(
                    utilityButtonStyle,
                    `toggle-task-${task.id}`,
                  )}
                >
                  {task.completed ? "REOPEN" : "MARK COMPLETE"}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  function renderTasksWorkspace() {
    return (
      <section style={workspaceWindowStyle}>
        <div style={panelHeaderStyle}>
          <div className="dossier-system-label" style={panelEyebrowStyle}>
            ACTIVE WINDOW // TASKS // RELEASE OPERATIONS
          </div>
          <h2 style={panelTitleStyle}>TASKS // RELEASE OPERATIONS</h2>
          <p style={panelDescriptionStyle}>
            Internal operations file for release deadlines, follow-ups, and
            area-linked task tracking.
          </p>
        </div>

        <div style={workspaceWindowBodyStyle}>{renderTaskPanel()}</div>
      </section>
    );
  }

  function renderDirectiveBlock() {
    return (
      <div
        style={{
          ...previewRowStyle,
          border: "2px solid var(--dossier-border-strong)",
          backgroundColor:
            "color-mix(in srgb, var(--dossier-output-bg) 92%, var(--dossier-panel-surface))",
          padding: "22px 24px",
          boxShadow: isDarkMode
            ? "0 0 0 1px rgba(255,255,255,0.08), 0 0 20px rgba(255,255,255,0.05)"
            : "0 0 0 1px rgba(17,24,39,0.06), 0 0 20px rgba(17,24,39,0.08)",
        }}
      >
        <div
          className="dossier-system-label"
          style={{ ...panelEyebrowStyle, marginBottom: 8 }}
        >
          SYSTEM DIRECTIVE
        </div>
        <div
          style={{ fontSize: 13, letterSpacing: "0.05em", lineHeight: 1.85 }}
        >
          {systemDirective}
        </div>
        <div style={{ ...windowMetaRowStyle, marginTop: 12 }}>
          <div style={recordBadgeStyle}>NEXT FILE: {nextRequiredFile}</div>
          <div style={recordBadgeStyle}>
            RELEASE COMPLETION: {releaseCompletionPercentage}%
          </div>
        </div>
        <button
          type="button"
          onClick={() => openWorkspaceView(nextRequiredView)}
          style={{
            ...getButtonStyle(primaryButtonStyle, "execute-next-file"),
            marginTop: 16,
            boxShadow: isDarkMode
              ? "0 0 12px rgba(255,255,255,0.08)"
              : "0 0 12px rgba(17,24,39,0.08)",
          }}
        >
          {`> EXECUTE: OPEN ${nextRequiredFile}`}
        </button>
      </div>
    );
  }

  function getCompactFindingForView(view: WorkspaceView) {
    if (isSectionView(view)) {
      const status = sectionStatus[view];

      if (status === "COMPLETE") {
        return `${getWorkspaceViewLabel(view)} IS COMPLETE. READY FOR NEXT FILE.`;
      }

      if (status === "BLOCKED") {
        return `${getWorkspaceViewLabel(view)} IS BLOCKED. COMPLETE PROJECT CORE AND OWNERSHIP FIRST.`;
      }

      return `${getWorkspaceViewLabel(view)}: ${getSectionIssueReason(view, status).toUpperCase()}.`;
    }

    if (view === "tasks") {
      return nextDueTask
        ? `NEXT TASK DEADLINE: ${getDueLabel(nextDueTask.dueDate ?? "")}.`
        : "NO DATED TASKS IN LOCAL QUEUE.";
    }

    if (view === "split-sheet" && !canPrepareSplitSheet) {
      return "SPLIT SHEET IS BLOCKED UNTIL OWNERSHIP DATA IS COMPLETE.";
    }

    if (view === "output-panel" && !paid) {
      return "OUTPUT ACCESS IS PARTIAL. VERIFICATION IS REQUIRED FOR FINAL EXPORT.";
    }

    return primarySystemWarning
      ? `${primarySystemWarning.fixLabel.replace("OPEN ", "")} REQUIRES ATTENTION.`
      : "SYSTEM PATH IS CLEAR.";
  }

  function renderOverviewWorkspace() {
    return (
      <section style={workspaceWindowStyle}>
        <div style={panelHeaderStyle}>
          <div className="dossier-system-label" style={panelEyebrowStyle}>
            ACTIVE WINDOW // SYSTEM OVERVIEW
          </div>
          <h2 style={panelTitleStyle}>SYSTEM OVERVIEW</h2>
          <p style={panelDescriptionStyle}>
            Mounted orchestration surface for the active release environment.
            Select one file and work it to completion.
          </p>
        </div>

        <div style={workspaceWindowBodyStyle}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 1.45fr) minmax(280px, 0.9fr)",
              gap: 16,
              minHeight: 0,
            }}
          >
            <div
              style={{
                ...previewRowStyle,
                padding: "22px 24px",
                border: "2px solid var(--dossier-border-strong)",
              }}
            >
              <div
                className="dossier-system-label"
                style={{ ...panelEyebrowStyle, marginBottom: 8 }}
              >
                PRIMARY DIRECTIVE
              </div>
              <div
                style={{
                  fontSize: 14,
                  letterSpacing: "0.05em",
                  lineHeight: 1.85,
                }}
              >
                <div>{systemDirectiveState.directiveTitle}</div>
                <div
                  style={{
                    marginTop: 8,
                    color: "var(--dossier-text-secondary)",
                  }}
                >
                  {systemDirectiveState.directiveBody}
                </div>
              </div>
              <div style={{ ...windowMetaRowStyle, marginTop: 14 }}>
                <div style={recordBadgeStyle}>
                  COMPLETION: {releaseCompletionPercentage}%
                </div>
                <div style={recordBadgeStyle}>
                  ANOMALIES: {systemDirectiveState.anomalyCount}
                </div>
                <div style={recordBadgeStyle}>
                  SEVERITY: {systemDirectiveState.severity.toUpperCase()}
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
              <div style={previewRowStyle}>
                <div
                  style={{
                    fontSize: 12,
                    letterSpacing: "0.08em",
                    marginBottom: 10,
                  }}
                >
                  ACTIONS
                </div>
                <div style={{ display: "grid", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() =>
                      executeDirectiveAction(systemDirectiveState.primaryAction)
                    }
                    style={getButtonStyle(
                      primaryButtonStyle,
                      "overview-open-next",
                    )}
                  >
                    {`> ${systemDirectiveState.primaryAction.label}`}
                  </button>
                  {secondaryDirectiveAction ? (
                    <button
                      type="button"
                      onClick={() =>
                        executeDirectiveAction(secondaryDirectiveAction)
                      }
                      style={getButtonStyle(
                        unlockButtonStyle,
                        "overview-open-secondary",
                      )}
                    >
                      {`> ${secondaryDirectiveAction.label}`}
                    </button>
                  ) : null}
                </div>
              </div>

              <div style={previewRowStyle}>
                <div
                  style={{
                    fontSize: 12,
                    letterSpacing: "0.08em",
                    marginBottom: 10,
                  }}
                >
                  NEXT TARGET
                </div>
                <div
                  style={{
                    color: "var(--dossier-text-secondary)",
                    lineHeight: 1.8,
                  }}
                >
                  NEXT REQUIRED FILE: {systemDirectiveState.nextRequiredFile}
                  <br />
                  NEXT EXPORTABLE ARTIFACT:{" "}
                  {systemDirectiveState.nextAvailableArtifact ?? "NONE"}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  function renderDashboardView() {
    return renderOverviewWorkspace();
  }

  function renderArchiveView() {
    const selectedRecord =
      vaultRecords.find((record) => record.id === archiveSelectedRecordId) ??
      vaultRecords[0] ??
      null;

    const selectedRecordStatus = selectedRecord
      ? getArchiveSectionStatus(selectedRecord)
      : null;
    const selectedArtifactRecord = selectedRecord
      ? getArchiveArtifactRecord(selectedRecord)
      : null;
    const splitSheetAvailable = Boolean(
      selectedArtifactRecord &&
      selectedArtifactRecord.songwriters.length > 0 &&
      selectedArtifactRecord.producers.length > 0 &&
      parseOwnershipTotal(selectedArtifactRecord.ownershipSplit) === 100,
    );
    const distributionRecordAvailable = Boolean(
      selectedArtifactRecord &&
      hasValue(selectedArtifactRecord.trackTitle) &&
      hasValue(selectedArtifactRecord.artistName) &&
      hasValue(selectedArtifactRecord.releaseDate) &&
      hasValue(selectedArtifactRecord.genre) &&
      hasValue(selectedArtifactRecord.isrc) &&
      hasValue(selectedArtifactRecord.upc) &&
      selectedArtifactRecord.platforms.length > 0 &&
      hasValue(selectedArtifactRecord.notes),
    );
    const registrationFileAvailable = Boolean(
      selectedArtifactRecord &&
      hasValue(selectedArtifactRecord.trackTitle) &&
      hasValue(selectedArtifactRecord.artistName) &&
      hasValue(selectedArtifactRecord.ownershipSplit),
    );

    return (
      <section style={modePanelStyle}>
        <div style={panelHeaderStyle}>
          <div
            style={{ fontSize: 11, letterSpacing: "0.14em", marginBottom: 6 }}
          >
            ARCHIVE // LOCAL VAULT
          </div>
          <h2 style={{ margin: 0, fontSize: 20, letterSpacing: "0.08em" }}>
            LOCAL RECORD VAULT
          </h2>
          <p
            style={{
              margin: "8px 0 0",
              fontSize: 11,
              letterSpacing: "0.06em",
              lineHeight: 1.6,
            }}
          >
            Locally sealed records buffered in workstation storage.
          </p>
        </div>

        <div style={{ ...panelBodyStyle, padding: 0 }}>
          {vaultRecords.length === 0 ? (
            <div style={{ ...previewRowStyle, margin: 20 }}>
              <div
                style={{
                  fontSize: 12,
                  letterSpacing: "0.12em",
                  marginBottom: 8,
                }}
              >
                NO ARCHIVED RECORDS
              </div>
              <div>Generated records will appear here once saved.</div>
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "320px minmax(0, 1fr)",
                minHeight: 620,
              }}
            >
              <div
                style={{
                  borderRight: "1px solid var(--dossier-border-strong)",
                  backgroundColor: "var(--dossier-panel-bg)",
                  padding: "14px 0",
                }}
              >
                {vaultRecords.map((record) => {
                  const isSelected = selectedRecord?.id === record.id;
                  return (
                    <button
                      key={record.id}
                      type="button"
                      onClick={() => setArchiveSelectedRecordId(record.id)}
                      style={getButtonStyle(
                        {
                          width: "100%",
                          border: "none",
                          borderBottom: "1px solid var(--dossier-border)",
                          borderLeft: isSelected
                            ? "2px solid var(--dossier-border-strong)"
                            : "2px solid transparent",
                          backgroundColor: isSelected
                            ? "var(--dossier-panel-surface)"
                            : "transparent",
                          color: "var(--dossier-text-primary)",
                          padding: "14px 16px 14px 18px",
                          textAlign: "left",
                          fontFamily: "var(--dossier-font-body)",
                          borderRadius: 0,
                        },
                        `archive-record-${record.id}`,
                      )}
                    >
                      <div
                        style={{
                          fontSize: 10,
                          letterSpacing: "0.12em",
                          marginBottom: 8,
                        }}
                      >
                        {formatDisplayId(record.id)}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          letterSpacing: "0.08em",
                          lineHeight: 1.5,
                        }}
                      >
                        {displayValue(record.title)}
                      </div>
                      <div
                        style={{
                          marginTop: 4,
                          fontSize: 10,
                          color: "var(--dossier-text-secondary)",
                          lineHeight: 1.6,
                        }}
                      >
                        {displayValue(record.creator)}
                      </div>
                      <div style={{ ...windowMetaRowStyle, marginTop: 10 }}>
                        <div style={recordBadgeStyle}>
                          {formatCreatedDate(record.createdAt)}
                        </div>
                        <div style={recordBadgeStyle}>
                          {getArchiveRecordStatusLabel(record)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              <div
                style={{
                  padding: 20,
                  backgroundColor: "var(--dossier-panel-surface)",
                }}
              >
                {selectedRecord && selectedRecordStatus ? (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 14,
                    }}
                  >
                    <div style={previewRowStyle}>
                      <div
                        style={{
                          fontSize: 12,
                          letterSpacing: "0.08em",
                          marginBottom: 10,
                        }}
                      >
                        RECORD SUMMARY
                      </div>
                      <div>Title: {displayValue(selectedRecord.title)}</div>
                      <div>Artist: {displayValue(selectedRecord.creator)}</div>
                      <div>
                        Created Date:{" "}
                        {formatCreatedDate(selectedRecord.createdAt)}
                      </div>
                      <div>
                        Dossier ID: {formatDisplayId(selectedRecord.id)}
                      </div>
                    </div>

                    <div style={previewRowStyle}>
                      <div
                        style={{
                          fontSize: 12,
                          letterSpacing: "0.08em",
                          marginBottom: 10,
                        }}
                      >
                        COMPLETION STATUS
                      </div>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                          gap: 10,
                        }}
                      >
                        <div>Project Core: {selectedRecordStatus.core}</div>
                        <div>Ownership: {selectedRecordStatus.ownership}</div>
                        <div>Release Data: {selectedRecordStatus.release}</div>
                        <div>
                          Identifiers: {selectedRecordStatus.identifiers}
                        </div>
                        <div>
                          Distribution: {selectedRecordStatus.distribution}
                        </div>
                      </div>
                    </div>

                    <div style={previewRowStyle}>
                      <div
                        style={{
                          fontSize: 12,
                          letterSpacing: "0.08em",
                          marginBottom: 10,
                        }}
                      >
                        AVAILABLE ARTIFACTS
                      </div>
                      <div>
                        Split Sheet:{" "}
                        {splitSheetAvailable ? "AVAILABLE" : "UNAVAILABLE"}
                      </div>
                      <div>
                        Distribution Record:{" "}
                        {distributionRecordAvailable
                          ? "AVAILABLE"
                          : "UNAVAILABLE"}
                      </div>
                      <div>
                        Registration File:{" "}
                        {registrationFileAvailable
                          ? "AVAILABLE"
                          : "UNAVAILABLE"}
                      </div>
                      <div>Dossier PDF: AVAILABLE</div>
                    </div>

                    <div style={previewRowStyle}>
                      <div
                        style={{
                          fontSize: 12,
                          letterSpacing: "0.08em",
                          marginBottom: 10,
                        }}
                      >
                        ACTIONS
                      </div>
                      <div style={windowMetaRowStyle}>
                        <button
                          type="button"
                          onClick={() => openArchivedRecord(selectedRecord)}
                          style={getButtonStyle(
                            primaryButtonStyle,
                            `archive-open-${selectedRecord.id}`,
                          )}
                        >
                          {"> OPEN RECORD"}
                        </button>
                        <button
                          type="button"
                          onClick={() => exportDossierRecord(selectedRecord)}
                          style={getButtonStyle(
                            downloadButtonStyle,
                            `archive-export-dossier-${selectedRecord.id}`,
                          )}
                        >
                          {"> EXPORT DOSSIER"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            openArchivedRecord(selectedRecord, "split-sheet")
                          }
                          disabled={!splitSheetAvailable}
                          style={getButtonStyle(
                            downloadButtonStyle,
                            `archive-view-split-${selectedRecord.id}`,
                            !splitSheetAvailable,
                          )}
                        >
                          {"> VIEW SPLIT SHEET"}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </section>
    );
  }

  function getButtonStyle(
    baseStyle: CSSProperties,
    buttonId: string,
    disabled = false,
  ) {
    const isHovered = hoveredButton === buttonId;
    const isPressed = pressedButton === buttonId;

    return {
      ...baseStyle,
      cursor: disabled ? "not-allowed" : "pointer",
      filter:
        !disabled && isHovered
          ? isDarkMode
            ? "brightness(1.12)"
            : "invert(0.08) contrast(1.08)"
          : "none",
      transform: !disabled && isPressed ? "scale(0.98)" : "scale(1)",
      opacity: disabled ? 0.45 : isPressed && isDarkMode ? 0.92 : 1,
      transition: "filter 180ms ease-in-out, transform 120ms ease-in-out",
    } as const;
  }

  async function handleGenerate() {
    if (!criticalSectionsComplete) {
      return;
    }

    setProcessing(true);
    await new Promise((resolve) => window.setTimeout(resolve, 650));

    const nextDossier = {
      title: formData.trackTitle,
      description: buildDescription(formData),
      creator: formData.artistName,
      createdAt: new Date().toISOString(),
      id: createId(),
    };

    setDossier(nextDossier);
    setProcessing(false);
  }

  async function handleDownload() {
    if (!dossier) {
      return;
    }

    const pdfBytes = await generatePDF(dossier);
    const pdfBuffer = pdfBytes.buffer.slice(
      pdfBytes.byteOffset,
      pdfBytes.byteOffset + pdfBytes.byteLength,
    ) as ArrayBuffer;
    const blob = new Blob([pdfBuffer], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `${dossier.id}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleUnlock() {
    try {
      const response = await fetch(
        "http://localhost:4000/api/checkout/create-session",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        },
      );

      if (!response.ok) {
        const bodyText = await response.text();
        throw new Error(
          `Checkout request failed: ${response.status} ${bodyText}`,
        );
      }

      const data = await response.json();

      if (!data.url) {
        throw new Error("Checkout response did not contain a URL");
      }

      window.location.href = data.url;
    } catch (error) {
      console.error(error);
    }
  }

  function renderModuleFields(sectionId: SectionId = openSection) {
    switch (sectionId) {
      case "core":
        return (
          <div style={fieldGridStyle}>
            <label style={fieldBlockStyle}>
              <span style={labelTextStyle}>Track Title</span>
              <input
                value={formData.trackTitle}
                onChange={(event) =>
                  updateField("trackTitle", event.target.value)
                }
                type="text"
                style={inputStyle}
              />
            </label>
            <label style={fieldBlockStyle}>
              <span style={labelTextStyle}>Artist Name</span>
              <input
                value={formData.artistName}
                onChange={(event) =>
                  updateField("artistName", event.target.value)
                }
                type="text"
                style={inputStyle}
              />
            </label>
            <label style={fieldBlockStyle}>
              <span style={labelTextStyle}>Release Type</span>
              <select
                value={formData.releaseType}
                onChange={(event) =>
                  updateField("releaseType", event.target.value)
                }
                style={inputStyle}
              >
                <option value="Single">Single</option>
                <option value="EP">EP</option>
                <option value="Album">Album</option>
              </select>
            </label>
          </div>
        );
      case "ownership":
        return (
          <div style={fieldGridStyle}>
            <label style={fieldBlockStyle}>
              <span style={labelTextStyle}>Songwriters</span>
              <input
                value={formData.songwriters}
                onChange={(event) =>
                  updateField("songwriters", event.target.value)
                }
                type="text"
                style={inputStyle}
              />
            </label>
            <label style={fieldBlockStyle}>
              <span style={labelTextStyle}>Producers</span>
              <input
                value={formData.producers}
                onChange={(event) =>
                  updateField("producers", event.target.value)
                }
                type="text"
                style={inputStyle}
              />
            </label>
            <label style={fieldBlockStyle}>
              <span style={labelTextStyle}>Ownership Split</span>
              <input
                value={formData.ownershipSplit}
                onChange={(event) =>
                  updateField("ownershipSplit", event.target.value)
                }
                type="text"
                style={inputStyle}
              />
            </label>
          </div>
        );
      case "release":
        return (
          <div style={fieldGridStyle}>
            <label style={fieldBlockStyle}>
              <span style={labelTextStyle}>Release Date</span>
              <input
                value={formData.releaseDate}
                onChange={(event) =>
                  updateField("releaseDate", event.target.value)
                }
                type="date"
                style={inputStyle}
              />
            </label>
            <label style={fieldBlockStyle}>
              <span style={labelTextStyle}>Genre</span>
              <input
                value={formData.genre}
                onChange={(event) => updateField("genre", event.target.value)}
                type="text"
                style={inputStyle}
              />
            </label>
            <div style={fieldBlockStyle}>
              <div style={checkboxRowStyle}>
                <input
                  checked={formData.explicit}
                  onChange={(event) =>
                    updateField("explicit", event.target.checked)
                  }
                  type="checkbox"
                  style={{ width: 16, height: 16, margin: 0 }}
                />
                <span style={{ ...labelTextStyle, marginBottom: 0 }}>
                  Explicit Content
                </span>
              </div>
            </div>
          </div>
        );
      case "identifiers":
        return (
          <div style={fieldGridStyle}>
            <label style={fieldBlockStyle}>
              <span style={labelTextStyle}>ISRC</span>
              <input
                value={formData.isrc}
                onChange={(event) => updateField("isrc", event.target.value)}
                type="text"
                style={inputStyle}
              />
            </label>
            <label style={fieldBlockStyle}>
              <span style={labelTextStyle}>UPC</span>
              <input
                value={formData.upc}
                onChange={(event) => updateField("upc", event.target.value)}
                type="text"
                style={inputStyle}
              />
            </label>
          </div>
        );
      case "distribution":
        return (
          <div style={fieldGridStyle}>
            <label style={fieldBlockStyle}>
              <span style={labelTextStyle}>Platforms</span>
              <input
                value={formData.platforms}
                onChange={(event) =>
                  updateField("platforms", event.target.value)
                }
                type="text"
                style={inputStyle}
              />
            </label>
            <label style={fullWidthFieldStyle}>
              <span style={labelTextStyle}>Notes</span>
              <textarea
                value={formData.notes}
                onChange={(event) => updateField("notes", event.target.value)}
                style={{
                  ...inputStyle,
                  minHeight: 160,
                  resize: "vertical" as const,
                }}
              />
            </label>
          </div>
        );
      default:
        return null;
    }
  }

  function renderVerificationControls() {
    return (
      <div style={{ ...previewRowStyle, marginTop: "auto" }}>
        <div
          style={{
            fontSize: 10,
            letterSpacing: "0.08em",
            lineHeight: 1.7,
            color: "var(--dossier-text-secondary)",
          }}
        >
          Review all fields before verification. Missing identifiers can be
          completed later.
        </div>

        <div style={{ marginTop: 14 }}>
          {dossier && !processing ? (
            paid ? (
              <>
                <button
                  type="button"
                  onClick={handleDownload}
                  onMouseEnter={() => setHoveredButton("download")}
                  onMouseLeave={() => {
                    setHoveredButton(null);
                    setPressedButton(null);
                  }}
                  onMouseDown={() => setPressedButton("download")}
                  onMouseUp={() => setPressedButton(null)}
                  style={getButtonStyle(downloadButtonStyle, "download")}
                >
                  Export Record
                </button>
                <div
                  style={{
                    marginTop: 8,
                    fontSize: 10,
                    letterSpacing: "0.08em",
                    lineHeight: 1.7,
                    color: "var(--dossier-text-secondary)",
                  }}
                >
                  Verified record ready for extraction.
                </div>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleUnlock}
                  onMouseEnter={() => setHoveredButton("unlock")}
                  onMouseLeave={() => {
                    setHoveredButton(null);
                    setPressedButton(null);
                  }}
                  onMouseDown={() => setPressedButton("unlock")}
                  onMouseUp={() => setPressedButton(null)}
                  style={getButtonStyle(unlockButtonStyle, "unlock")}
                >
                  Verify Record ($5)
                </button>
                <div
                  style={{
                    marginTop: 8,
                    fontSize: 10,
                    letterSpacing: "0.08em",
                    lineHeight: 1.7,
                    color: "var(--dossier-text-secondary)",
                  }}
                >
                  Verification required for export.
                </div>
              </>
            )
          ) : (
            <div
              style={{
                fontSize: 10,
                letterSpacing: "0.08em",
                lineHeight: 1.7,
                color: "var(--dossier-text-secondary)",
              }}
            >
              {processing
                ? "Rendering output buffer. Stand by."
                : "Initialize a record to enable verification and export."}
            </div>
          )}
        </div>
      </div>
    );
  }

  function renderOperationWorkspace(
    title: string,
    commandLabel: string,
    commandId: string,
    state: CommandState,
    available: boolean,
    blockedReason: string,
    onExecute: () => void,
  ) {
    const operationView: WorkspaceView =
      commandId === "prepare-split-sheet"
        ? "split-sheet"
        : commandId === "prepare-distribution-record"
          ? "distribution-record"
          : "registration-file";
    const isSplitSheetBlocked = operationView === "split-sheet" && !available;
    const isDistributionBlocked =
      operationView === "distribution-record" && !available;
    // Declared first — all downstream computations depend on this.
    const liveArtifactRecord = getArtifactRecord();
    const splitSheetOwnershipRows = [
      {
        label: "Songwriters",
        present: splitSheetOwnershipValidation.songwritersPresent,
      },
      {
        label: "Producers",
        present: splitSheetOwnershipValidation.producersPresent,
      },
      {
        label: "Split",
        present:
          splitSheetOwnershipValidation.splitPresent &&
          splitSheetOwnershipValidation.splitTotalValid,
      },
    ];
    const distributionReadinessRows = [
      { label: "Title", present: hasValue(liveArtifactRecord.trackTitle) },
      { label: "Artist", present: hasValue(liveArtifactRecord.artistName) },
      {
        label: "Release Date",
        present: hasValue(liveArtifactRecord.releaseDate),
      },
      { label: "Genre", present: hasValue(liveArtifactRecord.genre) },
      { label: "ISRC", present: hasValue(liveArtifactRecord.isrc) },
      { label: "UPC", present: hasValue(liveArtifactRecord.upc) },
      {
        label: "Platforms",
        present: liveArtifactRecord.platforms.length > 0,
      },
      { label: "Notes", present: hasValue(liveArtifactRecord.notes) },
    ];
    const distributionMissingFields = distributionReadinessRows
      .filter((row) => !row.present)
      .map((row) => row.label);
    const splitSignatureParties = [
      ...new Set([
        ...splitSheetArtifactRecord.songwriters,
        ...splitSheetArtifactRecord.producers,
      ]),
    ].filter(Boolean);
    const splitOwnershipTotal = parseOwnershipTotal(
      splitSheetArtifactRecord.ownershipSplit,
    );
    const splitGeneratedAt = readDocumentValue(state.document, "GENERATED:");
    const splitDossierId = readDocumentValue(state.document, "DOSSIER ID:");
    const distributionArtifactPreview =
      operationView === "distribution-record"
        ? generateDistributionRecord(liveArtifactRecord)
        : null;
    const registrationArtifactPreview =
      operationView === "registration-file"
        ? generateRegistrationFile(liveArtifactRecord)
        : null;
    const operationBlockedReason =
      operationView === "split-sheet"
        ? splitSheetBlockedReason
        : operationView === "distribution-record"
          ? derivedRecordState.blockedReasonMap.distribution
          : derivedRecordState.blockedReasonMap.registration;
    const exportDisabledReason = !available
      ? (operationBlockedReason ?? getBlockedReasonText(blockedReason))
      : state.status !== "ready" || !state.document
        ? "SYSTEM: PREPARE ARTIFACT BEFORE EXPORT."
        : undefined;

    return (
      <section style={workspaceWindowStyle}>
        <div style={panelHeaderStyle}>
          <div className="dossier-system-label" style={panelEyebrowStyle}>
            ACTIVE WINDOW // {title}
          </div>
          <h2 style={panelTitleStyle}>{title}</h2>
          <p style={panelDescriptionStyle}>
            Single-file execution surface for downstream release operations.
          </p>
        </div>

        <div style={workspaceWindowBodyStyle}>
          {isSplitSheetBlocked ? (
            <div
              style={{
                ...previewRowStyle,
                border: "1px solid var(--dossier-border-strong)",
                backgroundColor: "var(--dossier-surface-muted)",
              }}
            >
              <div style={{ ...windowMetaRowStyle, marginBottom: 10 }}>
                <div style={recordBadgeStyle}>STATUS: BLOCKED</div>
                <div style={recordBadgeStyle}>
                  REASON: OWNERSHIP DATA REQUIRED
                </div>
              </div>
              {splitSheetMissingFields.length > 0 ? (
                <div
                  className="dossier-system-label"
                  style={{
                    marginBottom: 10,
                    fontSize: 10,
                    letterSpacing: "0.12em",
                    color: "var(--dossier-text-secondary)",
                  }}
                >
                  MISSING: {splitSheetMissingFields.join(" // ").toUpperCase()}
                </div>
              ) : null}
              <button
                type="button"
                onClick={() => openWorkspaceView("ownership")}
                onMouseEnter={() => setHoveredButton("split-open-ownership")}
                onMouseLeave={() => {
                  setHoveredButton(null);
                  setPressedButton(null);
                }}
                onMouseDown={() => setPressedButton("split-open-ownership")}
                onMouseUp={() => setPressedButton(null)}
                style={getButtonStyle(
                  primaryButtonStyle,
                  "split-open-ownership",
                )}
              >
                {"> OPEN OWNERSHIP"}
              </button>
              <div
                className="dossier-system-label"
                style={{
                  marginTop: 10,
                  fontSize: 10,
                  letterSpacing: "0.12em",
                  color: "var(--dossier-text-secondary)",
                }}
              >
                SYSTEM: Type "open ownership" in terminal to continue.
              </div>
              <div style={{ ...previewRowStyle, marginTop: 10 }}>
                {splitSheetOwnershipRows.map((row) => (
                  <div key={row.label}>
                    {row.label}: {row.present ? "PRESENT" : "MISSING"}
                  </div>
                ))}
              </div>
            </div>
          ) : isDistributionBlocked ? (
            <div
              style={{
                ...previewRowStyle,
                border: "1px solid var(--dossier-border-strong)",
                backgroundColor: "var(--dossier-surface-muted)",
              }}
            >
              <div style={{ ...windowMetaRowStyle, marginBottom: 10 }}>
                <div style={recordBadgeStyle}>STATUS: BLOCKED</div>
                <div style={recordBadgeStyle}>
                  REASON: RELEASE + IDENTIFIER + DISTRIBUTION DATA REQUIRED
                </div>
              </div>
              {distributionMissingFields.length > 0 ? (
                <div
                  className="dossier-system-label"
                  style={{
                    marginBottom: 10,
                    fontSize: 10,
                    letterSpacing: "0.12em",
                    color: "var(--dossier-text-secondary)",
                  }}
                >
                  MISSING:{" "}
                  {distributionMissingFields.join(" // ").toUpperCase()}
                </div>
              ) : null}
              <div style={windowMetaRowStyle}>
                <button
                  type="button"
                  onClick={() => openWorkspaceView("release")}
                  onMouseEnter={() => setHoveredButton("dist-open-release")}
                  onMouseLeave={() => {
                    setHoveredButton(null);
                    setPressedButton(null);
                  }}
                  onMouseDown={() => setPressedButton("dist-open-release")}
                  onMouseUp={() => setPressedButton(null)}
                  style={getButtonStyle(
                    primaryButtonStyle,
                    "dist-open-release",
                  )}
                >
                  {"> OPEN RELEASE DATA"}
                </button>
                <button
                  type="button"
                  onClick={() => openWorkspaceView("identifiers")}
                  onMouseEnter={() => setHoveredButton("dist-open-identifiers")}
                  onMouseLeave={() => {
                    setHoveredButton(null);
                    setPressedButton(null);
                  }}
                  onMouseDown={() => setPressedButton("dist-open-identifiers")}
                  onMouseUp={() => setPressedButton(null)}
                  style={getButtonStyle(
                    primaryButtonStyle,
                    "dist-open-identifiers",
                  )}
                >
                  {"> OPEN IDENTIFIERS"}
                </button>
                <button
                  type="button"
                  onClick={() => openWorkspaceView("distribution")}
                  onMouseEnter={() =>
                    setHoveredButton("dist-open-distribution")
                  }
                  onMouseLeave={() => {
                    setHoveredButton(null);
                    setPressedButton(null);
                  }}
                  onMouseDown={() => setPressedButton("dist-open-distribution")}
                  onMouseUp={() => setPressedButton(null)}
                  style={getButtonStyle(
                    primaryButtonStyle,
                    "dist-open-distribution",
                  )}
                >
                  {"> OPEN DISTRIBUTION"}
                </button>
              </div>
              <div
                className="dossier-system-label"
                style={{
                  marginTop: 10,
                  fontSize: 10,
                  letterSpacing: "0.12em",
                  color: "var(--dossier-text-secondary)",
                }}
              >
                SYSTEM: Complete all required fields, then return here to
                execute.
              </div>
              <div style={{ ...previewRowStyle, marginTop: 10 }}>
                {distributionReadinessRows.map((row) => (
                  <div key={row.label}>
                    {row.label}: {row.present ? "PRESENT" : "MISSING"}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={onExecute}
              onMouseEnter={() => setHoveredButton(commandId)}
              onMouseLeave={() => {
                setHoveredButton(null);
                setPressedButton(null);
              }}
              onMouseDown={() => setPressedButton(commandId)}
              onMouseUp={() => setPressedButton(null)}
              disabled={!available || state.status === "processing"}
              style={getCommandButtonStyle(commandId, state, available)}
            >
              <div style={commandBodyStyle}>
                <div
                  style={{
                    fontSize: 12,
                    letterSpacing: "0.12em",
                    lineHeight: 1.4,
                  }}
                >
                  {">"} EXECUTE: {commandLabel}
                  <span style={terminalCursorStyle} aria-hidden="true">
                    _
                  </span>
                </div>
                <div
                  style={{
                    fontSize: 10,
                    letterSpacing: "0.14em",
                    color: "var(--dossier-text-secondary)",
                  }}
                >
                  STATUS: {getCommandStatusLabel(state, available)}
                </div>
                {state.status === "ready" ? (
                  <div
                    className="dossier-system-label"
                    style={{ fontSize: 10, letterSpacing: "0.12em" }}
                  >
                    TRACE LOGGED
                  </div>
                ) : null}
                {!available ? (
                  <div
                    style={{
                      fontSize: 10,
                      letterSpacing: "0.08em",
                      color: "var(--dossier-text-primary)",
                    }}
                  >
                    {getBlockedReasonText(blockedReason)}
                  </div>
                ) : null}
              </div>
            </button>
          )}

          {renderArtifactExportControls(
            operationView,
            state,
            isSplitSheetBlocked
              ? {
                  forceVisible: true,
                  forceDisabled: true,
                  disabledReason: "SYSTEM BLOCK: OWNERSHIP DATA REQUIRED.",
                }
              : isDistributionBlocked
                ? {
                    forceVisible: true,
                    forceDisabled: true,
                    disabledReason:
                      derivedRecordState.blockedReasonMap.distribution ??
                      "SYSTEM BLOCK: DISTRIBUTION DATA INCOMPLETE.",
                  }
                : {
                    forceVisible: true,
                    forceDisabled: !available || state.status !== "ready",
                    disabledReason: exportDisabledReason,
                  },
          )}

          <div
            style={{
              ...previewRowStyle,
              marginTop: 12,
              border: "1px solid var(--dossier-border-strong)",
              backgroundColor: "var(--dossier-surface-muted)",
            }}
          >
            <div
              className="dossier-system-label"
              style={{
                fontSize: 10,
                letterSpacing: "0.12em",
                marginBottom: 10,
              }}
            >
              ARTIFACT REVIEW
            </div>

            {operationView === "split-sheet" ? (
              <>
                <div style={{ ...windowMetaRowStyle, marginBottom: 10 }}>
                  <div style={recordBadgeStyle}>
                    REVIEW STATUS: {available ? "READY" : "BLOCKED"}
                  </div>
                  <div style={recordBadgeStyle}>
                    VALIDATION: {splitOwnershipTotal}%
                    {splitOwnershipTotal === 100
                      ? " // VERIFIED"
                      : " // INVALID"}
                  </div>
                </div>
                <div>
                  Dossier ID:{" "}
                  {displayValue(splitDossierId ?? dossier?.id ?? "")}
                </div>
                <div>
                  Generated:{" "}
                  {displayValue(
                    splitGeneratedAt ??
                      (state.status === "ready"
                        ? "ready for export"
                        : "pending"),
                  )}
                </div>
                <div>
                  Track Title:{" "}
                  {displayValue(splitSheetArtifactRecord.trackTitle)}
                </div>
                <div>
                  Artist: {displayValue(splitSheetArtifactRecord.artistName)}
                </div>
                <div>
                  Collaborators:{" "}
                  {splitSignatureParties.length > 0
                    ? splitSignatureParties.join("; ")
                    : "N/A"}
                </div>
                <div>
                  Ownership Percentages:{" "}
                  {displayValue(splitSheetArtifactRecord.ownershipSplit)}
                </div>
                <div>
                  Signature Parties:{" "}
                  {splitSignatureParties.length > 0
                    ? splitSignatureParties.join("; ")
                    : "N/A"}
                </div>
                {!available && operationBlockedReason ? (
                  <div
                    style={{
                      marginTop: 8,
                      fontSize: 10,
                      letterSpacing: "0.08em",
                      color: "var(--dossier-text-secondary)",
                    }}
                  >
                    {operationBlockedReason}
                  </div>
                ) : null}
              </>
            ) : null}

            {operationView === "distribution-record" &&
            distributionArtifactPreview ? (
              <>
                <div style={{ ...windowMetaRowStyle, marginBottom: 10 }}>
                  <div style={recordBadgeStyle}>
                    REVIEW STATUS: {available ? "READY" : "BLOCKED"}
                  </div>
                  <div style={recordBadgeStyle}>
                    PREP STATUS:{" "}
                    {state.status === "ready" ? "GENERATED" : "PENDING"}
                  </div>
                </div>
                <div>
                  Title: {displayValue(distributionArtifactPreview.title)}
                </div>
                <div>
                  Artist: {displayValue(distributionArtifactPreview.artist)}
                </div>
                <div>
                  Release Date:{" "}
                  {displayValue(distributionArtifactPreview.releaseDate)}
                </div>
                <div>
                  Genre: {displayValue(distributionArtifactPreview.genre)}
                </div>
                <div>
                  Explicit:{" "}
                  {distributionArtifactPreview.explicit ? "Yes" : "No"}
                </div>
                <div>
                  ISRC: {displayValue(distributionArtifactPreview.ISRC)}
                </div>
                <div>UPC: {displayValue(distributionArtifactPreview.UPC)}</div>
                <div>
                  Platforms:{" "}
                  {distributionArtifactPreview.platforms.length > 0
                    ? distributionArtifactPreview.platforms.join("; ")
                    : "N/A"}
                </div>
                <div>
                  Notes: {displayValue(distributionArtifactPreview.notes)}
                </div>
                {!available && operationBlockedReason ? (
                  <div
                    style={{
                      marginTop: 8,
                      fontSize: 10,
                      letterSpacing: "0.08em",
                      color: "var(--dossier-text-secondary)",
                    }}
                  >
                    {operationBlockedReason}
                  </div>
                ) : null}
              </>
            ) : null}

            {operationView === "registration-file" &&
            registrationArtifactPreview ? (
              <>
                <div style={{ ...windowMetaRowStyle, marginBottom: 10 }}>
                  <div style={recordBadgeStyle}>
                    REVIEW STATUS: {available ? "READY" : "BLOCKED"}
                  </div>
                  <div style={recordBadgeStyle}>
                    PREP STATUS:{" "}
                    {state.status === "ready" ? "GENERATED" : "PENDING"}
                  </div>
                </div>
                <div style={{ marginBottom: 8 }}>Ownership Fields</div>
                <div>
                  Songwriters:{" "}
                  {registrationArtifactPreview.proRegistration.songwriters
                    .length > 0
                    ? registrationArtifactPreview.proRegistration.songwriters.join(
                        "; ",
                      )
                    : "N/A"}
                </div>
                <div>
                  Producers:{" "}
                  {registrationArtifactPreview.proRegistration.producers
                    .length > 0
                    ? registrationArtifactPreview.proRegistration.producers.join(
                        "; ",
                      )
                    : "N/A"}
                </div>
                <div>
                  Ownership Split:{" "}
                  {displayValue(
                    registrationArtifactPreview.proRegistration.ownershipSplit,
                  )}
                </div>
                <div style={{ margin: "10px 0 8px" }}>
                  Release + Identifier Data
                </div>
                <div>
                  Release Date:{" "}
                  {displayValue(
                    registrationArtifactPreview.rightsTracking.releaseDate,
                  )}
                </div>
                <div>
                  Genre:{" "}
                  {displayValue(
                    registrationArtifactPreview.rightsTracking.genre,
                  )}
                </div>
                <div>
                  ISRC:{" "}
                  {displayValue(
                    registrationArtifactPreview.rightsTracking.isrc,
                  )}
                </div>
                <div>
                  UPC:{" "}
                  {displayValue(registrationArtifactPreview.rightsTracking.upc)}
                </div>
                <div>
                  Explicit:{" "}
                  {registrationArtifactPreview.rightsTracking.explicit
                    ? "Yes"
                    : "No"}
                </div>
                <div>
                  Notes:{" "}
                  {displayValue(
                    registrationArtifactPreview.rightsTracking.notes,
                  )}
                </div>
                {!available && operationBlockedReason ? (
                  <div
                    style={{
                      marginTop: 8,
                      fontSize: 10,
                      letterSpacing: "0.08em",
                      color: "var(--dossier-text-secondary)",
                    }}
                  >
                    {operationBlockedReason}
                  </div>
                ) : null}
              </>
            ) : null}
          </div>

          {renderCommandResult(state, title)}
        </div>
      </section>
    );
  }

  function renderActiveWorkspace(view: WorkspaceView = activeWorkspaceView) {
    if (isSectionView(view)) {
      const module = modules.find((entry) => entry.id === view) ?? modules[0];
      const sectionFinding = getCompactFindingForView(view);
      const isNextRequiredWindow = nextRequiredView === view;

      return (
        <section style={workspaceWindowStyle}>
          <div style={panelHeaderStyle}>
            <div className="dossier-system-label" style={panelEyebrowStyle}>
              ACTIVE WINDOW // {module.title}
            </div>
            <h2 style={panelTitleStyle}>{module.title}</h2>
            <p style={panelDescriptionStyle}>{module.description}</p>
          </div>

          <div style={workspaceWindowBodyStyle}>
            <div
              style={{
                ...previewRowStyle,
                padding: "20px 22px",
                border: "2px solid var(--dossier-border-strong)",
              }}
            >
              <div
                className="dossier-system-label"
                style={{ ...panelEyebrowStyle, marginBottom: 8 }}
              >
                {isNextRequiredWindow
                  ? "PRIMARY DIRECTIVE"
                  : "WINDOW DIRECTIVE"}
              </div>
              <div
                style={{
                  fontSize: 13,
                  letterSpacing: "0.05em",
                  lineHeight: 1.8,
                }}
              >
                {isNextRequiredWindow
                  ? systemDirective
                  : `Maintain ${module.title.toLowerCase()} and resolve any remaining gaps inside this file.`}
              </div>
              <div style={{ ...windowMetaRowStyle, marginTop: 12 }}>
                <div style={recordBadgeStyle}>
                  STATUS: {sectionStatus[view]}
                </div>
              </div>
              <div
                style={{
                  marginTop: 10,
                  fontSize: 10,
                  letterSpacing: "0.08em",
                  lineHeight: 1.7,
                  color: "var(--dossier-text-secondary)",
                }}
              >
                {sectionFinding}
              </div>
            </div>

            {renderModuleFields(view)}

            <div style={actionPanelStyle}>
              <div
                style={{
                  marginBottom: 12,
                  fontSize: 10,
                  letterSpacing: "0.08em",
                  lineHeight: 1.7,
                  color: "var(--dossier-text-secondary)",
                }}
              >
                Work stays inside this file until the required fields are
                complete. Use the rail or terminal to change files.
              </div>
              <button
                type="button"
                onClick={handleGenerate}
                onMouseEnter={() => setHoveredButton("generate")}
                onMouseLeave={() => {
                  setHoveredButton(null);
                  setPressedButton(null);
                }}
                onMouseDown={() => setPressedButton("generate")}
                onMouseUp={() => setPressedButton(null)}
                disabled={!canInitializeRecord}
                style={getButtonStyle(
                  primaryButtonStyle,
                  "generate",
                  !canInitializeRecord,
                )}
              >
                {processing
                  ? "Processing Record..."
                  : "System Action: Initialize Record"}
              </button>
            </div>
          </div>
        </section>
      );
    }

    switch (view) {
      case "creative-space":
        return renderOverviewWorkspace();
      case "dashboard-overview":
        return renderOverviewWorkspace();
      case "tasks":
        return renderTasksWorkspace();
      case "dossier-record":
        return renderDossierView();
      case "split-sheet":
        return renderOperationWorkspace(
          "SPLIT SHEET // OWNERSHIP STRUCTURE",
          "PREPARE SPLIT SHEET",
          "prepare-split-sheet",
          splitSheetState,
          canPrepareSplitSheet,
          "ownership data required",
          handlePrepareSplitSheet,
        );
      case "distribution-record":
        return renderOperationWorkspace(
          "DISTRIBUTION RECORD // SUBMISSION STRUCTURE",
          "PREPARE DISTRIBUTION RECORD",
          "prepare-distribution-record",
          distributionRecordState,
          canPrepareDistributionRecord,
          "release data and identifiers required",
          handlePrepareDistributionRecord,
        );
      case "registration-file":
        return renderOperationWorkspace(
          "REGISTRATION FILE // RIGHTS TRACKING",
          "PREPARE REGISTRATION FILE",
          "prepare-registration-file",
          registrationFileState,
          canPrepareRegistrationFile,
          "core record and ownership required",
          handlePrepareRegistrationFile,
        );
      case "output-panel":
        return (
          <section style={workspaceWindowStyle}>
            <div style={panelHeaderStyle}>
              <div className="dossier-system-label" style={panelEyebrowStyle}>
                ACTIVE WINDOW // EXPORT PANEL
              </div>
              <h2 style={panelTitleStyle}>OUTPUT PANEL</h2>
              <p style={panelDescriptionStyle}>
                Export, verification, and downstream document access for the
                active release.
              </p>
            </div>

            <div style={workspaceWindowBodyStyle}>
              <div style={windowMetaRowStyle}>
                <div style={recordBadgeStyle}>
                  {dossier ? "RECORD BUFFERED" : "NO RECORD BUFFERED"}
                </div>
                <div style={recordBadgeStyle}>
                  {paid ? "EXPORT CLEARANCE" : "VERIFICATION REQUIRED"}
                </div>
              </div>
              <div style={previewRowStyle}>
                <div
                  style={{
                    fontSize: 12,
                    letterSpacing: "0.08em",
                    marginBottom: 8,
                  }}
                >
                  ARTIFACT OUTPUTS
                </div>
                <div>
                  SPLIT SHEET:{" "}
                  {splitSheetState.status === "ready" ? "GENERATED" : "PENDING"}
                </div>
                <div>
                  DISTRIBUTION RECORD:{" "}
                  {distributionRecordState.status === "ready"
                    ? "GENERATED"
                    : "PENDING"}
                </div>
                <div>
                  REGISTRATION FILE:{" "}
                  {registrationFileState.status === "ready"
                    ? "GENERATED"
                    : "PENDING"}
                </div>
              </div>
              <div style={windowMetaRowStyle}>
                {splitSheetState.status === "ready" ? (
                  <button
                    type="button"
                    onClick={exportSplitSheetArtifact}
                    style={getButtonStyle(
                      downloadButtonStyle,
                      "output-export-split",
                    )}
                  >
                    {"> EXPORT: SPLIT SHEET"}
                  </button>
                ) : null}
                {distributionRecordState.status === "ready" ? (
                  <button
                    type="button"
                    onClick={exportDistributionRecordArtifact}
                    style={getButtonStyle(
                      downloadButtonStyle,
                      "output-export-distribution",
                    )}
                  >
                    {"> EXPORT: DISTRIBUTION RECORD"}
                  </button>
                ) : null}
                {registrationFileState.status === "ready" ? (
                  <button
                    type="button"
                    onClick={exportRegistrationFileArtifact}
                    style={getButtonStyle(
                      downloadButtonStyle,
                      "output-export-registration",
                    )}
                  >
                    {"> EXPORT: REGISTRATION FILE"}
                  </button>
                ) : null}
              </div>
              {renderVerificationControls()}
            </div>
          </section>
        );
      case "vault":
        return renderArchiveView();
      default:
        return renderDossierView();
    }
  }

  function renderSystemBrain() {
    return (
      <div style={brainShellStyle}>
        <div style={brainBodyStyle}>
          <div style={brainCardStyle}>
            <div className="dossier-system-label" style={panelEyebrowStyle}>
              CURRENT DIRECTIVE
            </div>
            <div style={{ fontSize: 12, letterSpacing: "0.08em" }}>
              {systemDirectiveState.directiveTitle}
            </div>
            <div
              style={{
                fontSize: 10,
                lineHeight: 1.8,
                color: "var(--dossier-text-secondary)",
              }}
            >
              {systemDirectiveState.directiveBody}
            </div>
          </div>

          <div style={brainCardStyle}>
            <div className="dossier-system-label" style={panelEyebrowStyle}>
              MONITOR
            </div>
            <div style={{ fontSize: 10, lineHeight: 1.8 }}>
              SEVERITY: {systemDirectiveState.severity.toUpperCase()}
            </div>
            <div style={{ fontSize: 10, lineHeight: 1.8 }}>
              NEXT REQUIRED FILE: {systemDirectiveState.nextRequiredFile}
            </div>
            <div style={{ fontSize: 10, lineHeight: 1.8 }}>
              NEXT EXPORTABLE ARTIFACT:{" "}
              {systemDirectiveState.nextAvailableArtifact ?? "NONE"}
            </div>
            <div
              style={{
                fontSize: 10,
                lineHeight: 1.8,
                color: "var(--dossier-text-secondary)",
              }}
            >
              {systemDirectiveState.dueTasksSummary}
            </div>
          </div>

          <div style={brainCardStyle}>
            <div className="dossier-system-label" style={panelEyebrowStyle}>
              ACTIONS
            </div>
            <div style={{ display: "grid", gap: 8 }}>
              <button
                type="button"
                onClick={() =>
                  executeDirectiveAction(systemDirectiveState.primaryAction)
                }
                style={getButtonStyle(
                  primaryButtonStyle,
                  "monitor-primary-action",
                )}
              >
                {`> ${systemDirectiveState.primaryAction.label}`}
              </button>
              {secondaryDirectiveAction ? (
                <button
                  type="button"
                  onClick={() =>
                    executeDirectiveAction(secondaryDirectiveAction)
                  }
                  style={getButtonStyle(
                    unlockButtonStyle,
                    "monitor-secondary-action",
                  )}
                >
                  {`> ${secondaryDirectiveAction.label}`}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    );
  }

  function renderExplorer() {
    return (
      <aside className="dossier-system-rail" style={explorerShellStyle}>
        <div style={explorerHeaderStyle} />
        <nav
          className="dossier-system-rail-body"
          style={explorerBodyStyle}
          aria-label="System rail"
        >
          {activeEnvironmentWindows.map((item, index) => {
            const isActive = activeWorkspaceView === item.view;
            const railButtonId = `system-rail-${item.view}`;

            return (
              <button
                key={item.view}
                type="button"
                title={item.label}
                aria-label={item.label}
                data-rail-label={item.label}
                data-rail-group-break={
                  index === 6 || index === 8 ? "true" : undefined
                }
                className="dossier-system-rail-button"
                onClick={() => openWorkspaceView(item.view)}
                onMouseEnter={() => setHoveredButton(railButtonId)}
                onMouseLeave={() => {
                  setHoveredButton(null);
                  setPressedButton(null);
                }}
                onMouseDown={() => setPressedButton(railButtonId)}
                onMouseUp={() => setPressedButton(null)}
                style={getButtonStyle(
                  {
                    border: "none",
                    backgroundColor: "transparent",
                    color: isActive
                      ? "var(--dossier-text-primary)"
                      : "var(--dossier-text-secondary)",
                    padding: "0",
                    width: "100%",
                    minHeight: 54,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: item.glyph.length > 1 ? 9 : 18,
                    letterSpacing: item.glyph.length > 1 ? "0.12em" : "0",
                    fontFamily: "var(--dossier-font-body)",
                    boxShadow: isActive
                      ? "inset 2px 0 0 var(--dossier-text-primary)"
                      : "inset 2px 0 0 transparent",
                  },
                  railButtonId,
                )}
              >
                <span aria-hidden="true">{item.glyph}</span>
              </button>
            );
          })}
        </nav>
      </aside>
    );
  }

  async function submitTerminalCommand(command: string) {
    const normalizedCommand = command.trim();
    if (!normalizedCommand) {
      return;
    }

    setTerminalInput("");
    setTerminalSuggestionIndex(-1);
    appendTerminalEntries([{ type: "input", text: `> ${normalizedCommand}` }]);
    setIsProcessingTerminalCommand(true);

    const result = await executeCommand(normalizedCommand);

    if (result.clearHistory) {
      setTerminalHistory([{ type: "system", text: result.text }]);
    } else {
      appendTerminalEntries([{ type: result.type, text: result.text }]);
    }

    setIsProcessingTerminalCommand(false);
  }

  function applyTerminalSuggestion(entry: TerminalCommandCatalogEntry) {
    setTerminalInput(entry.command);
    window.requestAnimationFrame(() => {
      terminalInputRef.current?.focus();
    });
  }

  function handleTerminalInputKeyDown(
    event: ReactKeyboardEvent<HTMLInputElement>,
  ) {
    if (terminalSuggestions.length === 0) {
      return;
    }

    if (event.key === "Tab") {
      event.preventDefault();
      const nextSuggestion = activeTerminalSuggestion ?? topTerminalSuggestion;
      if (nextSuggestion) {
        applyTerminalSuggestion(nextSuggestion);
      }
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setTerminalSuggestionIndex((current) => {
        if (current < 0) {
          return 0;
        }

        return (current + 1) % terminalSuggestions.length;
      });
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setTerminalSuggestionIndex((current) => {
        if (current < 0) {
          return terminalSuggestions.length - 1;
        }

        return (
          (current - 1 + terminalSuggestions.length) %
          terminalSuggestions.length
        );
      });
      return;
    }

    if (event.key === "Enter") {
      const selectedSuggestion = activeTerminalSuggestion;
      if (!selectedSuggestion) {
        return;
      }

      event.preventDefault();
      void submitTerminalCommand(
        selectedSuggestion.executeValue ?? selectedSuggestion.command,
      );
    }
  }

  async function handleTerminalSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const command = terminalInput.trim();
    if (!command) {
      return;
    }

    await submitTerminalCommand(command);
  }

  function renderTerminalWindow() {
    return (
      <div
        style={{
          ...terminalShellStyle,
          position: "relative",
          inset: "auto",
          right: "auto",
          bottom: "auto",
          width: "100%",
          maxWidth: "none",
          minHeight: 0,
          height: "100%",
        }}
      >
        <div
          className="dossier-terminal-output"
          ref={terminalOutputRef}
          style={{ ...terminalOutputStyle, maxHeight: "none", flex: 1 }}
        >
          {terminalHistory.map((entry, index) => (
            <div
              key={`${entry.type}-${entry.text}-${index}`}
              style={{
                ...terminalEntryStyle,
                color:
                  entry.type === "error"
                    ? "var(--dossier-warning-text)"
                    : entry.type === "input"
                      ? "var(--dossier-text-primary)"
                      : "var(--dossier-text-secondary)",
              }}
            >
              <div>{entry.text}</div>
            </div>
          ))}
          {isProcessingTerminalCommand ? (
            <div
              style={{
                ...terminalEntryStyle,
                color: "var(--dossier-text-secondary)",
              }}
            >
              <div>SYSTEM PROCESSING COMMAND...</div>
            </div>
          ) : null}
          {terminalHistory.length === 0 ? (
            <div
              style={{
                ...terminalEntryStyle,
                color: "var(--dossier-text-secondary)",
              }}
            >
              <div>TERMINAL HISTORY EMPTY.</div>
            </div>
          ) : null}
        </div>

        {terminalSuggestions.length > 0 ? (
          <div style={terminalSuggestionPanelStyle}>
            {terminalSuggestions.map((suggestion, index) => {
              const suggestionButtonId = `terminal-suggestion-${index}`;
              const isSelected = terminalSuggestionIndex === index;

              return (
                <button
                  key={`${suggestion.command}-${index}`}
                  type="button"
                  onClick={() => applyTerminalSuggestion(suggestion)}
                  onMouseEnter={() => setTerminalSuggestionIndex(index)}
                  onMouseDown={() => setPressedButton(suggestionButtonId)}
                  onMouseUp={() => setPressedButton(null)}
                  style={getButtonStyle(
                    {
                      ...terminalSuggestionButtonStyle,
                      borderColor: isSelected
                        ? "var(--dossier-border-strong)"
                        : "transparent",
                      color: isSelected
                        ? "var(--dossier-text-primary)"
                        : "var(--dossier-text-secondary)",
                    },
                    suggestionButtonId,
                  )}
                >
                  <div>{suggestion.command}</div>
                  <div style={{ fontSize: 9, opacity: 0.78 }}>
                    {suggestion.description}
                  </div>
                </button>
              );
            })}
          </div>
        ) : showTerminalSystemHint ? (
          <div style={terminalHintStyle}>{terminalSystemHint}</div>
        ) : null}

        <form
          className="dossier-terminal-input-row"
          onSubmit={handleTerminalSubmit}
          style={terminalInputRowStyle}
        >
          <div
            className="dossier-terminal-prompt"
            style={{ fontSize: 12, letterSpacing: "0.14em" }}
          >
            {">"}
          </div>
          <input
            className="dossier-terminal-input"
            ref={terminalInputRef}
            value={terminalInput}
            onChange={(event) => {
              setTerminalInput(event.target.value);
              setTerminalSuggestionIndex(-1);
            }}
            onKeyDown={handleTerminalInputKeyDown}
            placeholder="ENTER SYSTEM COMMAND"
            style={{
              ...inputStyle,
              border: "none",
              padding: "0",
              backgroundColor: "transparent",
              flex: 1,
            }}
          />
        </form>
      </div>
    );
  }

  function renderDesktopWindowContent(view: DesktopWindowView) {
    if (view === "terminal") {
      return renderTerminalWindow();
    }

    if (view === "monitor") {
      return renderSystemBrain();
    }

    return renderActiveWorkspace(view);
  }

  function renderDesktopIcons() {
    return (
      <nav
        className="dossier-desktop-icons"
        aria-label="Desktop files and apps"
        style={{
          opacity: isDirectiveDominant ? 0.58 : isWorkingDominant ? 0.72 : 1,
          transition: "opacity 180ms ease",
        }}
      >
        {desktopIconItems.map((item) => {
          const iconState = desktopIconStateMap[item.view];
          const isActive = iconState === "active";
          const isFocused = focusedDesktopWindow?.view === item.view;
          const iconButtonId = `desktop-icon-${item.view}`;
          const iconMeta = getDesktopIconMeta(item.view);
          const isBursting = Boolean(
            desktopResponsiveBursts[`icon:${item.view}`],
          );

          return (
            <button
              key={item.view}
              type="button"
              className="dossier-desktop-icon"
              data-system-state={iconState}
              data-burst={isBursting ? "true" : "false"}
              data-focused={isFocused ? "true" : "false"}
              onClick={() => handleDesktopIconClick(item.view)}
              onMouseEnter={() => setHoveredButton(iconButtonId)}
              onMouseLeave={() => {
                setHoveredButton(null);
                setPressedButton(null);
              }}
              onMouseDown={() => setPressedButton(iconButtonId)}
              onMouseUp={() => setPressedButton(null)}
              style={getButtonStyle(
                {
                  border: isActive
                    ? "1px solid var(--dossier-border-strong)"
                    : "1px solid color-mix(in srgb, var(--dossier-border) 18%, transparent)",
                  backgroundColor: isActive
                    ? "color-mix(in srgb, var(--dossier-panel-surface) 84%, transparent)"
                    : "color-mix(in srgb, var(--dossier-panel-surface) 22%, transparent)",
                  color:
                    iconState === "ready" || iconState === "active"
                      ? "var(--dossier-text-primary)"
                      : iconState === "blocked"
                        ? "var(--dossier-text-secondary)"
                        : "var(--dossier-text-primary)",
                  opacity: iconState === "blocked" ? 0.62 : 1,
                  width: 118,
                  minHeight: 110,
                  padding: "12px 11px 10px",
                  display: "flex",
                  flexDirection: "column" as const,
                  alignItems: "flex-start",
                  justifyContent: "flex-start",
                  gap: 12,
                  borderRadius: 0,
                  textAlign: "left" as const,
                },
                iconButtonId,
              )}
            >
              <span className="dossier-desktop-icon-glyph" aria-hidden="true">
                {item.glyph}
              </span>
              <span className="dossier-desktop-icon-label">{item.label}</span>
              <span className="dossier-desktop-icon-meta">{iconMeta}</span>
            </button>
          );
        })}
      </nav>
    );
  }

  function renderDesktopDock() {
    return (
      <nav
        className="dossier-desktop-dock"
        aria-label="Desktop launcher"
        style={{
          opacity: isDirectiveDominant ? 0.64 : isWorkingDominant ? 0.78 : 1,
          transition: "opacity 180ms ease",
        }}
      >
        {desktopDockItems.map((item) => {
          const windowId = getDesktopWindowId(item.view);
          const matchingWindow = desktopWindows.find(
            (windowRecord) => windowRecord.id === windowId,
          );
          const isOpen = matchingWindow?.state === "open";
          const isMinimized = matchingWindow?.state === "minimized";
          const isFocused = focusedDesktopWindow?.view === item.view;
          const dockState = desktopDockStateMap[item.view];
          const isDockBursting = Boolean(
            desktopResponsiveBursts[`dock:${item.view}`],
          );
          const dockButtonId = `dock-${item.view}`;

          return (
            <button
              key={item.view}
              type="button"
              className="dossier-desktop-dock-button"
              data-system-state={dockState}
              data-burst={isDockBursting ? "true" : "false"}
              data-focused={isFocused ? "true" : "false"}
              onClick={() => openDesktopWindow(item.view)}
              onMouseEnter={() => setHoveredButton(dockButtonId)}
              onMouseLeave={() => {
                setHoveredButton(null);
                setPressedButton(null);
              }}
              onMouseDown={() => setPressedButton(dockButtonId)}
              onMouseUp={() => setPressedButton(null)}
              style={getButtonStyle(
                {
                  border: isOpen
                    ? "1px solid color-mix(in srgb, var(--dossier-border-strong) 52%, transparent)"
                    : "1px solid color-mix(in srgb, var(--dossier-border) 24%, transparent)",
                  backgroundColor: isOpen
                    ? "color-mix(in srgb, var(--dossier-panel-surface) 88%, transparent)"
                    : "color-mix(in srgb, var(--dossier-panel-bg) 52%, transparent)",
                  color:
                    dockState === "ready" || dockState === "active"
                      ? "var(--dossier-text-primary)"
                      : dockState === "blocked"
                        ? "var(--dossier-text-secondary)"
                        : "var(--dossier-text-primary)",
                  opacity: dockState === "blocked" ? 0.68 : 1,
                  minWidth: 60,
                  padding: "8px 10px 7px",
                  display: "flex",
                  flexDirection: "column" as const,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 5,
                  borderRadius: 0,
                },
                dockButtonId,
              )}
            >
              <span aria-hidden="true">{item.glyph}</span>
              <span
                className="dossier-desktop-dock-label"
                style={{
                  fontSize: 8,
                  letterSpacing: "0.16em",
                  textTransform: "uppercase" as const,
                }}
              >
                {item.label}
              </span>
              <span
                className="dossier-desktop-dock-indicator"
                data-state={
                  isOpen ? "open" : isMinimized ? "minimized" : "closed"
                }
              />
            </button>
          );
        })}
      </nav>
    );
  }

  function renderManagedWindow(windowRecord: DesktopWindowRecord) {
    if (windowRecord.state !== "open") {
      return null;
    }

    const isFocused = focusedWindowId === windowRecord.id;
    const isPrimaryWorkWindow = primaryWorkWindowId === windowRecord.id;
    const minFrame = getWindowMinFrame(windowRecord.view);
    const frameStyle = windowRecord.isExpanded
      ? {
          top: 18,
          left: 180,
          width: "calc(100% - 220px)",
          height: "calc(100% - 112px)",
        }
      : {
          top: windowRecord.frame.y,
          left: windowRecord.frame.x,
          width: windowRecord.frame.width,
          height: windowRecord.frame.height,
        };

    const isDirectiveTarget = directiveWindowHighlightId === windowRecord.id;
    const shouldRecede =
      (!isFocused &&
        !isDirectiveTarget &&
        ((focusPreset === "blocked-guidance-mode" && !isPrimaryWorkWindow) ||
          (focusPreset === "active-work-mode" && !isPrimaryWorkWindow))) ||
      (isDirectiveDominant && !isFocused && !isDirectiveTarget);

    return (
      <article
        key={windowRecord.id}
        className="dossier-desktop-window"
        data-focused={isFocused ? "true" : "false"}
        data-directive-target={isDirectiveTarget ? "true" : "false"}
        style={{
          position: "absolute",
          ...frameStyle,
          zIndex: windowRecord.zIndex,
          display: "flex",
          flexDirection: "column",
          minWidth: minFrame.width,
          minHeight: minFrame.height,
          border:
            isFocused || isDirectiveTarget
              ? "1px solid var(--dossier-border-strong)"
              : "1px solid color-mix(in srgb, var(--dossier-border) 34%, transparent)",
          backgroundColor:
            "color-mix(in srgb, var(--dossier-panel-surface) 92%, var(--dossier-shell-bg))",
          boxShadow:
            isFocused || isDirectiveTarget
              ? "0 0 0 1px color-mix(in srgb, var(--dossier-border-strong) 24%, transparent), 0 10px 18px color-mix(in srgb, var(--dossier-text-primary) 7%, transparent)"
              : "0 0 0 1px color-mix(in srgb, var(--dossier-border) 12%, transparent)",
          opacity: shouldRecede
            ? 0.52
            : isFocused || isDirectiveTarget
              ? 1
              : 0.8,
          overflow: "hidden",
          pointerEvents: "auto",
          transition:
            "opacity 180ms ease, box-shadow 180ms ease, border-color 180ms ease",
        }}
        onMouseDown={() => focusDesktopWindow(windowRecord.id)}
      >
        <div
          className="dossier-window-titlebar"
          data-dragging={
            draggingWindowId === windowRecord.id ? "true" : "false"
          }
          style={terminalWindowHeaderStyle}
          onPointerDown={(event) =>
            handleWindowTitlePointerDown(windowRecord, event)
          }
        >
          <div
            className="dossier-window-title-copy"
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
              gap: 4,
              minWidth: 0,
            }}
          >
            <span
              className="dossier-system-label"
              style={{
                ...panelEyebrowStyle,
                marginBottom: 0,
                fontSize: 8,
                letterSpacing: "0.18em",
              }}
            >
              {windowRecord.view === "terminal"
                ? "APP // TERMINAL"
                : windowRecord.view === "monitor"
                  ? "APP // MONITOR"
                  : "FILE // WORKSPACE"}
            </span>
            <strong
              className="dossier-window-title"
              style={{
                fontSize: 12,
                letterSpacing: "0.1em",
                whiteSpace: "nowrap" as const,
                fontWeight: 400,
              }}
            >
              {windowRecord.title}
            </strong>
          </div>

          <div style={terminalWindowControlsStyle}>
            <button
              type="button"
              onClick={() => minimizeDesktopWindow(windowRecord.id)}
              style={getButtonStyle(
                terminalControlButtonStyle,
                `minimize-${windowRecord.id}`,
              )}
            >
              MIN
            </button>
            <button
              type="button"
              onClick={() => toggleDesktopWindowExpand(windowRecord.id)}
              style={getButtonStyle(
                terminalControlButtonStyle,
                `expand-${windowRecord.id}`,
              )}
            >
              {windowRecord.isExpanded ? "RESTORE" : "FIT"}
            </button>
            <button
              type="button"
              onClick={() => closeDesktopWindow(windowRecord.id)}
              style={getButtonStyle(
                terminalControlButtonStyle,
                `close-${windowRecord.id}`,
              )}
            >
              CLOSE
            </button>
          </div>
        </div>

        <div style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
          {renderDesktopWindowContent(windowRecord.view)}
        </div>

        {windowRecord.isExpanded ? null : (
          <>
            <div
              className="dossier-window-resize-handle dossier-window-resize-handle-right"
              onPointerDown={(event) =>
                handleWindowResizePointerDown(windowRecord, "right", event)
              }
            />
            <div
              className="dossier-window-resize-handle dossier-window-resize-handle-bottom"
              onPointerDown={(event) =>
                handleWindowResizePointerDown(windowRecord, "bottom", event)
              }
            />
            <div
              className="dossier-window-resize-handle dossier-window-resize-handle-corner"
              onPointerDown={(event) =>
                handleWindowResizePointerDown(windowRecord, "corner", event)
              }
            />
          </>
        )}
      </article>
    );
  }

  function renderDesktopSystemDirectivePanel() {
    const severityLabel = systemDirectiveState.severity.toUpperCase();
    const statusToneColor =
      systemDirectiveState.severity === "blocked"
        ? "var(--dossier-warning-text)"
        : systemDirectiveState.severity === "ready"
          ? "var(--dossier-text-primary)"
          : "var(--dossier-text-secondary)";

    return (
      <aside
        style={{
          ...desktopSystemDirectivePanelStyle,
          position: "relative",
          left: "auto",
          right: "auto",
          top: "auto",
          bottom: "auto",
          width: "100%",
          maxWidth: "100%",
          zIndex: "auto",
          padding: "6px 0 8px 10px",
          backgroundColor: "transparent",
          border: "none",
          borderLeft: "1px solid rgba(232,233,231,0.35)",
          opacity: isTerminalFocusMode
            ? 0.52
            : isDirectiveDominant
              ? 1
              : isWorkingDominant
                ? 0.66
                : 0.86,
          boxShadow: "none",
          transition: "opacity 180ms ease",
        }}
        data-pulse={systemPulseToken}
        aria-label="System directive"
      >
        <div className="dossier-system-label" style={panelEyebrowStyle}>
          GLOBAL SYSTEM DIRECTIVE
        </div>
        <div
          style={{
            ...recordBadgeStyle,
            width: "fit-content",
            color: statusToneColor,
            border: "none",
            background: "transparent",
            padding: 0,
          }}
        >
          STATE: {severityLabel}
        </div>
        <div
          style={{
            ...recordBadgeStyle,
            width: "fit-content",
            opacity: systemPulseToken % 2 === 0 ? 0.58 : 1,
            transition: "opacity 220ms ease",
            border: "none",
            background: "transparent",
            padding: 0,
          }}
        >
          SIGNAL: LIVE
        </div>
        <strong
          style={{ fontSize: 12, letterSpacing: "0.1em", fontWeight: 500 }}
        >
          {systemDirectiveState.directiveTitle}
        </strong>
        <div style={{ fontSize: 10, lineHeight: 1.7, letterSpacing: "0.08em" }}>
          {systemDirectiveState.directiveBody}
        </div>
        <div
          style={{
            ...windowMetaRowStyle,
            gap: 6,
            borderTop: "1px solid rgba(232,233,231,0.14)",
            paddingTop: 6,
          }}
        >
          <div style={recordBadgeStyle}>
            NEXT: {systemDirectiveState.nextRequiredFile}
          </div>
          <div style={recordBadgeStyle}>
            PROGRESS: {releaseCompletionPercentage}%
          </div>
          <div style={recordBadgeStyle}>STATUS: {recordStatus}</div>
        </div>
        {directiveMissingFieldLines.length > 0 ? (
          <div
            style={{
              ...previewRowStyle,
              margin: 0,
              border: "none",
              background: "transparent",
              padding: "6px 0",
              borderTop: "1px solid rgba(232,233,231,0.14)",
            }}
          >
            <div
              className="dossier-system-label"
              style={{ ...panelEyebrowStyle, marginBottom: 6 }}
            >
              MISSING / BLOCKED SIGNALS
            </div>
            {directiveMissingFieldLines.map((line) => (
              <div
                key={line}
                style={{ fontSize: 9, letterSpacing: "0.1em", lineHeight: 1.6 }}
              >
                {line}
              </div>
            ))}
          </div>
        ) : null}
        <div style={{ ...windowMetaRowStyle, gap: 6 }}>
          <button
            type="button"
            onClick={() =>
              handleDirectivePanelAction(systemDirectiveState.primaryAction)
            }
            style={getButtonStyle(
              {
                ...headerControlButtonStyle,
                border: "none",
                borderLeft: "1px solid rgba(232,233,231,0.45)",
                padding: "3px 0 3px 8px",
                fontSize: 9,
                letterSpacing: "0.16em",
              },
              "desktop-directive-open-next",
            )}
          >
            {`> ${systemDirectiveState.primaryAction.label}`}
          </button>
          {systemDirectiveState.secondaryActions.map((action) => (
            <button
              key={`${action.label}-${action.target}`}
              type="button"
              onClick={() => handleDirectivePanelAction(action)}
              style={getButtonStyle(
                {
                  ...headerControlButtonStyle,
                  border: "none",
                  borderLeft: "1px solid rgba(232,233,231,0.32)",
                  padding: "3px 0 3px 8px",
                  fontSize: 9,
                  letterSpacing: "0.16em",
                  opacity: 0.78,
                },
                `desktop-directive-secondary-${action.label}`,
              )}
            >
              {`> ${action.label}`}
            </button>
          ))}
        </div>
      </aside>
    );
  }

  function renderUnifiedProjectContextPanel() {
    if (!activeProject) {
      return null;
    }

    return (
      <section
        style={{
          ...unifiedProjectContextPanelStyle,
          position: "relative",
          left: "auto",
          right: "auto",
          top: "auto",
          bottom: "auto",
          width: "100%",
          maxWidth: "100%",
          zIndex: "auto",
          padding: "5px 0 8px 10px",
          backgroundColor: "transparent",
          border: "none",
          borderLeft: "1px solid rgba(232,233,231,0.22)",
          opacity: isTerminalFocusMode ? 0.56 : isDirectiveDominant ? 0.72 : 1,
          boxShadow: "none",
          transition: "opacity 180ms ease",
        }}
      >
        <div className="dossier-system-label" style={panelEyebrowStyle}>
          ACTIVE SESSION
        </div>
        <div style={{ fontSize: 12, letterSpacing: "0.1em" }}>
          {activeProject.metadata.name}
        </div>
        <div
          style={{
            ...windowMetaRowStyle,
            gap: 6,
            borderTop: "1px solid rgba(232,233,231,0.12)",
            paddingTop: 5,
          }}
        >
          <div style={recordBadgeStyle}>SESSION: {sessionStateLabel}</div>
          <div style={recordBadgeStyle}>
            MODE: {activeSystemMode.toUpperCase()}
          </div>
          <div style={recordBadgeStyle}>
            PRESET: {focusPreset.toUpperCase()}
          </div>
          <div style={recordBadgeStyle}>
            TYPE: {activeProject.metadata.projectType.toUpperCase()}
          </div>
          <div style={recordBadgeStyle}>
            PROGRESS: {releaseCompletionPercentage}%
          </div>
          <div style={recordBadgeStyle}>STATUS: {recordStatus}</div>
          {activeProject.metadata.projectType === "album" ? (
            <div style={recordBadgeStyle}>
              ACTIVE TRACK:{" "}
              {(activeProjectTrack?.title || "TRACK")
                .toUpperCase()
                .slice(0, 28)}
            </div>
          ) : null}
        </div>
        <div style={{ ...windowMetaRowStyle, gap: 6 }}>
          <button
            type="button"
            onClick={() => openWorkspaceView("core")}
            style={getButtonStyle(
              {
                ...headerControlButtonStyle,
                border: "none",
                borderLeft: "1px solid rgba(232,233,231,0.35)",
                padding: "3px 0 3px 8px",
              },
              "desktop-project-anchor",
            )}
          >
            {"> OPEN PROJECT CORE"}
          </button>
        </div>
        {activeProject.metadata.projectType === "album" ? (
          <div style={{ ...previewRowStyle, margin: 0 }}>
            <div
              className="dossier-system-label"
              style={{ ...panelEyebrowStyle, marginBottom: 6 }}
            >
              TRACKS
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {activeProject.tracks.map((track, index) => {
                const isActiveTrack = activeProject.activeTrackId === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      handleActiveTrackSelect(track.id);
                    }}
                    style={getButtonStyle(
                      isActiveTrack ? secondaryButtonStyle : utilityButtonStyle,
                      `project-anchor-track-${track.id}`,
                    )}
                  >
                    {`T${String(index + 1).padStart(2, "0")}`}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  handleAddAlbumTrack();
                }}
                style={getButtonStyle(
                  utilityButtonStyle,
                  "project-anchor-add-track",
                )}
              >
                + TRACK
              </button>
            </div>
          </div>
        ) : null}
      </section>
    );
  }

  function renderDesktopContextMenu() {
    if (!desktopContextMenu) {
      return null;
    }

    return (
      <div
        style={{
          ...desktopContextMenuStyle,
          left: desktopContextMenu.x,
          top: desktopContextMenu.y,
        }}
        onPointerDown={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => handleDesktopContextAction("open-terminal")}
          style={getButtonStyle(
            desktopContextMenuButtonStyle,
            "desktop-context-open-terminal",
          )}
        >
          OPEN TERMINAL
        </button>
        <button
          type="button"
          onClick={() => handleDesktopContextAction("open-archive")}
          style={getButtonStyle(
            desktopContextMenuButtonStyle,
            "desktop-context-open-archive",
          )}
        >
          OPEN ARCHIVE
        </button>
        <button
          type="button"
          onClick={() => handleDesktopContextAction("open-signal")}
          style={getButtonStyle(
            desktopContextMenuButtonStyle,
            "desktop-context-open-signal",
          )}
        >
          OPEN SIGNAL
        </button>
        <button
          type="button"
          onClick={() => handleDesktopContextAction("open-system")}
          style={getButtonStyle(
            desktopContextMenuButtonStyle,
            "desktop-context-open-system",
          )}
        >
          OPEN SYSTEM
        </button>
      </div>
    );
  }

  function renderSearchOverlay() {
    if (!isSearchOverlayOpen) {
      return null;
    }

    return (
      <div
        style={searchOverlayShellStyle}
        onClick={() => setIsSearchOverlayOpen(false)}
      >
        <div
          style={searchOverlayPanelStyle}
          onClick={(event) => event.stopPropagation()}
        >
          <div
            style={{
              padding: "12px 14px",
              borderBottom: "1px solid var(--dossier-border)",
            }}
          >
            <div className="dossier-system-label" style={panelEyebrowStyle}>
              GLOBAL SEARCH // CMD+K
            </div>
            <input
              ref={searchInputRef}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search projects, tracks, tasks"
              style={{ ...inputStyle, textTransform: "none" }}
            />
          </div>
          <div
            style={{
              overflowY: "auto",
              padding: "10px 12px",
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            {globalSearchResults.length === 0 ? (
              <div style={{ ...previewRowStyle, margin: 0 }}>
                {searchQuery.trim().length === 0
                  ? "Type to search across projects, tracks, and tasks."
                  : "No matches found."}
              </div>
            ) : (
              globalSearchResults.map((result) => (
                <button
                  key={result.id}
                  type="button"
                  onClick={() => handleSearchResultSelect(result)}
                  style={getButtonStyle(
                    {
                      ...desktopContextMenuButtonStyle,
                      border:
                        "1px solid color-mix(in srgb, var(--dossier-border) 24%, transparent)",
                      padding: "9px 10px",
                    },
                    `search-result-${result.id}`,
                  )}
                >
                  <div style={{ fontSize: 10, letterSpacing: "0.1em" }}>
                    {result.title}
                  </div>
                  <div
                    style={{
                      fontSize: 8,
                      letterSpacing: "0.12em",
                      color: "var(--dossier-text-secondary)",
                    }}
                  >
                    {result.subtitle}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }


  return (
    <main
      className={isDarkMode ? "dossier-page dark-mode" : "dossier-page"}
      style={pageStyle}
    >
      <AmbientField isDarkMode={isDarkMode} />
      <style>
        {`@keyframes dossierCursorBlink {
          0%, 49% { opacity: 1; }
          50%, 100% { opacity: 0; }
        }
        @keyframes dossierSignalPulse {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 1; }
        }`}
      </style>
      {shouldShowProjectLauncher ? (
        <Dashboard onSelectProject={handleSelectProject} />
      ) : (
        <div
          className="dossier-shell dossier-os-shell"
          data-system-tone={systemDirectiveState.severity}
          data-terminal-focus={isTerminalFocusMode ? "true" : "false"}
          style={{
            ...appShellStyle,
            filter: isWarmMode ? "sepia(0.12) saturate(0.94)" : "none",
            paddingTop: 32,
          }}
        >
          <header
            className="dossier-os-top-chrome"
            style={{
              ...topBarStyle,
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              zIndex: 50,
              height: 32,
              minHeight: 32,
              padding: "0 10px",
              borderBottom: "1px solid rgba(232,233,231,0.2)",
              backgroundColor: "#000000",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                minWidth: 260,
                flex: "0 0 420px",
              }}
            >
              <button
                type="button"
                onClick={() => setIsLaunchpadOpen((current) => !current)}
                style={getButtonStyle(
                  {
                    border: "1px solid var(--dossier-text-primary)",
                    background: "#000000",
                    color: "var(--dossier-text-primary)",
                    width: 24,
                    height: 24,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 0,
                    fontSize: 10,
                    letterSpacing: "0.1em",
                  },
                  "topbar-launchpad-toggle",
                )}
              >
                [L]
              </button>
              <span
                style={{
                  fontSize: 11,
                  letterSpacing: "0.16em",
                  color: "var(--dossier-text-primary)",
                }}
              >
                DOSSIER OS
              </span>
              <span
                style={{
                  fontSize: 9,
                  letterSpacing: "0.12em",
                  color: "rgba(232,233,231,0.56)",
                }}
              >
                {creatorSignature}
              </span>
              <div
                style={{
                  width: 1,
                  height: 12,
                  background: "rgba(232,233,231,0.22)",
                }}
              />
              {[
                { id: "file", label: "FILE", action: () => handleOpenProjectLauncher() },
                {
                  id: "compose",
                  label: "COMPOSE",
                  action: () => openDesktopWindow("core", { source: "user", preset: "active-work-mode" }),
                },
                {
                  id: "manage",
                  label: "MANAGE",
                  action: () => openDesktopWindow("tasks", { source: "user", preset: "utility-mode" }),
                },
              ].map((menuItem) => (
                <button
                  key={menuItem.id}
                  type="button"
                  onClick={menuItem.action}
                  style={getButtonStyle(
                    {
                      border: "none",
                      background: "transparent",
                      color: "rgba(232,233,231,0.74)",
                      fontSize: 9,
                      letterSpacing: "0.16em",
                      padding: "0 2px",
                      cursor: "pointer",
                    },
                    `rvr-session-menu-${menuItem.id}`,
                  )}
                >
                  {menuItem.label}
                </button>
              ))}
            </div>

            <div
              style={{
                ...headerCenterColumnStyle,
                minWidth: 0,
              }}
            >
              <span
                style={{
                  fontSize: 10,
                  letterSpacing: "0.16em",
                  color: "rgba(232,233,231,0.7)",
                }}
              >
                SESSION // {desktopElapsedDisplay}
              </span>
            </div>

            <div
              style={{
                ...headerRightColumnStyle,
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minWidth: 420,
                flex: "0 0 420px",
              }}
            >
              <span style={{ fontSize: 10, letterSpacing: "0.12em" }}>
                DIRECTIVE:{" "}
                <span style={{ color: "#B8960C" }}>
                  {operatorDirective || "STANDBY"}
                </span>
              </span>
              <span
                style={{
                  fontSize: 9,
                  letterSpacing: "0.14em",
                  color: isTerminalFocusMode
                    ? "var(--dossier-text-primary)"
                    : "rgba(232,233,231,0.56)",
                }}
              >
                MODE: {isTerminalFocusMode ? "DIRECT ACCESS" : "OVERVIEW"}
              </span>
              <span
                style={{
                  color: "#880808",
                  fontSize: 10,
                  animation: "dossierSignalPulse 1.1s ease-in-out infinite",
                }}
              >
                ●
              </span>
              <span
                style={{
                  fontSize: 10,
                  letterSpacing: "0.12em",
                  color: "rgba(232,233,231,0.7)",
                }}
              >
                SIGNAL ON
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontSize: 10,
                  letterSpacing: "0.12em",
                  color: "var(--dossier-text-primary)",
                }}
              >
                {desktopClock24h}
              </span>
            </div>
          </header>

          {isLaunchpadOpen ? (
            <>
              <div
                onClick={() => setIsLaunchpadOpen(false)}
                style={{
                  position: "fixed",
                  inset: 0,
                  zIndex: 55,
                  background: "transparent",
                }}
              />
              <aside
                style={{
                  position: "fixed",
                  left: 10,
                  bottom: 42,
                  width: 420,
                  maxHeight: "66vh",
                  border: "1px solid rgba(232,233,231,0.35)",
                  background: "#000000",
                  zIndex: 56,
                  display: "flex",
                  flexDirection: "column",
                  boxShadow: "0 20px 40px rgba(0,0,0,0.6)",
                }}
              >
                <div
                  style={{
                    padding: "10px 12px",
                    borderBottom: "1px solid rgba(232,233,231,0.2)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontSize: 10, letterSpacing: "0.16em" }}>
                    // LAUNCHPAD
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsLaunchpadOpen(false)}
                    style={getButtonStyle(
                      {
                        border: "1px solid var(--dossier-text-primary)",
                        background: "#000000",
                        color: "var(--dossier-text-primary)",
                        width: 22,
                        height: 22,
                        padding: 0,
                        fontSize: 10,
                      },
                      "drawer-close",
                    )}
                  >
                    X
                  </button>
                </div>
                <div style={{ padding: 12, overflowY: "auto", display: "grid", gap: 14 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
                    {rvrLauncherApps.map((app) => (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => {
                          if (app.id === "terminal") {
                            handleQuickLaunchOpen("terminal");
                          } else {
                            handleQuickLaunchOpen(app.id);
                          }
                          setIsLaunchpadOpen(false);
                        }}
                        style={getButtonStyle(
                          {
                            border: "1px solid var(--dossier-text-primary)",
                            background: "#000000",
                            color: "var(--dossier-text-primary)",
                            padding: "10px 8px",
                            fontSize: 9,
                            letterSpacing: "0.14em",
                            textAlign: "left",
                            display: "grid",
                            gap: 4,
                          },
                          `drawer-app-${app.id}`,
                        )}
                      >
                        <span style={{ fontSize: 8, opacity: 0.62 }}>{app.tag}</span>
                        <span>{app.label}</span>
                      </button>
                    ))}
                  </div>

                  <div style={{ borderTop: "1px solid rgba(232,233,231,0.15)", paddingTop: 12 }}>
                    <div style={{ fontSize: 9, letterSpacing: "0.14em", marginBottom: 8, color: "rgba(232,233,231,0.6)" }}>
                      QUICK LINKS
                    </div>
                    <div style={{ display: "grid", gap: 6 }}>
                      {["PROJECTS", "SEARCH", "FULLSCREEN"].map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => {
                            if (item === "PROJECTS") {
                              handleOpenProjectLauncher();
                            } else if (item === "SEARCH") {
                              setIsSearchOverlayOpen(true);
                            } else if (item === "FULLSCREEN") {
                              void toggleFullScreen();
                            }
                          }}
                          style={getButtonStyle(
                            {
                              border: "1px solid rgba(232,233,231,0.3)",
                              background: "#000000",
                              color: "var(--dossier-text-primary)",
                              padding: "8px 10px",
                              fontSize: 9,
                              letterSpacing: "0.12em",
                              textAlign: "left",
                            },
                            `drawer-link-${item.toLowerCase().replace(/\s+/g, "-")}`,
                          )}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ borderTop: "1px solid rgba(232,233,231,0.15)", paddingTop: 12 }}>
                    <div style={{ fontSize: 9, letterSpacing: "0.14em", marginBottom: 8, color: "rgba(232,233,231,0.6)" }}>
                      SESSION TASKS
                    </div>
                    <div style={{ display: "grid", gap: 6 }}>
                      {drawerDirectives.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleDrawerDirectiveItem(item.id)}
                          style={getButtonStyle(
                            {
                              border: "1px solid rgba(232,233,231,0.22)",
                              background: "#000000",
                              color: item.done
                                ? "rgba(232,233,231,0.45)"
                                : "var(--dossier-text-primary)",
                              padding: "8px 10px",
                              fontSize: 9,
                              letterSpacing: "0.1em",
                              textAlign: "left",
                            },
                            `drawer-directive-${item.id}`,
                          )}
                        >
                          [{item.done ? "X" : " "}] {item.text}
                        </button>
                      ))}
                    </div>
                    <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                      <input
                        value={drawerDirectiveInput}
                        onChange={(event) =>
                          setDrawerDirectiveInput(event.target.value)
                        }
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            addDrawerDirectiveItem();
                          }
                        }}
                        placeholder="+ ADD TASK"
                        style={{
                          ...inputStyle,
                          flex: 1,
                          background: "transparent",
                          border: "none",
                          borderBottom: "1px solid rgba(232,233,231,0.45)",
                          padding: "6px 4px",
                        }}
                      />
                    </div>
                  </div>
                </div>
              </aside>
            </>
          ) : null}

          <div
            className="dossier-workspace-shell dossier-os-layout"
            style={{
              ...workspaceShellStyle,
              padding: "0",
              display: "grid",
              gridTemplateRows: "minmax(0, 1fr) auto auto",
              gridTemplateColumns:
                activeSystemMode === "box"
                  ? "220px minmax(0, 1.7fr) 250px"
                  : "220px minmax(0, 1.9fr) 310px",
              gap: 0,
            }}
          >
            <aside
              className="dossier-os-left-rail"
              data-system-tone={systemDirectiveState.severity}
              style={{
                gridRow: "1 / 3",
                borderRight:
                  "1px solid color-mix(in srgb, var(--dossier-border-strong) 36%, transparent)",
                backgroundColor:
                  "color-mix(in srgb, var(--dossier-panel-bg) 92%, var(--dossier-shell-bg))",
                display: "flex",
                flexDirection: "column",
                minHeight: 0,
                overflow: "hidden",
                opacity: isTerminalFocusMode ? 0.82 : 1,
                filter: isTerminalFocusMode
                  ? "brightness(0.86) saturate(0.84)"
                  : "none",
                transition: "opacity 220ms ease, filter 220ms ease",
              }}
            >
              <div
                className="dossier-os-project-block"
                style={{
                  padding: "8px 8px 7px",
                  borderBottom: "1px solid var(--dossier-border)",
                }}
              >
                <div className="dossier-system-label" style={panelEyebrowStyle}>
                  WORKSPACE INDEX
                </div>
                <div
                  style={{
                    fontSize: 10,
                    letterSpacing: "0.08em",
                    lineHeight: 1.5,
                  }}
                >
                  PROJECT: {activeProject?.metadata.name ?? "UNSET"}
                  <br />
                  TYPE:{" "}
                  {activeProject?.metadata.projectType.toUpperCase() ?? "UNSET"}
                  <br />
                  STATUS: {projectStatusLabel}
                </div>
              </div>
              {activeProject?.metadata.projectType === "album" ? (
                <div
                  className="dossier-os-track-block"
                  style={{
                    padding: "6px 7px",
                    borderBottom: "1px solid var(--dossier-border)",
                    display: "grid",
                    gap: 4,
                  }}
                >
                  <div
                    className="dossier-system-label"
                    style={{ ...panelEyebrowStyle, marginBottom: 0 }}
                  >
                    TRACKS
                  </div>
                  <div
                    style={{ display: "flex", flexDirection: "column", gap: 3 }}
                  >
                    {activeProject.tracks.map((track, index) => {
                      const isTrackActive =
                        activeProject.activeTrackId === track.id;
                      return (
                        <button
                          key={track.id}
                          type="button"
                          className="dossier-os-track-item"
                          onClick={() => handleActiveTrackSelect(track.id)}
                          style={getButtonStyle(
                            {
                              ...utilityButtonStyle,
                              justifyContent: "space-between",
                              width: "100%",
                              borderColor: isTrackActive
                                ? "var(--dossier-border-strong)"
                                : "transparent",
                              backgroundColor: isTrackActive
                                ? "color-mix(in srgb, var(--dossier-panel-surface) 78%, transparent)"
                                : "transparent",
                              textAlign: "left",
                              padding: "4px 6px",
                            },
                            `rail-track-${track.id}`,
                          )}
                        >
                          <span>{`T${String(index + 1).padStart(2, "0")}`}</span>
                          <span
                            style={{
                              opacity: 0.76,
                              maxWidth: 130,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {track.title || "Untitled"}
                          </span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={handleAddAlbumTrack}
                      style={getButtonStyle(
                        utilityButtonStyle,
                        "rail-add-track",
                      )}
                    >
                      + TRACK
                    </button>
                  </div>
                </div>
              ) : null}
              <div
                className="dossier-os-explorer-groups"
                style={{
                  padding: "5px 5px 8px",
                  overflowY: "auto",
                  display: "grid",
                  gap: 6,
                }}
              >
                {explorerRailGroups.map((group) => (
                  <div
                    className="dossier-os-explorer-group"
                    key={group.title}
                    style={{ display: "grid", gap: 2 }}
                  >
                    <div
                      className="dossier-system-label"
                      style={{
                        ...panelEyebrowStyle,
                        marginBottom: 1,
                        opacity: 0.38,
                      }}
                    >
                      {group.title}
                    </div>
                    {group.entries.map((entry) => {
                      const state = desktopIconStateMap[entry.view];
                      const isActiveEntry = activeWorkspaceView === entry.view;
                      const markerColor =
                        state === "active"
                          ? "var(--dossier-text-primary)"
                          : state === "ready"
                            ? "var(--dossier-border-strong)"
                            : state === "blocked"
                              ? "var(--dossier-warning-text)"
                              : "color-mix(in srgb, var(--dossier-border) 64%, transparent)";

                      return (
                        <button
                          key={entry.view}
                          type="button"
                          className="dossier-os-explorer-item"
                          data-explorer-state={state}
                          onClick={() =>
                            openWorkspaceView(entry.view, {
                              source: "user",
                              preset:
                                entry.view === "dashboard-overview"
                                  ? "overview-mode"
                                  : "active-work-mode",
                            })
                          }
                          style={getButtonStyle(
                            {
                              ...desktopContextMenuButtonStyle,
                              border: isActiveEntry
                                ? "1px solid var(--dossier-border-strong)"
                                : "1px solid transparent",
                              borderLeft: isActiveEntry
                                ? "2px solid var(--dossier-border-strong)"
                                : "2px solid transparent",
                              backgroundColor: isActiveEntry
                                ? "color-mix(in srgb, var(--dossier-panel-surface) 82%, transparent)"
                                : "transparent",
                              justifyContent: "space-between",
                              width: "100%",
                              color:
                                state === "blocked"
                                  ? "var(--dossier-warning-text)"
                                  : "var(--dossier-text-primary)",
                              opacity: state === "blocked" ? 0.7 : 0.92,
                              padding: "5px 6px",
                            },
                            `explorer-entry-${entry.view}`,
                          )}
                        >
                          <span
                            className="dossier-os-explorer-item-label"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                            }}
                          >
                            <span
                              aria-hidden="true"
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: "50%",
                                backgroundColor: markerColor,
                                boxShadow:
                                  state === "ready"
                                    ? "0 0 10px color-mix(in srgb, var(--dossier-border-strong) 60%, transparent)"
                                    : "none",
                              }}
                            />
                            <span>{entry.label}</span>
                          </span>
                          <span
                            className="dossier-os-explorer-item-state"
                            style={{
                              fontSize: 8,
                              letterSpacing: "0.14em",
                              opacity: 0.66,
                            }}
                          >
                            {state.toUpperCase()}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </aside>

            <section
              className="dossier-os-main-canvas"
              data-system-tone={systemDirectiveState.severity}
              style={{
                gridColumn: 2,
                gridRow: 1,
                position: "relative",
                minHeight: 0,
                overflow: "hidden",
                filter:
                  isTerminalFocusMode
                    ? "brightness(0.78) contrast(0.86) saturate(0.84)"
                    : "none",
                opacity: isTerminalFocusMode ? 0.62 : 1,
                transition: "filter 220ms ease, opacity 220ms ease",
                background: isDarkMode
                  ? isWarmMode
                    ? "radial-gradient(circle at 18% 20%, rgba(255,219,179,0.05), transparent 30%), linear-gradient(180deg, rgba(255,224,192,0.03), transparent 40%), color-mix(in srgb, var(--dossier-shell-bg) 92%, #2a1f16)"
                    : "radial-gradient(circle at 18% 20%, rgba(255,255,255,0.03), transparent 30%), linear-gradient(180deg, rgba(255,255,255,0.015), transparent 40%), color-mix(in srgb, var(--dossier-shell-bg) 92%, black)"
                  : isWarmMode
                    ? "radial-gradient(circle at 18% 20%, rgba(255,222,186,0.22), transparent 28%), linear-gradient(180deg, rgba(255,236,214,0.18), transparent 44%), color-mix(in srgb, var(--dossier-shell-bg) 94%, #d9c2a4)"
                    : "radial-gradient(circle at 18% 20%, rgba(255,255,255,0.17), transparent 28%), linear-gradient(180deg, rgba(255,255,255,0.22), transparent 44%), color-mix(in srgb, var(--dossier-shell-bg) 94%, #cbd5e1)",
                cursor: "crosshair",
              }}
            >
              {activeSystemMode === "box" ? (
                <section
                  className="dossier-os-box-stage"
                  style={{
                    ...windowCardStyle,
                    margin: 16,
                    minHeight: "calc(100% - 32px)",
                    display: "flex",
                    flexDirection: "column",
                    gap: 14,
                  }}
                >
                  <div style={panelEyebrowStyle}>BOX MODE</div>
                  <h2
                    style={{
                      margin: 0,
                      fontWeight: 400,
                      letterSpacing: "0.12em",
                    }}
                  >
                    BOX // CREATIVE NOTES
                  </h2>
                  <textarea
                    value={boxNotes}
                    onChange={(event) => setBoxNotes(event.target.value)}
                    placeholder="Write creative notes, concepts, lyrics cues, or production ideas..."
                    style={{
                      ...inputStyle,
                      minHeight: 240,
                      flex: 1,
                      resize: "vertical",
                      textTransform: "none",
                      letterSpacing: "0.04em",
                      lineHeight: 1.7,
                    }}
                  />
                </section>
              ) : (
                <section
                  className="dossier-os-workstage"
                  style={{
                    padding: 14,
                    minHeight: "100%",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "flex-end",
                  }}
                >
                  <div
                    className="dossier-os-file-bar"
                    style={{
                      border:
                        "1px solid color-mix(in srgb, var(--dossier-border-strong) 36%, transparent)",
                      backgroundColor:
                        "color-mix(in srgb, var(--dossier-panel-header-bg) 88%, var(--dossier-shell-bg))",
                      padding: "8px 12px",
                      letterSpacing: "0.14em",
                      fontSize: 9,
                      display: "inline-flex",
                      width: "fit-content",
                      opacity: 0.8,
                    }}
                  >
                    DESKTOP SURFACE // ACTIVE: {getWorkspaceViewLabel(activeWorkspaceView).toUpperCase()}
                  </div>
                </section>
              )}

              {activeSystemMode === "dossier" ? (
                <div
                  className="dossier-os-center-overlay"
                  style={{
                    position: "absolute",
                    inset: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    pointerEvents: "none",
                    zIndex: 1,
                    transform: `translate(${machineSurfaceNudge}px, ${machineSurfaceNudge * -1}px)`,
                    opacity: isTerminalFocusMode ? 0.3 : 1,
                    transition: "opacity 220ms ease",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 12,
                      pointerEvents: "auto",
                      maxWidth: 720,
                      width: "100%",
                      padding: "0 24px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <div style={{ width: 72, height: 1, background: "rgba(232,233,231,0.22)" }} />
                      <span style={{ fontSize: 10, letterSpacing: "0.2em", color: "rgba(232,233,231,0.55)" }}>
                        SIGNAL ACTIVE /// {desktopGreeting} // {creatorSignature}
                      </span>
                      <div style={{ width: 72, height: 1, background: "rgba(232,233,231,0.22)" }} />
                    </div>

                    <div
                      style={{
                        fontSize: "clamp(80px, 16vw, 200px)",
                        lineHeight: 1,
                        letterSpacing: "-0.02em",
                        color: "var(--dossier-text-primary)",
                        display: "flex",
                        alignItems: "flex-start",
                      }}
                    >
                      <span>{desktopClockHh}</span>
                      <span
                        style={{
                          opacity: desktopNow.getSeconds() % 2 === 0 ? 1 : 0.25,
                          transition: "opacity 120ms ease",
                        }}
                      >
                        :
                      </span>
                      <span>{desktopClockMm}</span>
                    </div>

                    <div style={{ fontSize: 11, letterSpacing: "0.24em", color: "rgba(232,233,231,0.35)" }}>
                      {desktopClockDate}
                    </div>

                    <div style={{ width: "100%", maxWidth: 560, display: "grid", gap: 8, marginTop: 8 }}>
                      <label style={{ fontSize: 9, letterSpacing: "0.2em", color: "rgba(232,233,231,0.55)", textAlign: "center" }}>
                        // WHAT IS YOUR DIRECTIVE TODAY?
                      </label>
                      <input
                        value={directiveInputValue}
                        onChange={(event) => setDirectiveInputValue(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            handleDirectiveInputSubmit();
                          }
                        }}
                        placeholder="TYPE YOUR FOCUS AND PRESS ENTER"
                        style={{
                          ...inputStyle,
                          border: "none",
                          borderBottom: "1px solid rgba(232,233,231,0.45)",
                          background: "transparent",
                          textAlign: "center",
                          padding: "8px 4px",
                        }}
                      />
                      {directiveConfirmation ? (
                        <div style={{ textAlign: "center", fontSize: 10, letterSpacing: "0.14em", color: "#B8960C" }}>
                          DIRECTIVE SET: {directiveConfirmation}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : null}

              {activeSystemMode === "dossier" ? renderDesktopIcons() : null}
              {activeSystemMode === "dossier" ? renderDesktopDock() : null}
              {renderDesktopContextMenu()}

              <div
                className="dossier-desktop-windows-layer"
                style={{
                  position: "absolute",
                  inset: 0,
                  overflow: "hidden",
                  pointerEvents: "none",
                  zIndex: 2,
                }}
              >
                {desktopCanvasWindows.map((windowRecord) =>
                  renderManagedWindow(windowRecord),
                )}
              </div>

              {activeSystemMode === "dossier" ? (
                <div
                  className="dossier-os-live-stack"
                  style={{
                    position: "absolute",
                    right: 18,
                    bottom: 18,
                    zIndex: 3,
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    width: 220,
                    transform: `translate(${machineTick % 3 === 0 ? 1 : -1}px, 0px)`,
                    opacity: isTerminalFocusMode ? 0.48 : 1,
                    transition: "opacity 220ms ease",
                  }}
                >
                  <section
                    style={{
                      border: "1px solid rgba(232,233,231,0.34)",
                      background: "#000000",
                      padding: "10px",
                    }}
                  >
                    <div style={{ fontSize: 9, letterSpacing: "0.16em", color: "rgba(232,233,231,0.42)", marginBottom: 8 }}>
                      SYSTEM_STATUS
                    </div>
                    {[
                      ["CREATOR", creatorSignature],
                      ["OS", "DOSSIER OS"],
                      ["DIRECTIVE", operatorDirective || "STANDBY"],
                      ["SESSION", desktopElapsedDisplay],
                    ].map(([key, value]) => (
                      <div
                        key={key}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: 9,
                          letterSpacing: "0.1em",
                          marginBottom: 4,
                        }}
                      >
                        <span style={{ color: "rgba(232,233,231,0.42)" }}>{key}</span>
                        <span style={{ color: "#B8960C" }}>{value}</span>
                      </div>
                    ))}
                  </section>

                  <section
                    style={{
                      border: "1px solid rgba(232,233,231,0.34)",
                      background: "#000000",
                      padding: "10px",
                      height: 140,
                      overflow: "hidden",
                      pointerEvents: "none",
                      opacity: systemLogFlicker,
                    }}
                  >
                    <div style={{ fontSize: 9, letterSpacing: "0.16em", color: "rgba(232,233,231,0.42)", marginBottom: 8 }}>
                      SYSTEM_LOG [LIVE]
                    </div>
                    <div style={{ display: "grid", gap: 5 }}>
                      {[...terminalHistory].slice(-6).map((entry, index) => (
                        <div
                          key={`${entry.type}-${index}-${entry.text.slice(0, 10)}`}
                          style={{
                            fontSize: 8,
                            letterSpacing: "0.1em",
                            color:
                              entry.type === "error"
                                ? "#880808"
                                : "rgba(232,233,231,0.55)",
                            display: "grid",
                            gridTemplateColumns: "56px minmax(0, 1fr)",
                            gap: 6,
                          }}
                        >
                          <span style={{ color: "rgba(232,233,231,0.25)" }}>
                            {new Date(desktopNow.getTime() - index * 7000)
                              .toTimeString()
                              .slice(0, 8)}
                          </span>
                          <span
                            style={{
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {entry.text}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              ) : null}
            </section>

            <aside
              className="dossier-os-intelligence"
              data-system-tone={systemDirectiveState.severity}
              style={{
                gridColumn: 3,
                gridRow: 1,
                borderLeft:
                  "1px solid color-mix(in srgb, var(--dossier-border-strong) 36%, transparent)",
                backgroundColor:
                  activeSystemMode === "box"
                    ? "color-mix(in srgb, var(--dossier-panel-bg) 68%, var(--dossier-shell-bg))"
                    : "color-mix(in srgb, var(--dossier-panel-bg) 90%, var(--dossier-shell-bg))",
                padding: "8px 8px 10px",
                display: "flex",
                flexDirection: "column",
                gap: 5,
                minHeight: 0,
                opacity:
                  activeSystemMode === "box"
                    ? 0.7
                    : isTerminalFocusMode
                      ? 0.84
                      : 1,
                filter: isTerminalFocusMode
                  ? "brightness(0.9) saturate(0.88)"
                  : "none",
                transition: "opacity 220ms ease, filter 220ms ease",
              }}
            >
              <div className="dossier-system-label" style={panelEyebrowStyle}>
                INTELLIGENCE // MONITOR
              </div>
              {renderDesktopSystemDirectivePanel()}
              {renderUnifiedProjectContextPanel()}
              <section
                className="dossier-os-intel-card dossier-os-monitor-card"
                style={{
                  ...previewRowStyle,
                  margin: 0,
                  border: "none",
                  borderLeft: "1px solid rgba(232,233,231,0.24)",
                  background: "transparent",
                  padding: "6px 0 6px 10px",
                  minHeight: 0,
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  overflow: "hidden",
                }}
              >
                <div
                  className="dossier-system-label"
                  style={{ ...panelEyebrowStyle, marginBottom: 8 }}
                >
                  EMBEDDED MONITOR
                </div>
                <div style={{ flex: 1, minHeight: 0 }}>{renderSystemBrain()}</div>
              </section>
              <div style={{ marginTop: "auto", display: "grid", gap: 4 }}>
                <button
                  type="button"
                  onClick={() =>
                    openDesktopWindow("tasks", {
                      source: "user",
                      preset: "utility-mode",
                    })
                  }
                  style={getButtonStyle(
                    {
                      ...headerControlButtonStyle,
                      border: "none",
                      borderLeft: "1px solid rgba(232,233,231,0.35)",
                      padding: "3px 0 3px 8px",
                    },
                    "intel-open-tasks",
                  )}
                >
                  {"> TASKS"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openDesktopWindow("vault", {
                      source: "user",
                      preset: "utility-mode",
                    })
                  }
                  style={getButtonStyle(
                    {
                      ...headerControlButtonStyle,
                      border: "none",
                      borderLeft: "1px solid rgba(232,233,231,0.35)",
                      padding: "3px 0 3px 8px",
                    },
                    "intel-open-archive",
                  )}
                >
                  {"> ARCHIVE"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openDesktopWindow("terminal", {
                      source: "user",
                      preset: "utility-mode",
                    })
                  }
                  style={getButtonStyle(
                    {
                      ...headerControlButtonStyle,
                      border: "none",
                      borderLeft: "1px solid rgba(232,233,231,0.35)",
                      padding: "3px 0 3px 8px",
                    },
                    "intel-open-terminal",
                  )}
                >
                  {"> TERMINAL"}
                </button>
              </div>
            </aside>

            {isTerminalWindowOpen ? (
              <section
                className="dossier-os-terminal-drawer"
                data-system-tone={systemDirectiveState.severity}
                style={{
                  gridColumn: "2 / 4",
                  gridRow: 2,
                  borderTop:
                    "1px solid color-mix(in srgb, var(--dossier-border-strong) 36%, transparent)",
                  backgroundColor:
                    "color-mix(in srgb, var(--dossier-output-bg) 94%, var(--dossier-shell-bg))",
                  minHeight: 320,
                  maxHeight: isTerminalExpanded ? "60vh" : "42vh",
                  height: isTerminalExpanded ? "60vh" : "42vh",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <div
                  className="dossier-os-terminal-header"
                  style={{
                    ...terminalWindowHeaderStyle,
                    borderBottom: "1px solid var(--dossier-border)",
                    backgroundColor:
                      "color-mix(in srgb, var(--dossier-panel-header-bg) 90%, var(--dossier-shell-bg))",
                  }}
                >
                  <div
                    className="dossier-system-label"
                    style={{ ...panelEyebrowStyle, marginBottom: 0 }}
                  >
                    DIRECT SYSTEM ACCESS // TERMINAL
                  </div>
                  <div style={terminalWindowControlsStyle}>
                    <button
                      type="button"
                      onClick={() => {
                        setIsTerminalExpanded(false);
                        minimizeDesktopWindow(getDesktopWindowId("terminal"));
                      }}
                      style={getButtonStyle(
                        terminalControlButtonStyle,
                        "terminal-drawer-minimize",
                      )}
                    >
                      MINIMIZE
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setIsTerminalExpanded((current) => !current)
                      }
                      style={getButtonStyle(
                        terminalControlButtonStyle,
                        "terminal-drawer-expand",
                      )}
                    >
                      {isTerminalExpanded ? "STANDARD" : "EXPAND"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsTerminalExpanded(false);
                        closeDesktopWindow(getDesktopWindowId("terminal"));
                      }}
                      style={getButtonStyle(
                        terminalControlButtonStyle,
                        "terminal-drawer-close",
                      )}
                    >
                      CLOSE
                    </button>
                  </div>
                </div>
                <div style={{ minHeight: 0, flex: 1 }}>
                  {renderTerminalWindow()}
                </div>
              </section>
            ) : null}
            {isTerminalWindowMinimized ? (
              <button
                type="button"
                onClick={() =>
                  openDesktopWindow("terminal", {
                    source: "user",
                    preset: "utility-mode",
                  })
                }
                style={getButtonStyle(
                  {
                    ...terminalControlButtonStyle,
                    gridColumn: "2 / 4",
                    gridRow: 2,
                    margin: "8px 12px",
                    width: "fit-content",
                  },
                  "terminal-restore-drawer",
                )}
              >
                OPEN TERMINAL DRAWER
              </button>
            ) : null}

            <div
              className="dossier-rvr-taskbar"
              style={{
                gridColumn: "1 / 4",
                gridRow: 3,
                height: 40,
                borderTop: "1px solid rgba(232,233,231,0.25)",
                background: "#050505",
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "0 8px",
                overflow: "hidden",
              }}
            >
              <button
                type="button"
                onClick={() => setIsLaunchpadOpen((current) => !current)}
                style={getButtonStyle(
                  {
                    border: "1px solid rgba(232,233,231,0.34)",
                    background: isLaunchpadOpen ? "rgba(232,233,231,0.1)" : "transparent",
                    color: "var(--dossier-text-primary)",
                    padding: "4px 10px",
                    fontSize: 9,
                    letterSpacing: "0.16em",
                    height: 28,
                    cursor: "pointer",
                    flex: "0 0 auto",
                  },
                  "rvr-taskbar-launcher",
                )}
              >
                APPS
              </button>

              <div style={{ width: 1, height: 20, background: "rgba(232,233,231,0.2)" }} />

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  overflowX: "auto",
                  flex: 1,
                  minWidth: 0,
                }}
              >
                {rvrTaskbarWindows.map((windowRecord) => {
                  const active = focusedWindowId === windowRecord.id;
                  const isMinimized = windowRecord.state === "minimized";

                  return (
                    <button
                      key={windowRecord.id}
                      type="button"
                      onClick={() => {
                        if (windowRecord.state === "minimized") {
                          openDesktopWindow(windowRecord.view, {
                            source: "user",
                            preset: "utility-mode",
                          });
                          return;
                        }
                        if (active) {
                          minimizeDesktopWindow(windowRecord.id);
                          return;
                        }
                        focusDesktopWindow(windowRecord.id);
                      }}
                      style={getButtonStyle(
                        {
                          border: "1px solid rgba(232,233,231,0.24)",
                          borderBottom: active
                            ? "2px solid var(--dossier-text-primary)"
                            : "2px solid transparent",
                          background: active
                            ? "rgba(232,233,231,0.08)"
                            : "rgba(232,233,231,0.02)",
                          color: isMinimized
                            ? "var(--dossier-text-secondary)"
                            : "var(--dossier-text-primary)",
                          height: 28,
                          minWidth: 120,
                          maxWidth: 190,
                          padding: "0 10px",
                          fontSize: 8,
                          letterSpacing: "0.14em",
                          textAlign: "left",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          flex: "0 0 auto",
                          cursor: "pointer",
                        },
                        `rvr-taskbar-window-${windowRecord.id}`,
                      )}
                    >
                      {windowRecord.title}
                    </button>
                  );
                })}
              </div>

              <span style={{ fontSize: 8, letterSpacing: "0.18em", color: "var(--dossier-text-secondary)" }}>
                {rvrTaskbarWindows.length} OPEN
              </span>
            </div>
          </div>
        </div>
      )}
      {renderSearchOverlay()}
    </main>
  );
}
