import React, {
  createContext,
  useState,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import axios from "axios";
import type {
  Project,
  CreateProjectRequest,
  CreateTaskRequest,
  DeleteTaskRequest,
  ToggleTaskRequest,
} from "../types/project";
import type { ObjectiveState } from "../types/objective";
import type { ProducerSummary } from "../types/producer";
import type {
  Session,
  SessionReport,
  SessionReportDraftState,
  SessionReportManualFields,
  SessionReportSystemState,
} from "../types/session";
import { ObjectiveEngine } from "../engine/ObjectiveEngine";
import { ProducerEngine, type VaultRequirementsMap } from "../engine/ProducerEngine";
import type { ArtifactTarget, WorkspaceOwner, Client, AutoLogEntry, AutoStepResult, PendingAutoAction } from "../engine/commandTypes";
import { getMergedBlockers, resolveAutoExecutionDecision, resolveProjectPriority } from "../engine/intentResolver";
import { executeCommand } from "../engine/executeCommand";
import { exportSessionReport } from "../engine/sessionReportBridge";
import {
  buildArtifactFilename,
  exportArtifact as exportArtifactFlow,
  prepareArtifact,
  type ArtifactCacheEntry,
} from "../engine/artifactBridge";
import { readStoredJson } from "../engine/utils";

// ── Types ─────────────────────────────────────────────────────────

export type ProjectContextType = {
  projects: Project[];
  loading: boolean;
  error: string | null;
  objectiveState: ObjectiveState;
  refreshObjectiveState: () => Promise<void>;
  producerSummary: ProducerSummary | null;
  refreshProjects: () => Promise<void>;
  refreshProducerSummary: () => Promise<void>;
  createProject: (data: CreateProjectRequest) => Promise<Project>;
  updateProject: (
    projectId: string,
    data: Partial<Project>,
  ) => Promise<Project>;
  deleteProject: (projectId: string) => Promise<void>;
  toggleTask: (projectId: string, request: ToggleTaskRequest) => Promise<Project>;
  createTask: (projectId: string, request: CreateTaskRequest) => Promise<Project>;
  deleteTask: (projectId: string, request: DeleteTaskRequest) => Promise<Project>;
  createArtifact: (target: ArtifactTarget) => Promise<{ message: string; filename?: string }>;
  exportArtifact: (target: ArtifactTarget) => Promise<{ message: string; filename?: string }>;
  selectProject: (projectId: string) => Promise<void>;
  advancePhase: (projectId: string) => Promise<Project>;
  // v2: workspace ownership
  activeWorkspace: WorkspaceOwner;
  clients: Client[];
  createClient: (name: string) => Promise<Client>;
  updateClient: (id: string, updates: Partial<Client>) => Promise<Client>;
  selectWorkspace: (ownerId: string) => Promise<void>;
  sessions: Session[];
  reports: SessionReport[];
  currentSession: Session | null;
  currentReportDraft: SessionReport | null;
  currentSavedReport: SessionReport | null;
  currentReportDraftState: SessionReportDraftState;
  createSession: (title: string) => Promise<Session>;
  generateReportDraft: () => Promise<SessionReport>;
  updateReportDraft: (updates: Partial<SessionReportManualFields>) => void;
  saveReport: () => Promise<SessionReport>;
  listReports: () => SessionReport[];
  exportReport: () => Promise<{ message: string; filename?: string }>;
  autoMode: boolean;
  setAutoMode: (enabled: boolean) => void;
  registerTerminalLogger: (logger: ((line: { type: "command" | "output"; content: string }) => void) | null) => void;
  autoLog: AutoLogEntry[];
  autoStopReason: string | null;
  approvalMode: boolean;
  setApprovalMode: (enabled: boolean) => void;
  pendingAutoAction: PendingAutoAction | null;
  approvePendingAction: () => Promise<AutoStepResult>;
  rejectPendingAction: () => { ok: boolean; output: string; effect: "none" };
};

// ── Context ───────────────────────────────────────────────────────

export const ProjectContext = createContext<ProjectContextType | undefined>(
  undefined,
);

// ── Constants ─────────────────────────────────────────────────────

const BACKEND_URL =
  import.meta.env.VITE_BACKEND_URL || "http://localhost:61234";
const API_URL = `${BACKEND_URL}/api/projects`;
const PRODUCER_URL = `${BACKEND_URL}/api/producer`;
const ACTIVE_PROJECT_STORAGE_KEY = "dossier-os.active-project-id";
const ACTIVE_WORKSPACE_STORAGE_KEY = "dossier-os.active-workspace-id";
const CLIENTS_STORAGE_KEY = "dossier-os.clients";
const SESSIONS_STORAGE_KEY = "dossier-os.sessions";
const REPORTS_STORAGE_KEY = "dossier-os.reports";
const CURRENT_SESSION_STORAGE_KEY = "dossier-os.current-session-map";
const CURRENT_REPORT_DRAFT_STORAGE_KEY = "dossier-os.current-report-draft-map";
const TERMINAL_HISTORY_STORAGE_KEY = "dossier-os.terminal.history";

function readStoredPinnedProjectId(): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage.getItem(ACTIVE_PROJECT_STORAGE_KEY);
}

