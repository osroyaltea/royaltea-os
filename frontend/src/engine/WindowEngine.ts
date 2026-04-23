/**
 * DOSSIER OS — Window Manager Engine
 * Extracted from DossierPage.tsx
 * 
 * Pure logic module — no React, no UI.
 * Window lifecycle: create, open, close, minimize, expand, z-order, drag, resize.
 */

import type {
  DesktopWindowView,
  DesktopWindowRecord,
  WindowFrame,
  WorkspaceView,
  TopLevelMode,
} from "./types";

import { modules, environmentWindowMap } from "./types";

// ── Viewport ──────────────────────────────────────────────────────

export function getDesktopViewport() {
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

// ── Frame Clamping ────────────────────────────────────────────────

export function clampFrameToDesktop(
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

export function clampDraggedFrame(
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

// ── Window ID & Title Resolution ──────────────────────────────────

export function getDesktopWindowId(view: DesktopWindowView) {
  return `window-${view}`;
}

export function getDesktopWindowTitle(view: DesktopWindowView) {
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

export function getDesktopIconMeta(view: WorkspaceView) {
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

// ── Default Window Frames ─────────────────────────────────────────

export function getDefaultWindowFrame(view: DesktopWindowView): WindowFrame {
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

export function getWindowMinFrame(view: DesktopWindowView) {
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

// ── Cascade Spawning ──────────────────────────────────────────────

export function applySpawnCascade(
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

// ── Window Record Factory ─────────────────────────────────────────

export function createDesktopWindowRecord(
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

// ── View Normalization ────────────────────────────────────────────

export function normalizeWorkspaceView(view: WorkspaceView) {
  return view === "creative-space" ? "dashboard-overview" : view;
}

export function isWindowInEnvironment(view: WorkspaceView, mode: TopLevelMode) {
  return environmentWindowMap[mode].includes(normalizeWorkspaceView(view));
}
