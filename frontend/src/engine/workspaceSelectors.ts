import type { Project } from "../types/project";
import type { Session, SessionReport } from "../types/session";
import type { ProducerSummary } from "../types/producer";

export const getProjectsByWorkspace = (projectList: Project[], activeOwnerId: string): Project[] => {
  return projectList.filter((p) => (p.ownerId ?? "self") === activeOwnerId);
};

export const getSessionsByWorkspace = (sessionList: Session[], activeOwnerId: string): Session[] => {
  return sessionList.filter((s) => (s.ownerId ?? "self") === activeOwnerId);
};

export const getReportsByWorkspace = (reportList: SessionReport[], activeOwnerId: string): SessionReport[] => {
  return reportList.filter((r) => (r.ownerId ?? "self") === activeOwnerId);
};

export const getProducerSummaryByWorkspace = (
  summary: ProducerSummary | null,
  projectList: Project[],
  activeOwnerId: string
): ProducerSummary | null => {
  if (!summary) return null;
  const workspaceProjects = new Set(getProjectsByWorkspace(projectList, activeOwnerId).map((p) => p.id));
  return {
    ...summary,
    active: summary.active.filter((item) => workspaceProjects.has(item.projectId)),
    blocked: summary.blocked.filter((item) => workspaceProjects.has(item.projectId)),
    next: summary.next.filter((item) => workspaceProjects.has(item.projectId)),
  };
};