function persistPinnedProjectId(projectId: string | null): void {
  if (typeof window === "undefined") {
    return;
  }

  if (projectId) {
    window.localStorage.setItem(ACTIVE_PROJECT_STORAGE_KEY, projectId);
    return;
  }

  window.localStorage.removeItem(ACTIVE_PROJECT_STORAGE_KEY);
}

// v2: workspace ownership helpers
function readStoredActiveWorkspaceId(): string {
  if (typeof window === "undefined") {
    return "self";
  }
  return window.localStorage.getItem(ACTIVE_WORKSPACE_STORAGE_KEY) || "self";
}

function persistActiveWorkspaceId(ownerId: string): void {
  if (typeof window === "undefined") {
    return;
  }
  if (ownerId === "self") {
    window.localStorage.removeItem(ACTIVE_WORKSPACE_STORAGE_KEY);
  } else {
    window.localStorage.setItem(ACTIVE_WORKSPACE_STORAGE_KEY, ownerId);
  }
}

function readStoredClients(): Client[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(CLIENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistClients(clients: Client[]): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(CLIENTS_STORAGE_KEY, JSON.stringify(clients));
}

function readStoredSessions(): Session[] {
  return readStoredJson(SESSIONS_STORAGE_KEY, [] as Session[]);
}

function persistSessions(sessions: Session[]): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(sessions));
}

function readStoredReports(): SessionReport[] {
  return readStoredJson(REPORTS_STORAGE_KEY, [] as SessionReport[]);
}

function persistReports(reports: SessionReport[]): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(reports));
}

function readStoredCurrentSessionMap(): Record<string, string> {
  return readStoredJson(CURRENT_SESSION_STORAGE_KEY, {} as Record<string, string>);
}

function persistCurrentSessionMap(sessionMap: Record<string, string>): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(CURRENT_SESSION_STORAGE_KEY, JSON.stringify(sessionMap));
}

function readStoredCurrentReportDraftMap(): Record<string, SessionReport> {
  return readStoredJson(CURRENT_REPORT_DRAFT_STORAGE_KEY, {} as Record<string, SessionReport>);
}

function persistCurrentReportDraftMap(reportDraftMap: Record<string, SessionReport>): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(CURRENT_REPORT_DRAFT_STORAGE_KEY, JSON.stringify(reportDraftMap));
}

import {
  getProjectsByWorkspace,
  getSessionsByWorkspace,
  getReportsByWorkspace,
  getProducerSummaryByWorkspace,
} from "../engine/workspaceSelectors";

// ── Provider ──────────────────────────────────────────────────────

