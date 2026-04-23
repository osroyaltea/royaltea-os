import type { ObjectiveState } from "../types/objective";
import type { ProducerSummary } from "../types/producer";
import type { CreateProjectRequest, CreateTaskRequest, DeleteTaskRequest, Project, ToggleTaskRequest } from "../types/project";
import type { Session, SessionReport, SessionReportDraftState } from "../types/session";

export type CommandResultEffect = "none" | "clear-history";
export type CommandFocusTarget = "objective" | "projects" | "terminal" | "producer";
export type ArtifactTarget = "service-report" | "invoice" | "client-brief" | "bundle";

// v2: Workspace ownership types
export interface WorkspaceOwner {
  id: string;
  type: "self" | "client";
  name: string;
}

export interface Client {
  id: string;
  name: string;
  status: "active" | "inactive";
  notes?: string;
  createdAt: string;
}
export type CommandGroup =
  | "Objective"
  | "Open / Navigation"
  | "Tasks"
  | "Projects"
  | "Artifacts"
  | "Query / Suggestions"
  | "System";

export interface CommandActions {
  refreshObjectiveState?: () => Promise<void>;
  refreshProducerSummary?: () => Promise<void>;
  getObjectiveState?: () => ObjectiveState;
  getProducerSummary?: () => ProducerSummary | null;
  createArtifact?: (target: ArtifactTarget) => Promise<{ message?: string; filename?: string } | void>;
  exportArtifact?: (target: ArtifactTarget) => Promise<{ message?: string; filename?: string } | void>;
  getProjects?: () => Project[];
  selectProject?: (projectId: string) => Promise<void>;
  createProject?: (data: CreateProjectRequest) => Promise<Project>;
  toggleTask?: (projectId: string, request: ToggleTaskRequest) => Promise<unknown>;
  createTask?: (projectId: string, request: CreateTaskRequest) => Promise<unknown>;
  deleteTask?: (projectId: string, request: DeleteTaskRequest) => Promise<unknown>;
  advancePhase?: (projectId: string) => Promise<unknown>;
  focusView?: (target: CommandFocusTarget) => void;
  // v2: workspace ownership actions
  getActiveWorkspace?: () => WorkspaceOwner;
  getClients?: () => Client[];
  createClient?: (name: string) => Promise<Client>;
  updateClient?: (id: string, updates: Partial<Client>) => Promise<Client>;
  selectWorkspace?: (ownerId: string) => Promise<void>;
  createSession?: (title: string) => Promise<Session>;
  generateReportDraft?: () => Promise<SessionReport>;
  saveReport?: () => Promise<SessionReport>;
  listReports?: () => SessionReport[];
  exportReport?: () => Promise<{ message?: string; filename?: string } | void>;
  getCurrentSession?: () => Session | null;
  getCurrentReportDraft?: () => SessionReport | null;
  getCurrentSavedReport?: () => SessionReport | null;
  getCurrentReportDraftState?: () => SessionReportDraftState;
  setAutoMode?: (enabled: boolean) => void;
  getAutoMode?: () => boolean;
  getAutoLog?: () => AutoLogEntry[];
  runAutoStep?: () => Promise<AutoStepResult>;
  getAutoStopReason?: () => string | null;
  getApprovalMode?: () => boolean;
  setApprovalMode?: (enabled: boolean) => void;
  getPendingAutoAction?: () => PendingAutoAction | null;
  approvePendingAction?: () => Promise<AutoStepResult>;
  rejectPendingAction?: () => CommandResult;
}

export interface PendingAutoAction {
  command: string;
  projectId: string;
  workspaceId: string;
  timestamp: string;
  reason: string;
}

export interface AutoLogEntry {
  command: string;
  projectId: string;
  timestamp: string;
  success: boolean;
}

export interface AutoStepResult {
  executed: boolean;
  command: string | null;
  projectId: string | null;
  success: boolean;
  stopReason: string | null;
  message: string;
}

export interface CommandContext {
  rawInput: string;
  normalizedInput: string;
  objectiveState: ObjectiveState;
  producerSummary: ProducerSummary | null;
  actions: CommandActions;
  clients?: Client[];
  activeWorkspace?: WorkspaceOwner;
}

export interface ParsedCommand {
  rawInput: string;
  normalizedInput: string;
  commandKey: string;
  args: string[];
}

export interface CommandResult {
  ok: boolean;
  output: string;
  effect: CommandResultEffect;
}

export interface CommandDefinition {
  id: string;
  group: CommandGroup;
  aliases: string[];
  description: string;
  usage: string;
  examples: string[];
  execute: (context: CommandContext, parsed: ParsedCommand) => Promise<CommandResult>;
}

export interface CommandRegistry {
  definitions: CommandDefinition[];
  aliasMap: Map<string, CommandDefinition>;
}
