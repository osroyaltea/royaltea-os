/**
 * DOSSIER OS — Shared Type Definitions
 * Extracted from DossierPage.tsx monolith.
 * These types form the backbone of the intelligence layer.
 */

import type { DossierData } from "../pdf";

// ── Section & Module Definitions ──────────────────────────────────

export type SectionId =
  | "core"
  | "ownership"
  | "release"
  | "identifiers"
  | "distribution";

export type ModuleDefinition = {
  id: SectionId;
  index: string;
  title: string;
  description: string;
};

export type SectionState = "INCOMPLETE" | "IN PROGRESS" | "COMPLETE" | "BLOCKED";

export type RecordState = "INCOMPLETE" | "READY FOR VERIFICATION" | "VERIFIED";

// ── Workflow ──────────────────────────────────────────────────────

export type WorkflowStageId =
  | "project-core"
  | "ownership"
  | "release-data"
  | "identifiers"
  | "distribution-record"
  | "registration-file"
  | "verification";

export type WorkflowStage = {
  id: WorkflowStageId;
  label: string;
  dependsOn: WorkflowStageId[];
  relatedView: WorkspaceView;
  isReady: boolean;
  isComplete: boolean;
  blockedMessage: string | null;
  nextActionMessage: string;
};

// ── Modes & Views ─────────────────────────────────────────────────

export type TopLevelMode =
  | "dashboard"
  | "workspace"
  | "dossier"
  | "output"
  | "archive";

export type ProjectType = "single" | "album";

export type SystemMode = "box" | "dossier";

export type LayoutMode = "navigation" | "focus";

export type WorkspaceView =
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

export type DesktopWindowView = WorkspaceView | "terminal" | "monitor";

export type FocusPreset =
  | "overview-mode"
  | "blocked-guidance-mode"
  | "active-work-mode"
  | "utility-mode";

// ── Window System ─────────────────────────────────────────────────

export type WindowOpenSource = "user" | "directive" | "auto" | "system";

export type WindowLifecycleState = "open" | "minimized" | "closed";

export type WindowFrame = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type WindowDragState = {
  windowId: string;
  startX: number;
  startY: number;
  originFrame: WindowFrame;
};

export type WindowResizeDirection = "right" | "bottom" | "corner";

export type WindowResizeState = {
  windowId: string;
  direction: WindowResizeDirection;
  startX: number;
  startY: number;
  originFrame: WindowFrame;
  minWidth: number;
  minHeight: number;
};

export type DesktopWindowRecord = {
  id: string;
  view: DesktopWindowView;
  title: string;
  state: WindowLifecycleState;
  zIndex: number;
  isExpanded: boolean;
  frame: WindowFrame;
  restoreFrame: WindowFrame | null;
};

export type DesktopResponsiveState = "idle" | "blocked" | "ready" | "active";

// ── Form Data ─────────────────────────────────────────────────────

export type RecordFormData = {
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

// ── Command System ────────────────────────────────────────────────

export type CommandState = {
  status: "idle" | "processing" | "error" | "ready";
  message: string | null;
  document: string | null;
};

export type TerminalEntry = {
  type: "input" | "system" | "error";
  text: string;
};

export type TerminalCommandCatalogEntry = {
  command: string;
  description: string;
  usage: string;
  handlerRef: string;
  executeValue?: string;
};

// ── Task System ───────────────────────────────────────────────────

export type TaskItem = {
  id: string;
  title: string;
  dueDate: string | null;
  completed: boolean;
  relatedArea: WorkspaceView | null;
};

export type SystemWarningItem = {
  id: string;
  text: string;
  fixLabel: string;
  fixView: WorkspaceView;
};

// ── Track System (Album Mode) ─────────────────────────────────────

export type ProjectTrack = {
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

// ── Project Session ───────────────────────────────────────────────

export type ProjectSessionRecord = {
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

// ── Directive System ──────────────────────────────────────────────

export type DirectiveSeverity = "stable" | "warning" | "blocked" | "ready";

export type DirectiveActionType =
  | "open-window"
  | "export-artifact"
  | "open-utility"
  | "focus-terminal";

export type DirectiveActionTarget =
  | WorkspaceView
  | "terminal"
  | "monitor"
  | "split-sheet"
  | "distribution-record"
  | "registration-file";

export type DirectiveAction = {
  label: string;
  actionType: DirectiveActionType;
  target: DirectiveActionTarget;
};

export type DirectiveArtifactState = {
  view: "split-sheet" | "distribution-record" | "registration-file";
  label: "SPLIT SHEET" | "DISTRIBUTION RECORD" | "REGISTRATION FILE";
  ready: boolean;
  blockedReason: string | null;
};

export type DirectiveTaskState = {
  id: string;
  title: string;
  dueDate: string | null;
  completed: boolean;
  daysUntilDue: number | null;
};

export type SystemDirectiveDesktopState = {
  activeWorkspaceView: WorkspaceView;
  focusedWindowView: DesktopWindowView | null;
  artifactStates: DirectiveArtifactState[];
};

export type SystemDirectiveTaskState = {
  tasks: DirectiveTaskState[];
  dueTasks: DirectiveTaskState[];
  overdueTasks: DirectiveTaskState[];
  urgentTasks: DirectiveTaskState[];
};

export type SystemDirective = {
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

export type DerivedRecordState = {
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

// ── Launcher ──────────────────────────────────────────────────────

export type LauncherAppTarget =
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

// ── Artifact Types ────────────────────────────────────────────────

export type ArtifactRecord = {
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

export type DistributionRecordArtifact = {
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

export type RegistrationFileArtifact = {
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

// ── Ambient Particles ─────────────────────────────────────────────

export type AmbientParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
};

// ── Constants ─────────────────────────────────────────────────────

export const modules: ModuleDefinition[] = [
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

export const topLevelModes: Array<{ id: TopLevelMode; label: string }> = [
  { id: "dashboard", label: "DASHBOARD" },
  { id: "workspace", label: "WORKSPACE" },
  { id: "dossier", label: "DOSSIER" },
  { id: "output", label: "OUTPUT" },
  { id: "archive", label: "ARCHIVE" },
];

export const creatorSignature = "LUCTHELEO // CREATOR";

export const emptyFormData: RecordFormData = {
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

export const environmentWindowMap: Record<TopLevelMode, WorkspaceView[]> = {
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

export const windowRailItems: Array<{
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

export const desktopIconItems: Array<{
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

export const desktopDockItems: Array<{
  view: DesktopWindowView;
  label: string;
  glyph: string;
}> = [
  { view: "terminal", label: "Terminal", glyph: ">_" },
  { view: "monitor", label: "Monitor", glyph: "MN" },
  { view: "vault", label: "Archive", glyph: "AR" },
  { view: "tasks", label: "Tasks", glyph: "TK" },
];

export const launcherWorkflowModules = [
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

export const commandProcessingSteps = [
  "> INITIALIZING MODULE...",
  "> VALIDATING DATA...",
  "> COMPILING STRUCTURE...",
  "> COMPLETE",
] as const;