export const ProjectProvider = ({ children }: { children: ReactNode }) => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [objectiveState, setObjectiveState] = useState<ObjectiveState>(
    ObjectiveEngine.deriveObjective([])
  );
  const [producerSummary, setProducerSummary] = useState<ProducerSummary | null>(null);
  const artifactCacheRef = useRef<Record<string, ArtifactCacheEntry>>({});
  const pinnedProjectIdRef = useRef<string | null>(readStoredPinnedProjectId());

  // v2: workspace ownership state
  const activeOwnerRef = useRef<WorkspaceOwner>({
    id: readStoredActiveWorkspaceId(),
    type: readStoredActiveWorkspaceId() === "self" ? "self" : "client",
    name: readStoredActiveWorkspaceId() === "self" ? "Personal" : readStoredActiveWorkspaceId(),
  });
  const [clients, setClients] = useState<Client[]>(readStoredClients());
  const [sessions, setSessions] = useState<Session[]>(readStoredSessions());
  const [reports, setReports] = useState<SessionReport[]>(readStoredReports());
  const [currentSessionMap, setCurrentSessionMap] = useState<Record<string, string>>(readStoredCurrentSessionMap());
  const [currentReportDraftMap, setCurrentReportDraftMap] = useState<Record<string, SessionReport>>(readStoredCurrentReportDraftMap());
  const [autoMode, setAutoModeState] = useState(false);
  const [autoLog, setAutoLog] = useState<AutoLogEntry[]>([]);
  const [autoStopReason, setAutoStopReason] = useState<string | null>(null);
  const [approvalMode, setApprovalMode] = useState(false);
  const [pendingAutoAction, setPendingAutoAction] = useState<PendingAutoAction | null>(null);
  const autoLoopInFlightRef = useRef(false);
  const terminalLoggerRef = useRef<((line: { type: "command" | "output"; content: string }) => void) | null>(null);

  const getActiveContextKey = (project: Project | null): string | null => {
    if (!project) {
      return null;
    }

    return `${activeOwnerRef.current.id}:${project.id}`;
  };

  const getActiveWorkspaceProject = (): Project | null => {
    const workspaceProjects = getProjectsByWorkspace(projects, activeOwnerRef.current.id);
    if (workspaceProjects.length === 0) {
      return null;
    }

    const objectiveProjectId = objectiveState.projectId || pinnedProjectIdRef.current;
    if (objectiveProjectId) {
      const matchingProject = workspaceProjects.find((project) => project.id === objectiveProjectId);
      if (matchingProject) {
        return matchingProject;
      }
    }

    const activeProjects = workspaceProjects.filter((project) => project.status === "active");
    if (activeProjects.length === 0) {
      return null;
    }

    return activeProjects.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    )[0];
  };

  const getReportsForActiveContext = (): SessionReport[] => {
    const activeProject = getActiveWorkspaceProject();
    if (!activeProject) {
      return [];
    }

    return reports
      .filter((report) => (
        report.ownerId === activeOwnerRef.current.id &&
        report.projectId === activeProject.id
      ))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  };

  const getSavedReportForActiveContext = (): SessionReport | null => {
    const activeSession = getSessionForActiveContext();
    if (!activeSession) {
      return null;
    }

    return getReportsForActiveContext().find((report) => report.sessionId === activeSession.id) || null;
  };

  const getSessionForActiveContext = (): Session | null => {
    const activeProject = getActiveWorkspaceProject();
    if (!activeProject) {
      return null;
    }

    const matchingSessions = sessions
      .filter((session) => (
        session.ownerId === activeOwnerRef.current.id &&
        session.projectId === activeProject.id
      ))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    if (matchingSessions.length === 0) {
      return null;
    }

    const contextKey = getActiveContextKey(activeProject);
    const selectedSessionId = contextKey ? currentSessionMap[contextKey] : null;
    const selectedSession = selectedSessionId
      ? matchingSessions.find((session) => session.id === selectedSessionId) || null
      : null;

    return selectedSession || matchingSessions[0];
  };

  const getCurrentDraftForActiveContext = (): SessionReport | null => {
    const activeProject = getActiveWorkspaceProject();
    const activeSession = getSessionForActiveContext();
    const contextKey = getActiveContextKey(activeProject);
    const currentReportDraft = contextKey ? currentReportDraftMap[contextKey] || null : null;
    if (!activeProject || !activeSession || !currentReportDraft) {
      return null;
    }

    if (
      currentReportDraft.ownerId !== activeOwnerRef.current.id ||
      currentReportDraft.projectId !== activeProject.id ||
      currentReportDraft.sessionId !== activeSession.id
    ) {
      return null;
    }

    return currentReportDraft;
  };

  const getCurrentDraftStateForActiveContext = (): SessionReportDraftState => {
    const currentDraft = getCurrentDraftForActiveContext();
    if (!currentDraft) {
      return "no-draft";
    }

    const savedReport = getSavedReportForActiveContext();
    if (!savedReport) {
      return "draft";
    }

    return JSON.stringify(savedReport) === JSON.stringify(currentDraft) ? "saved" : "draft";
  };

  const deriveSessionSystemState = (blockers: string[], incompleteTasks: string[]): SessionReportSystemState => {
    if (objectiveState.status === "complete") {
      return "complete";
    }
    if (blockers.length > 0 || objectiveState.status === "blocked") {
      return "blocked";
    }
    if (incompleteTasks.length > 0) {
      return "partial";
    }
    return "ready";
  };

  const appendTerminalLog = (line: { type: "command" | "output"; content: string }) => {
    terminalLoggerRef.current?.(line);

    if (typeof window === "undefined") {
      return;
    }

    try {
      const raw = window.localStorage.getItem(TERMINAL_HISTORY_STORAGE_KEY);
      const existing = raw ? JSON.parse(raw) : [];
      const next = Array.isArray(existing) ? [...existing, line] : [line];
      window.localStorage.setItem(TERMINAL_HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // no-op: terminal history persistence should never block command flow
    }
  };

  const registerTerminalLogger = (
    logger: ((line: { type: "command" | "output"; content: string }) => void) | null
  ): void => {
    terminalLoggerRef.current = logger;
  };

  const setAutoMode = (enabled: boolean): void => {
    setAutoModeState(enabled);
    if (enabled) {
      setAutoStopReason(null);
    }
  };

  const refreshObjectiveState = async (projectList?: Project[]) => {
    const sourceProjects = projectList ?? projects;
    const workspaceProjects = getProjectsByWorkspace(sourceProjects, activeOwnerRef.current.id);

    if (workspaceProjects.length === 0) {
      setObjectiveState(ObjectiveEngine.deriveObjective([]));
      return;
    }

    const activeProjects = workspaceProjects.filter((p) => p.status === "active");

    if (activeProjects.length === 0) {
      pinnedProjectIdRef.current = null;
      persistPinnedProjectId(null);
      setObjectiveState(ObjectiveEngine.deriveObjective([]));
      return;
    }

    const pinned = pinnedProjectIdRef.current;
    const pinnedProject = pinned
      ? activeProjects.find((p) => p.id === pinned) || null
      : null;
    const currentProject =
      pinnedProject ||
      activeProjects.sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      )[0];

    if (pinned && !pinnedProject) {
      pinnedProjectIdRef.current = currentProject.id;
      persistPinnedProjectId(currentProject.id);
    }

    try {
      const [requirementsRes, vaultRes] = await Promise.all([
        axios.get(`${API_URL}/${currentProject.id}/phase/requirements/current`),
        axios.get(`${BACKEND_URL}/api/vault/${currentProject.id}`),
      ]);

      const requiredSubtypes: string[] =
        requirementsRes.data?.requirements?.requiredSubtypes || [];
      const vaultItems = vaultRes.data?.items || [];

      const newObjective = ObjectiveEngine.deriveFromProjectWithVault(
        currentProject,
        requiredSubtypes,
        vaultItems
      );
      setObjectiveState(newObjective);
    } catch (err) {
      // Fallback to task-only objective logic if requirements/vault fetch fails
      setObjectiveState(ObjectiveEngine.deriveObjective(workspaceProjects));
    }
  };
  
  // Update objective state whenever projects change
  useEffect(() => {
    refreshObjectiveState(projects);
  }, [projects]);

  const fetchProjects = async () => {
    try {
      const res = await axios.get(API_URL);
      const data = res.data.projects || res.data;
      if (!Array.isArray(data) || data.length === 0) {
        pinnedProjectIdRef.current = null;
        persistPinnedProjectId(null);
      }
      setProjects(data);
      setError(null);
    } catch (err: any) {
      console.error("Failed to fetch projects:", err);
      setError(err.message || "Failed to fetch projects");
    } finally {
      setLoading(false);
    }
  };

  const fetchProducerSummary = async () => {
    try {
      const res = await axios.get(`${PRODUCER_URL}/summary`);
      const rawSummary = res.data.summary;

      // Collect unique project IDs across all producer lists
      const allItems = [
        ...rawSummary.active,
        ...rawSummary.blocked,
        ...rawSummary.next,
      ];
      const uniqueProjectIds = Array.from(
        new Set(allItems.map((item: { projectId: string }) => item.projectId))
      ) as string[];

      if (uniqueProjectIds.length === 0) {
        setProducerSummary(rawSummary);
        return;
      }

      // Fetch vault + requirements for every project in the summary in parallel
      const vaultEntries = await Promise.all(
        uniqueProjectIds.map(async (projectId) => {
          try {
            const [reqRes, vaultRes] = await Promise.all([
              axios.get(`${API_URL}/${projectId}/phase/requirements/current`),
              axios.get(`${BACKEND_URL}/api/vault/${projectId}`),
            ]);
            const requiredSubtypes: string[] =
              reqRes.data?.requirements?.requiredSubtypes || [];
            const availableSubtypes: string[] = (
              vaultRes.data?.items || []
            )
              .map((item: { subtype?: string }) => item.subtype)
              .filter(Boolean);
            return { projectId, requiredSubtypes, availableSubtypes };
          } catch {
            return { projectId, requiredSubtypes: [], availableSubtypes: [] };
          }
        })
      );

      const vaultMap: VaultRequirementsMap = {};
      for (const entry of vaultEntries) {
        vaultMap[entry.projectId] = {
          requiredSubtypes: entry.requiredSubtypes,
          availableSubtypes: entry.availableSubtypes,
        };
      }

      const enrichedSummary = ProducerEngine.enrichWithVault(rawSummary, vaultMap);
      setProducerSummary(enrichedSummary);
    } catch (err: any) {
      console.error("Failed to fetch producer summary:", err);
    }
  };

  useEffect(() => {
    fetchProjects();
    fetchProducerSummary();
  }, []);

  const createProject = async (data: CreateProjectRequest) => {
    try {
      const res = await axios.post(API_URL, data);
      const project = res.data.project || res.data;
      // v2: tag project with active workspace owner
      const taggedProject: Project = {
        ...project,
        ownerId: activeOwnerRef.current.id,
        ownerType: activeOwnerRef.current.type,
      };
      pinnedProjectIdRef.current = taggedProject.id;
      persistPinnedProjectId(taggedProject.id);
      setProjects([taggedProject, ...projects]);
      await fetchProducerSummary();
      return taggedProject;
    } catch (err: any) {
      console.error(err);
      throw new Error(
        err.response?.data?.message || "Failed to create project",
      );
    }
  };

  const createClient = async (name: string): Promise<Client> => {
    const normalizedName = name.trim();
    if (!normalizedName) {
      throw new Error("Client name is required");
    }

    const existingClient = clients.find(
      (client) => client.name.toLowerCase() === normalizedName.toLowerCase()
    );
    if (existingClient) {
      throw new Error(`Client already exists: ${existingClient.name}`);
    }

    const newClient: Client = {
      id: `client-${Date.now()}`,
      name: normalizedName,
      status: "active",
      createdAt: new Date().toISOString(),
    };
    const updatedClients = [...clients, newClient];
    setClients(updatedClients);
    persistClients(updatedClients);
    return newClient;
  };

  const updateClient = async (id: string, updates: Partial<Client>): Promise<Client> => {
    const existingIndex = clients.findIndex((c) => c.id === id);
    if (existingIndex === -1) {
      throw new Error(`Client not found: ${id}`);
    }

    const updatedClient = { ...clients[existingIndex], ...updates };
    const updatedClients = [...clients];
    updatedClients[existingIndex] = updatedClient;
    
    setClients(updatedClients);
    persistClients(updatedClients);
    return updatedClient;
  };

  const createSession = async (title: string): Promise<Session> => {
    const normalizedTitle = title.trim();
    if (!normalizedTitle) {
      throw new Error("Session title is required");
    }

    const activeProject = getActiveWorkspaceProject();
    if (!activeProject) {
      throw new Error("No active project for session creation");
    }

    const session: Session = {
      id: `session-${Date.now()}`,
      ownerId: activeOwnerRef.current.id,
      ownerType: activeOwnerRef.current.type,
      projectId: activeProject.id,
      title: normalizedTitle,
      createdAt: new Date().toISOString(),
    };

    const nextSessions = [session, ...sessions];
    setSessions(nextSessions);
    persistSessions(nextSessions);
    const contextKey = getActiveContextKey(activeProject);
    if (contextKey) {
      const nextSessionMap = {
        ...currentSessionMap,
        [contextKey]: session.id,
      };
      setCurrentSessionMap(nextSessionMap);
      persistCurrentSessionMap(nextSessionMap);

      const nextDraftMap = { ...currentReportDraftMap };
      delete nextDraftMap[contextKey];
      setCurrentReportDraftMap(nextDraftMap);
      persistCurrentReportDraftMap(nextDraftMap);
    }
    return session;
  };

  const generateReportDraft = async (): Promise<SessionReport> => {
    const activeProject = getActiveWorkspaceProject();
    if (!activeProject) {
      throw new Error("No active project for report draft generation");
    }

    const activeSession = getSessionForActiveContext();
    if (!activeSession) {
      throw new Error("No active session. Create one with -a ses.");
    }

    const incompleteTasks = objectiveState.tasks
      .filter((task) => !task.completed)
      .map((task) => task.label);
    const mergedBlockers = getMergedBlockers(objectiveState, producerSummary);
    const existingDraft = getCurrentDraftForActiveContext();
    const savedReport = getSavedReportForActiveContext();

    const activeOwner = activeOwnerRef.current;
    const clientName =
      activeOwner.type === "client"
        ? (clients.find((c) => c.id === activeOwner.id)?.name ?? activeOwner.name)
        : undefined;

    const draft: SessionReport = {
      id: `report-${activeSession.id}`,
      ownerId: activeOwner.id,
      ownerType: activeOwner.type,
      clientName,
      projectId: activeProject.id,
      projectTitle: activeProject.title,
      sessionId: activeSession.id,
      sessionTitle: activeSession.title,
      createdAt: savedReport?.createdAt || existingDraft?.createdAt || new Date().toISOString(),
      systemState: deriveSessionSystemState(mergedBlockers, incompleteTasks),
      currentObjective: objectiveState.objective || objectiveState.nextAction || activeProject.title,
      tasksToComplete: incompleteTasks,
      identified: existingDraft?.identified || savedReport?.identified || "",
      changedThisSession: existingDraft?.changedThisSession || savedReport?.changedThisSession || [],
      blockersToWatch: existingDraft?.blockersToWatch.length
        ? existingDraft.blockersToWatch
        : (savedReport?.blockersToWatch.length ? savedReport.blockersToWatch : mergedBlockers),
      nextSessionFocus: existingDraft?.nextSessionFocus || savedReport?.nextSessionFocus || "",
      systemNote: existingDraft?.systemNote || savedReport?.systemNote || "",
    };

    const contextKey = getActiveContextKey(activeProject);
    if (contextKey) {
      const nextDraftMap = {
        ...currentReportDraftMap,
        [contextKey]: draft,
      };
      setCurrentReportDraftMap(nextDraftMap);
      persistCurrentReportDraftMap(nextDraftMap);
    }
    return draft;
  };

  const updateReportDraft = (updates: Partial<SessionReportManualFields>) => {
    const activeProject = getActiveWorkspaceProject();
    const contextKey = getActiveContextKey(activeProject);
    if (!contextKey) {
      return;
    }

    setCurrentReportDraftMap((previousDraftMap) => {
      const previousDraft = previousDraftMap[contextKey];
      if (!previousDraft) {
        return previousDraftMap;
      }

      const nextDraft = {
        ...previousDraft,
        ...updates,
      };
      const nextDraftMap = {
        ...previousDraftMap,
        [contextKey]: nextDraft,
      };
      persistCurrentReportDraftMap(nextDraftMap);
      return nextDraftMap;
    });
  };

  const saveReport = async (): Promise<SessionReport> => {
    const draft = getCurrentDraftForActiveContext();
    if (!draft) {
      throw new Error("No active report draft to save");
    }

    const nextReports = [draft, ...reports.filter((report) => report.id !== draft.id)]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    setReports(nextReports);
    persistReports(nextReports);
    return draft;
  };

  const listReports = (): SessionReport[] => getReportsForActiveContext();

  const exportReport = async (): Promise<{ message: string; filename?: string }> => {
    const savedReport = getSavedReportForActiveContext();
    if (!savedReport) {
      throw new Error("No saved report available for export");
    }

    return exportSessionReport(savedReport);
  };

  const selectWorkspace = async (ownerId: string): Promise<void> => {
    // v2: switch active workspace
    if (ownerId === "self") {
      activeOwnerRef.current = { id: "self", type: "self", name: "Personal" };
    } else {
      const client = clients.find((c) => c.id === ownerId);
      if (client) {
        activeOwnerRef.current = {
          id: client.id,
          type: "client",
          name: client.name,
        };
      }
    }
    persistActiveWorkspaceId(activeOwnerRef.current.id);
    await refreshObjectiveState();
    await fetchProducerSummary();
  };

  const updateProject = async (projectId: string, data: Partial<Project>) => {
    try {
      const res = await axios.put(`${API_URL}/${projectId}`, data);
      const updated = res.data.project || res.data;
      setProjects(projects.map((p) => (p.id === projectId ? updated : p)));
      await fetchProducerSummary();
      return updated;
    } catch (err: any) {
      console.error(err);
      throw new Error(
        err.response?.data?.message || "Failed to update project",
      );
    }
  };

  const deleteProject = async (projectId: string) => {
    try {
      await axios.delete(`${API_URL}/${projectId}`);
      if (pinnedProjectIdRef.current === projectId) {
        pinnedProjectIdRef.current = null;
        persistPinnedProjectId(null);
      }
      setProjects(projects.filter((p) => p.id !== projectId));
      await fetchProducerSummary();
    } catch (err) {
      console.error(err);
      throw new Error("Failed to delete project");
    }
  };

  const toggleTask = async (projectId: string, request: ToggleTaskRequest) => {
    try {
      const res = await axios.patch(`${API_URL}/${projectId}/phase/task`, request);
      const updated = res.data.project || res.data;
      setProjects(projects.map((p) => (p.id === projectId ? updated : p)));
      await fetchProducerSummary();
      return updated;
    } catch (err: any) {
      console.error(err);
      throw new Error(
        err.response?.data?.message || "Failed to toggle task",
      );
    }
  };

  const createTask = async (projectId: string, request: CreateTaskRequest) => {
    try {
      const res = await axios.post(`${API_URL}/${projectId}/phase/task`, request);
      const updated = res.data.project || res.data;
      setProjects(projects.map((p) => (p.id === projectId ? updated : p)));
      await fetchProducerSummary();
      return updated;
    } catch (err: any) {
      console.error(err);
      throw new Error(err.response?.data?.message || "Failed to create task");
    }
  };

  const deleteTask = async (projectId: string, request: DeleteTaskRequest) => {
    try {
      const params = request.phaseNumber ? { phaseNumber: request.phaseNumber } : undefined;
      const res = await axios.delete(`${API_URL}/${projectId}/phase/task/${request.taskId}`, {
        params,
      });
      const updated = res.data.project || res.data;
      setProjects(projects.map((p) => (p.id === projectId ? updated : p)));
      await fetchProducerSummary();
      return updated;
    } catch (err: any) {
      console.error(err);
      throw new Error(err.response?.data?.message || "Failed to delete task");
    }
  };

  const selectProject = async (projectId: string) => {
    pinnedProjectIdRef.current = projectId;
    persistPinnedProjectId(projectId);
    await refreshObjectiveState();
    await fetchProducerSummary();
  };

  const getActiveArtifactProject = () => {
    const objectiveProjectId = objectiveState.projectId;
    if (objectiveProjectId) {
      return projects.find((project) => project.id === objectiveProjectId) || null;
    }

    const activeProjects = projects.filter((project) => project.status === "active");
    if (activeProjects.length === 0) {
      return null;
    }

    return activeProjects.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    )[0];
  };

  const createArtifact = async (target: ArtifactTarget) => {
    const project = getActiveArtifactProject();
    if (!project) {
      throw new Error("No active project for artifact action");
    }

    if (target === "bundle") {
      throw new Error("Bundle does not support create semantics. Use export.");
    }

    const currentCache = artifactCacheRef.current[project.id] || {};
    const nextCache = prepareArtifact(target, project, currentCache);
    artifactCacheRef.current[project.id] = nextCache;
    const filename = buildArtifactFilename(project, target);

    const labels: Record<Exclude<ArtifactTarget, "bundle">, string> = {
      "split-sheet": "Split Sheet",
      "distribution-record": "Distribution Record",
      "registration-file": "Registration File",
    };

    return {
      message: `${labels[target as Exclude<ArtifactTarget, "bundle">]} prepared.`,
      filename,
    };
  };

  const exportArtifact = async (target: ArtifactTarget) => {
    const project = getActiveArtifactProject();
    if (!project) {
      throw new Error("No active project for artifact action");
    }

    const currentCache = artifactCacheRef.current[project.id] || {};
    const result = await exportArtifactFlow(target, project, currentCache);
    artifactCacheRef.current[project.id] = result.cache;
    return { message: result.message, filename: result.filename };
  };

  const advancePhase = async (projectId: string) => {
    try {
      const res = await axios.patch(`${API_URL}/${projectId}/phase/advance`);
      const updated = res.data.project || res.data;
      setProjects(projects.map((p) => (p.id === projectId ? updated : p)));
      await fetchProducerSummary();
      return updated;
    } catch (err: any) {
      console.error(err);
      const message = err.response?.data?.message || "Failed to advance phase";
      const incompleteTasks = err.response?.data?.incompleteTasks;
      if (incompleteTasks) {
        throw new Error(`${message}: ${incompleteTasks.join(", ")}`);
      }
      throw new Error(message);
    }
  };

  const buildCommandContext = () => ({
    objectiveState,
    producerSummary,
    activeWorkspace: activeOwnerRef.current,
    clients,
    actions: {
      refreshObjectiveState,
      refreshProducerSummary: fetchProducerSummary,
      getObjectiveState: () => objectiveState,
      getProducerSummary: () => producerSummary,
      createArtifact,
      exportArtifact,
      getProjects: () => projects,
      selectProject,
      createProject,
      toggleTask,
      createTask,
      deleteTask,
      advancePhase,
      getActiveWorkspace: () => activeOwnerRef.current,
      getClients: () => clients,
      createClient,
      selectWorkspace,
      createSession,
      generateReportDraft,
      saveReport,
      listReports,
      exportReport,
      getCurrentSession: () => getSessionForActiveContext(),
      getCurrentReportDraft: () => getCurrentDraftForActiveContext(),
      getCurrentSavedReport: () => getSavedReportForActiveContext(),
      getCurrentReportDraftState: () => getCurrentDraftStateForActiveContext(),
      setAutoMode,
      getAutoMode: () => autoMode,
      getAutoLog: () => autoLog,
      runAutoStep,
      getAutoStopReason: () => autoStopReason,
      getApprovalMode: () => approvalMode,
      setApprovalMode,
      getPendingAutoAction: () => pendingAutoAction,
      approvePendingAction,
      rejectPendingAction,
    },
  });

  const approvePendingAction = async (): Promise<AutoStepResult> => {
    let result: AutoStepResult = {
      executed: false,
      command: null,
      projectId: null,
      success: false,
      stopReason: null,
      message: "",
    };

    if (!pendingAutoAction) {
      result.stopReason = "NO_PENDING_ACTION";
      result.message = "No pending action to approve.";
      return result;
    }

    const actionToExecute = pendingAutoAction;
    setPendingAutoAction(null);

    if (actionToExecute.projectId !== objectiveState.projectId || actionToExecute.workspaceId !== activeOwnerRef.current.id) {
      result.stopReason = "SYSTEM_ERROR";
      result.message = "Context mismatch. Discarding stale action.";
      appendTerminalLog({ type: "output", content: `SYSTEM ERROR: ${result.message}` });
      return result;
    }

    const commandContext = buildCommandContext();
    
    result.command = actionToExecute.command;
    result.projectId = actionToExecute.projectId;
    
    appendTerminalLog({ type: "command", content: `$ ${actionToExecute.command}` });
    const actionResult = await executeCommand(actionToExecute.command, commandContext);
    appendTerminalLog({ type: "output", content: actionResult.output });

    result.executed = true;
    result.success = actionResult.ok;

    setAutoLog((prev) => [
      {
        command: actionToExecute.command,
        projectId: actionToExecute.projectId,
        timestamp: new Date().toISOString(),
        success: actionResult.ok,
      },
      ...prev,
    ].slice(0, 10));

    if (!actionResult.ok) {
      appendTerminalLog({ type: "output", content: "SYSTEM: AUTO MODE STOPPED\n\nReason: command execution failed." });
      setAutoMode(false);
      setAutoStopReason("command execution failed");
      result.stopReason = "command execution failed";
      result.message = "command execution failed";
    } else {
      result.message = "Action executed successfully.";
    }

    return result;
  };

  const rejectPendingAction = (): { ok: boolean; output: string; effect: "none" } => {
    if (!pendingAutoAction) {
      return { ok: false, output: "No pending action to reject.", effect: "none" };
    }
    
    setPendingAutoAction(null);
    return { ok: true, output: "Pending action rejected and cleared.", effect: "none" };
  };

  const runAutoStepLogic = async (): Promise<AutoStepResult> => {
    let result: AutoStepResult = {
      executed: false,
      command: null,
      projectId: null,
      success: false,
      stopReason: null,
      message: "No action required.",
    };

    try {
      await refreshObjectiveState();
      await fetchProducerSummary();

      const priority = resolveProjectPriority(producerSummary);
      const focusProjectId = priority.focusProjectId;
      if (!focusProjectId) {
        return result;
      }

      const currentProjectId = objectiveState.projectId;
      const commandContext = buildCommandContext();

      if (focusProjectId !== currentProjectId) {
        const switchCommand = `-s proj ${focusProjectId}`;
        appendTerminalLog({ type: "command", content: `$ ${switchCommand}` });
        const switchResult = await executeCommand(switchCommand, commandContext);
        appendTerminalLog({ type: "output", content: switchResult.output });

        if (!switchResult.ok) {
          appendTerminalLog({ type: "output", content: "SYSTEM: AUTO MODE STOPPED\n\nReason: project switch failed." });
          setAutoMode(false);
          setAutoStopReason("project switch failed");
          result.stopReason = "project switch failed";
          result.message = "project switch failed";
          return result;
        }
      }

      const refreshedDecision = resolveAutoExecutionDecision(objectiveState, producerSummary);

      if (!refreshedDecision.command) {
        if (refreshedDecision.shouldStop) {
          const reason = refreshedDecision.stopReason || "manual intervention required";
          appendTerminalLog({ type: "output", content: `SYSTEM: AUTO MODE STOPPED\n\nReason: ${reason}.` });
          setAutoMode(false);
          setAutoStopReason(reason);
          result.stopReason = reason;
          result.message = reason;
        }
        return result;
      }

      result.command = refreshedDecision.command;
      result.projectId = focusProjectId;

      if (pendingAutoAction) {
        result.stopReason = "APPROVAL_REQUIRED";
        result.message = "An action is already pending approval. Skipping cycle.";
        return result;
      }

      if (approvalMode) {
        const action: PendingAutoAction = {
          command: refreshedDecision.command,
          projectId: focusProjectId,
          workspaceId: activeOwnerRef.current.id,
          timestamp: new Date().toISOString(),
          reason: "Approval mode requires manual confirmation",
        };
        setPendingAutoAction(action);
        appendTerminalLog({ type: "output", content: `SYSTEM: APPROVAL REQUIRED\n\nAction: ${action.command}\nProject: ${action.projectId}\nReason: ${action.reason}` });
        
        result.stopReason = "APPROVAL_REQUIRED";
        result.message = "Action queued for approval.";
        return result;
      }

      appendTerminalLog({ type: "command", content: `$ ${refreshedDecision.command}` });
      const actionResult = await executeCommand(refreshedDecision.command, commandContext);
      appendTerminalLog({ type: "output", content: actionResult.output });

      result.executed = true;
      result.success = actionResult.ok;

      setAutoLog((prev) => [
        {
          command: refreshedDecision.command!,
          projectId: focusProjectId,
          timestamp: new Date().toISOString(),
          success: actionResult.ok,
        },
        ...prev,
      ].slice(0, 10));

      if (!actionResult.ok) {
        appendTerminalLog({ type: "output", content: "SYSTEM: AUTO MODE STOPPED\n\nReason: command execution failed." });
        setAutoMode(false);
        setAutoStopReason("command execution failed");
        result.stopReason = "command execution failed";
        result.message = "command execution failed";
        return result;
      }

      if (refreshedDecision.shouldStop) {
        const reason = refreshedDecision.stopReason || "manual intervention required";
        appendTerminalLog({ type: "output", content: `SYSTEM: AUTO MODE STOPPED\n\nReason: ${reason}.` });
        setAutoMode(false);
        setAutoStopReason(reason);
        result.stopReason = reason;
        result.message = reason;
      } else {
        result.message = "Action executed successfully.";
      }

      return result;
    } catch (e: any) {
      result.stopReason = "internal error";
      result.message = e?.message || "internal error";
      setAutoMode(false);
      setAutoStopReason("internal error");
      return result;
    }
  };

  const runAutoStep = async (): Promise<AutoStepResult> => {
    if (autoLoopInFlightRef.current) {
      return {
        executed: false,
        command: null,
        projectId: null,
        success: false,
        stopReason: "concurrent step",
        message: "Step already in flight",
      };
    }
    autoLoopInFlightRef.current = true;
    try {
      return await runAutoStepLogic();
    } finally {
      autoLoopInFlightRef.current = false;
    }
  };

  useEffect(() => {
    if (!autoMode) {
      return;
    }

    let isCancelled = false;

    const runAutoTick = async () => {
      if (autoLoopInFlightRef.current || isCancelled) {
        return;
      }
      autoLoopInFlightRef.current = true;
      try {
        await runAutoStepLogic();
      } finally {
        autoLoopInFlightRef.current = false;
      }
    };

    const intervalId = window.setInterval(() => {
      void runAutoTick();
    }, 1800);

    void runAutoTick();

    return () => {
      isCancelled = true;
      window.clearInterval(intervalId);
    };
  }, [
    autoMode,
    objectiveState,
    producerSummary,
    clients,
    projects,
    autoLog,
    autoStopReason
  ]);

  return (
    <ProjectContext.Provider
      value={{
        projects: getProjectsByWorkspace(projects, activeOwnerRef.current.id),
        loading,
        error,
        objectiveState,
        refreshObjectiveState: () => refreshObjectiveState(),
        producerSummary: getProducerSummaryByWorkspace(producerSummary, projects, activeOwnerRef.current.id),
        refreshProjects: fetchProjects,
        refreshProducerSummary: fetchProducerSummary,
        createProject,
        updateProject,
        deleteProject,
        toggleTask,
        createTask,
        deleteTask,
        createArtifact,
        exportArtifact,
        selectProject,
        advancePhase,
        activeWorkspace: activeOwnerRef.current,
        clients,
        createClient,
        updateClient,
        selectWorkspace,
        sessions: getSessionsByWorkspace(sessions, activeOwnerRef.current.id),
        reports: getReportsByWorkspace(reports, activeOwnerRef.current.id),
        currentSession: getSessionForActiveContext(),
        currentReportDraft: getCurrentDraftForActiveContext(),
        currentSavedReport: getSavedReportForActiveContext(),
        currentReportDraftState: getCurrentDraftStateForActiveContext(),
        createSession,
        generateReportDraft,
        updateReportDraft,
        saveReport,
        listReports,
        exportReport,
        autoMode,
        setAutoMode,
        registerTerminalLogger,
        autoLog,
        autoStopReason,
        approvalMode,
        setApprovalMode,
        pendingAutoAction,
        approvePendingAction,
        rejectPendingAction,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
};
