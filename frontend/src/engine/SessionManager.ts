/**
 * DOSSIER OS — Session Manager
 * Extracted from DossierPage.tsx
 *
 * Manages project session state, localStorage persistence,
 * multi-project support, and active project switching.
 */

import type {
  ProjectSessionRecord,
  ProjectType,
  RecordFormData,
  WorkspaceView,
} from "./types";

import { emptyFormData } from "./types";
import { createId, readStoredJson, readStoredString } from "./utils";

// ── Storage Keys ──────────────────────────────────────────────────

export const storageKeys = {
  mode: "dossier-mode",
  warmMode: "dossier-warm-mode",
  fullScreen: "dossier-full-screen",
  projectSystem: "dossier-project-system",
  activeProject: "dossier-active-project",
  systemMode: "dossier-system-mode",
  layoutMode: "dossier-layout-mode",
  explorerState: "dossier-explorer-state",
  activeTopMode: "dossier-active-top-mode",
  activeWorkspaceView: "dossier-active-workspace-view",
  openSection: "dossier-open-section",
  lastWorkingView: "dossier-last-working-view",
  terminalHistory: "dossier-terminal-history",
} as const;

// ── Session Restoration ───────────────────────────────────────────

export const enableSessionRestore = false;

export const restoreEligiblePrimaryViews: WorkspaceView[] = [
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

export function getInitialDesktopView() {
  if (!enableSessionRestore) {
    return "dashboard-overview" as WorkspaceView;
  }

  const restoredView = readStoredString(
    storageKeys.activeWorkspaceView,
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
  );

  return restoreEligiblePrimaryViews.includes(restoredView)
    ? restoredView
    : "dashboard-overview";
}

// ── Project Session Factory ───────────────────────────────────────

export function createProjectSessionRecord(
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

// ── Project System Persistence ────────────────────────────────────

export type ProjectSystemStore = {
  projects: ProjectSessionRecord[];
  activeProjectId: string | null;
};

export function loadProjectSystem(): ProjectSystemStore {
  return readStoredJson<ProjectSystemStore>(storageKeys.projectSystem, {
    projects: [],
    activeProjectId: null,
  });
}

export function saveProjectSystem(store: ProjectSystemStore) {
  if (typeof window !== "undefined") {
    localStorage.setItem(storageKeys.projectSystem, JSON.stringify(store));
  }
}

export function getActiveProject(
  store: ProjectSystemStore,
): ProjectSessionRecord | null {
  if (!store.activeProjectId) {
    return null;
  }
  return (
    store.projects.find((p) => p.id === store.activeProjectId) ?? null
  );
}

export function updateProjectInStore(
  store: ProjectSystemStore,
  updatedProject: ProjectSessionRecord,
): ProjectSystemStore {
  return {
    ...store,
    projects: store.projects.map((p) =>
      p.id === updatedProject.id ? updatedProject : p,
    ),
  };
}
