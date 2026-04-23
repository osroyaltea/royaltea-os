import type { SessionReport } from "../types/session";
import { downloadBlob } from "./utils";

export function buildSessionReportFilename(report: SessionReport): string {
  return `${report.projectId}-session-report-${report.sessionId}.md`;
}

export function renderSessionReportMarkdown(report: SessionReport): string {
  const sections: string[] = [
    `# Session Report`,
    "",
    `- Report ID: ${report.id}`,
    `- Session: ${report.sessionTitle}`,
    `- Project: ${report.projectTitle}`,
    `- Workspace Owner: ${report.ownerId}`,
    `- Owner Type: ${report.ownerType}`,
    `- Created At: ${report.createdAt}`,
    `- System State: ${report.systemState}`,
    "",
    `## Current Objective`,
    report.currentObjective || "None",
    "",
    `## Tasks To Complete`,
    ...(report.tasksToComplete.length > 0
      ? report.tasksToComplete.map((task) => `- ${task}`)
      : ["- None"]),
    "",
    `## Identified`,
    report.identified || "",
    "",
    `## Changed This Session`,
    ...(report.changedThisSession.length > 0
      ? report.changedThisSession.map((item) => `- ${item}`)
      : ["- None"]),
    "",
    `## Blockers To Watch`,
    ...(report.blockersToWatch.length > 0
      ? report.blockersToWatch.map((item) => `- ${item}`)
      : ["- None"]),
    "",
    `## Next Session Focus`,
    report.nextSessionFocus || "",
    "",
    `## System Note`,
    report.systemNote || "",
  ];

  return sections.join("\n");
}

export function exportSessionReport(report: SessionReport): { message: string; filename: string } {
  const filename = buildSessionReportFilename(report);
  const markdown = renderSessionReportMarkdown(report);
  downloadBlob(filename, markdown, "text/markdown;charset=utf-8");
  return {
    message: "Session report exported.",
    filename,
  };
}