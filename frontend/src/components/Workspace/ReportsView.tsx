import React, { useContext, useState } from "react";
import { ProjectContext } from "../../context/ProjectContext";
import type { SessionReportManualFields } from "../../types/session";
import "./ReportsView.css";

function serializeLines(lines: string[]): string {
  return lines.join("\n");
}

function parseLines(value: string): string[] {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

export const ReportsView: React.FC = () => {
  const context = useContext(ProjectContext);
  const [sessionTitle, setSessionTitle] = useState("");

  if (!context) {
    return null;
  }

  const {
    activeWorkspace,
    objectiveState,
    currentSession,
    currentReportDraft,
    currentSavedReport,
    currentReportDraftState,
    createSession,
    generateReportDraft,
    updateReportDraft,
    saveReport,
    listReports,
    exportReport,
  } = context;

  const reports = listReports();
  const hasDraft = currentReportDraft !== null;
  const hasSavedReport = currentSavedReport !== null;
  const draftIndicator = currentReportDraftState === "draft"
    ? "DRAFT"
    : currentReportDraftState === "saved"
      ? "SAVED"
      : "NO DRAFT";

  const handleManualChange = <K extends keyof SessionReportManualFields>(field: K, value: SessionReportManualFields[K]) => {
    updateReportDraft({ [field]: value } as Partial<SessionReportManualFields>);
  };

  return (
    <div className="reports-view">
      <div className="reports-header">
        <div>
          <h1 className="reports-title">Session Reports</h1>
          <div className="reports-meta">Workspace: {activeWorkspace.name} ({activeWorkspace.type}) // Project: {objectiveState.projectTitle || "None"}</div>
          <div className="reports-meta">Active Session: {currentSession ? `${currentSession.title} (${currentSession.id})` : "None"}</div>
        </div>
        <div className={`reports-status-badge status-${currentReportDraftState === "no-draft" ? "none" : currentReportDraftState}`}>{draftIndicator}</div>
      </div>

      <section className="reports-section">
        <div className="reports-section-header">Session Control</div>
        <div className="reports-session-row">
          <input
            className="reports-input"
            value={sessionTitle}
            onChange={(event) => setSessionTitle(event.target.value)}
            placeholder="Session title"
          />
          <button
            type="button"
            className="reports-button"
            onClick={async () => {
              await createSession(sessionTitle);
              setSessionTitle("");
            }}
          >
            Create Session
          </button>
          <button type="button" className="reports-button" onClick={() => void generateReportDraft()} disabled={!currentSession}>
            Generate Draft
          </button>
          <button type="button" className="reports-button" onClick={() => void saveReport()} disabled={!hasDraft}>
            Save Report
          </button>
          <button type="button" className="reports-button" onClick={() => void exportReport()} disabled={!hasSavedReport}>
            Export Markdown
          </button>
        </div>
        <div className="reports-session-current">
          {currentSession ? "Report draft is tied to the active session." : "Create a session before generating a report draft."}
        </div>
      </section>

      <section className="reports-section">
        <div className="reports-section-header">System Snapshot</div>
        {!currentReportDraft ? (
          <div className="reports-empty">
            No draft generated for the active workspace and project.
            <div className="reports-empty-cta-row">
              <button type="button" className="reports-button" onClick={() => void generateReportDraft()} disabled={!currentSession}>
                Generate Draft
              </button>
            </div>
          </div>
        ) : (
          <div className="reports-draft-grid">
            <div className="reports-readonly-block">
              <div className="reports-readonly-item"><span>System State</span><strong>{currentReportDraft.systemState}</strong></div>
              <div className="reports-readonly-item"><span>Current Objective</span><strong>{currentReportDraft.currentObjective}</strong></div>
              <div className="reports-readonly-item"><span>Tasks To Complete</span><strong>{currentReportDraft.tasksToComplete.length > 0 ? currentReportDraft.tasksToComplete.join(", ") : "None"}</strong></div>
              <div className="reports-readonly-item"><span>Saved Report</span><strong>{currentSavedReport ? currentSavedReport.createdAt : "None"}</strong></div>
            </div>
          </div>
        )}
      </section>

      <section className="reports-section">
        <div className="reports-section-header">Session Input</div>
        <div className="reports-draft-grid">
            <label className="reports-field">
              <span>Identified</span>
              <textarea
                disabled={!hasDraft}
                value={currentReportDraft?.identified || ""}
                onChange={(event) => handleManualChange("identified", event.target.value)}
              />
            </label>
            <label className="reports-field">
              <span>Changed This Session</span>
              <textarea
                disabled={!hasDraft}
                value={serializeLines(currentReportDraft?.changedThisSession || [])}
                onChange={(event) => handleManualChange("changedThisSession", parseLines(event.target.value))}
              />
            </label>
            <label className="reports-field">
              <span>System Note</span>
              <textarea
                disabled={!hasDraft}
                value={currentReportDraft?.systemNote || ""}
                onChange={(event) => handleManualChange("systemNote", event.target.value)}
              />
            </label>
        </div>
      </section>

      <section className="reports-section">
        <div className="reports-section-header">Next Actions</div>
        <div className="reports-draft-grid">
            <label className="reports-field">
              <span>Blockers To Watch</span>
              <textarea
                disabled={!hasDraft}
                value={serializeLines(currentReportDraft?.blockersToWatch || [])}
                onChange={(event) => handleManualChange("blockersToWatch", parseLines(event.target.value))}
              />
            </label>
            <label className="reports-field">
              <span>Next Session Focus</span>
              <textarea
                disabled={!hasDraft}
                value={currentReportDraft?.nextSessionFocus || ""}
                onChange={(event) => handleManualChange("nextSessionFocus", event.target.value)}
              />
            </label>
        </div>
      </section>

      <section className="reports-section">
        <div className="reports-section-header">Saved Reports</div>
        {reports.length === 0 ? (
          <div className="reports-empty">No saved reports for the active workspace and project.</div>
        ) : (
          <div className="reports-list">
            {reports.map((report) => (
              <div key={report.id} className="reports-list-item">
                <div className="reports-list-title">{report.sessionTitle}</div>
                <div className="reports-list-meta">{report.systemState} // {report.createdAt} // {currentReportDraft?.id === report.id && currentReportDraftState === "draft" ? "DRAFT" : "SAVED"}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};