export interface Session {
  id: string;
  ownerId: string;
  ownerType: "self" | "client";
  projectId: string;
  title: string;
  createdAt: string;
}

export type SessionReportSystemState = "blocked" | "partial" | "ready" | "complete";
export type SessionReportDraftState = "no-draft" | "draft" | "saved";

export interface SessionReport {
  id: string;
  ownerId: string;
  ownerType: "self" | "client";
  clientName?: string;        // stamped at generation time when ownerType === "client"
  projectId: string;
  projectTitle: string;
  sessionId: string;
  sessionTitle: string;
  createdAt: string;
  systemState: SessionReportSystemState;
  currentObjective: string;
  tasksToComplete: string[];
  identified: string;
  changedThisSession: string[];
  blockersToWatch: string[];
  nextSessionFocus: string;
  systemNote: string;
}

export type SessionReportManualFields = Pick<
  SessionReport,
  "identified" | "changedThisSession" | "blockersToWatch" | "nextSessionFocus" | "systemNote"
>;