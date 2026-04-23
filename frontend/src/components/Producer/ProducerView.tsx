/**
 * Producer View Component
 * Aggregates actionable "what's active, what's blocked, what's next" across all projects
 */

import React, { useContext, useMemo, useState } from "react";
import { ProjectContext } from "../../context/ProjectContext";
import { executeCommand } from "../../engine/executeCommand";
import type { ProducerProjectItem } from "../../types/producer";
import { getCanonicalVaultBlocker } from "../../engine/blockerUtils";
import { resolveProducerActionTarget, resolveProjectPriority } from "../../engine/intentResolver";
import "./ProducerView.css";

type BlockerType = "TASK" | "VAULT";

type ProducerCardAction = {
  label: string;
  command: string | null;
  blockerGroups: Record<BlockerType, string[]>;
  primaryBlocker: string | null;
};

function toDisplayToken(raw: string): string {
  return raw
    .replace(/[_-]+/g, " ")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

function deriveVaultLabel(blocker: string | null): string {
  if (!blocker) {
    return "VAULT ITEM";
  }

  const canonical = getCanonicalVaultBlocker(blocker);
  if (canonical) {
    const token = canonical.split(":")[1] || "VAULT ITEM";
    return toDisplayToken(token);
  }

  return "VAULT ITEM";
}

function classifyBlocker(blocker: string): BlockerType {
  return getCanonicalVaultBlocker(blocker) ? "VAULT" : "TASK";
}

function groupBlockers(blockers: string[]): Record<BlockerType, string[]> {
  const groups: Record<BlockerType, string[]> = {
    TASK: [],
    VAULT: [],
  };

  for (const blocker of blockers) {
    groups[classifyBlocker(blocker)].push(blocker);
  }

  return groups;
}

export const ProducerView: React.FC = () => {
  const context = useContext(ProjectContext);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  
  if (!context) {
    return null;
  }
  
  const {
    producerSummary,
    loading,
    error,
    objectiveState,
    projects,
    activeWorkspace,
    clients,
    currentSession,
    currentReportDraft,
    currentSavedReport,
    currentReportDraftState,
    refreshObjectiveState,
    refreshProducerSummary,
    createArtifact,
    exportArtifact,
    selectProject,
    createProject,
    toggleTask,
    createTask,
    deleteTask,
    advancePhase,
    createClient,
    selectWorkspace,
    createSession,
    generateReportDraft,
    saveReport,
    listReports,
    exportReport,
    autoMode,
    autoLog,
    autoStopReason,
    approvalMode,
    pendingAutoAction,
  } = context;
  
  if (loading) {
    return (
      <div className="producer-view">
        <div className="producer-loading">Loading producer view...</div>
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="producer-view">
        <div className="error-state">Error: {error}</div>
      </div>
    );
  }

  const activeClient = activeWorkspace.type === "client" 
    ? clients.find(c => c.id === activeWorkspace.id) 
    : null;
  
  if (!producerSummary) {
    return (
      <div className="producer-view">
        <div className="producer-empty">No producer data available</div>
      </div>
    );
  }
  
  const { active, blocked, next, counts } = producerSummary;
  const priorityResolution = useMemo(() => resolveProjectPriority(producerSummary), [producerSummary]);
  const focusProjectId = priorityResolution.focusProjectId;
  const priorityOrder = useMemo(() => {
    const map = new Map<string, number>();
    priorityResolution.rankedProjects.forEach((item, index) => {
      map.set(item.projectId, index);
    });
    return map;
  }, [priorityResolution]);

  const sortByPriority = (items: ProducerProjectItem[]): ProducerProjectItem[] => {
    return [...items].sort((a, b) => {
      const aRank = priorityOrder.get(a.projectId) ?? Number.MAX_SAFE_INTEGER;
      const bRank = priorityOrder.get(b.projectId) ?? Number.MAX_SAFE_INTEGER;
      if (aRank !== bRank) {
        return aRank - bRank;
      }
      return a.title.localeCompare(b.title);
    });
  };

  const sortedNext = useMemo(() => sortByPriority(next), [next, priorityOrder]);
  const sortedBlocked = useMemo(() => sortByPriority(blocked), [blocked, priorityOrder]);
  const sortedActive = useMemo(() => sortByPriority(active), [active, priorityOrder]);

  const buildActionForItem = useMemo(() => {
    return (item: ProducerProjectItem): ProducerCardAction => {
      const blockers = item.blockers || [];
      const blockerGroups = groupBlockers(blockers);
      const primaryBlocker = blockers[0] || null;

      if (item.projectId === objectiveState.projectId) {
        const target = resolveProducerActionTarget(objectiveState, producerSummary);
        return {
          label: target.label,
          command: target.command,
          blockerGroups: {
            TASK: target.blockerGroups.TASK,
            VAULT: target.blockerGroups.VAULT,
          },
          primaryBlocker: target.primaryBlocker,
        };
      }

      if (item.workflowStatus === "blocked" || blockers.length > 0) {
        const primaryVault = blockerGroups.VAULT[0] || primaryBlocker;
        return {
          label: `ADD ${deriveVaultLabel(primaryVault)}`,
          command: "-o arc",
          blockerGroups,
          primaryBlocker,
        };
      }

      const project = projects.find((candidate) => candidate.id === item.projectId);
      const currentPhaseTasks = project?.phases.find((phase) => phase.phaseNumber === item.currentPhase)?.tasks || [];
      const nextTask = currentPhaseTasks.find((task) => !task.completed);

      if (nextTask) {
        return {
          label: `COMPLETE ${toDisplayToken(nextTask.label)}`,
          command: `-c tas ${nextTask.id}`,
          blockerGroups,
          primaryBlocker,
        };
      }

      if (item.workflowStatus !== "complete") {
        return {
          label: "ADVANCE PHASE",
          command: "do it",
          blockerGroups,
          primaryBlocker,
        };
      }

      return {
        label: "COMPLETE",
        command: null,
        blockerGroups,
        primaryBlocker,
      };
    };
  }, [objectiveState, producerSummary, projects]);

  const runProducerCommand = async (item: ProducerProjectItem, command: string | null) => {
    if (!command) {
      return;
    }

    const commandContext = {
      objectiveState,
      producerSummary,
      activeWorkspace,
      clients,
      actions: {
        refreshObjectiveState,
        refreshProducerSummary,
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
        getActiveWorkspace: () => activeWorkspace,
        getClients: () => clients,
        createClient,
        selectWorkspace,
        createSession,
        generateReportDraft,
        saveReport,
        listReports,
        exportReport,
        getCurrentSession: () => currentSession,
        getCurrentReportDraft: () => currentReportDraft,
        getCurrentSavedReport: () => currentSavedReport,
        getCurrentReportDraftState: () => currentReportDraftState,
      },
    };

    if (item.projectId !== objectiveState.projectId) {
      await executeCommand(`-s proj ${item.projectId}`, commandContext);
    }

    const result = await executeCommand(command, commandContext);
    const headline = result.output.split("\n")[0] || (result.ok ? "SYSTEM: ACTION EXECUTED" : "SYSTEM ERROR: ACTION FAILED");
    setActionFeedback(headline);
  };

  const renderActionBlock = (item: ProducerProjectItem) => {
    const action = buildActionForItem(item);
    return (
      <div className="producer-action-block">
        <div className="producer-action-label">Action Target</div>
        <button
          type="button"
          className="producer-action-button"
          onClick={() => void runProducerCommand(item, action.command)}
          disabled={!action.command}
        >
          {action.label}
        </button>
        <div className="producer-action-command">{action.command ? `Terminal: ${action.command}` : "Terminal: N/A"}</div>
      </div>
    );
  };

  const renderBlockerGroups = (item: ProducerProjectItem) => {
    const action = buildActionForItem(item);
    return (
      <div className="card-blockers">
        {action.primaryBlocker && (
          <div className="blocker-primary">
            PRIMARY: {action.primaryBlocker}
          </div>
        )}

        {action.blockerGroups.VAULT.length > 0 && (
          <div className="blocker-group">
            <div className="blocker-group-title">VAULT</div>
            {action.blockerGroups.VAULT.map((blocker, index) => (
              <div key={`vault-${index}`} className="blocker-item">• {blocker}</div>
            ))}
          </div>
        )}

        {action.blockerGroups.TASK.length > 0 && (
          <div className="blocker-group">
            <div className="blocker-group-title">TASK</div>
            {action.blockerGroups.TASK.map((blocker, index) => (
              <div key={`task-${index}`} className="blocker-item">• {blocker}</div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderFocusBadge = (item: ProducerProjectItem) => {
    if (item.projectId !== focusProjectId) {
      return null;
    }

    return <span className="system-focus-badge">SYSTEM FOCUS</span>;
  };
  
  return (
    <div className="producer-view">
      {/* Header with counts */}
      <div className="producer-header">
        <h1 className="producer-title">
          Service Dashboard
          {autoMode && <span className="auto-mode-badge">AUTO MODE ACTIVE</span>}
          {pendingAutoAction && <span className="auto-mode-badge" style={{ backgroundColor: '#ff9800', marginLeft: '8px' }}>APPROVAL REQUIRED</span>}
          <span style={{ fontSize: '0.6em', color: 'var(--primary-color)', marginLeft: '12px', background: 'var(--surface-dark)', padding: '2px 8px', borderRadius: '4px', verticalAlign: 'middle' }}>
            Workspace: {activeWorkspace.name} ({activeWorkspace.type})
          </span>
          {activeClient && (
            <div style={{ marginTop: '6px', fontSize: '0.55em', fontWeight: 'normal', color: 'var(--text-secondary)', letterSpacing: '0.5px' }}>
              Status: <span style={{ color: activeClient.status === 'active' ? '#4caf50' : '#f44336' }}>{activeClient.status.toUpperCase()}</span>
              {activeClient.notes && <span style={{ marginLeft: '12px' }}>Notes: {activeClient.notes}</span>}
            </div>
          )}
        </h1>
        
        <div style={{ marginTop: '8px', marginBottom: '16px', fontSize: '0.9rem', color: 'var(--text-secondary, #aaa)' }}>
          <div><strong>System Status:</strong> {autoMode ? "Acting" : autoStopReason ? "Stopped" : "Idle"}</div>
          {autoStopReason && <div style={{ color: '#f44336' }}><strong>Stopped Reason:</strong> {autoStopReason}</div>}
          {pendingAutoAction && <div style={{ color: '#ff9800' }}><strong>Pending Action:</strong> {pendingAutoAction.command}</div>}
          {autoLog && autoLog.length > 0 && <div><strong>Last Action:</strong> {autoLog[0].command} ({autoLog[0].success ? "Success" : "Failed"})</div>}
        </div>

        <div className="producer-counts">
          <div className="count-item">
            <span className="count-value">{counts.active}</span>
            <span className="count-label">Active</span>
          </div>
          <div className="count-item">
            <span className="count-value">{counts.blocked}</span>
            <span className="count-label">Blocked</span>
          </div>
          <div className="count-item">
            <span className="count-value">{counts.complete}</span>
            <span className="count-label">Complete</span>
          </div>
        </div>
      </div>

      {actionFeedback && (
        <div className="producer-feedback" role="status">{actionFeedback}</div>
      )}
      
      {/* What's Next section */}
      <section className="producer-section">
        <h2 className="section-title">What's Next</h2>
        {next.length === 0 ? (
          <div className="section-empty">No active projects</div>
        ) : (
          <div className="project-list">
            {sortedNext.map((item) => (
              <div key={item.projectId} className={`project-card status-${item.workflowStatus}`}>
                <div className="card-header">
                  <span className="project-title">{item.title} {renderFocusBadge(item)}</span>
                  <span className="project-phase">Phase {item.currentPhase}: {item.phaseName}</span>
                </div>
                <div className="card-progress">
                  <div className="progress-bar">
                    <div 
                      className="progress-fill" 
                      style={{ 
                        width: `${item.totalTasks > 0 ? (item.completedTasks / item.totalTasks) * 100 : 0}%` 
                      }}
                    />
                  </div>
                  <span className="progress-text">
                    {item.completedTasks} / {item.totalTasks} tasks
                  </span>
                </div>
                <div className="card-next">
                  <span className="next-label">Next:</span>
                  <span className="next-action">{buildActionForItem(item).label}</span>
                </div>
                {renderActionBlock(item)}
              </div>
            ))}
          </div>
        )}
      </section>
      
      {/* What's Blocked section */}
      {blocked.length > 0 && (
        <section className="producer-section">
          <h2 className="section-title">What's Blocked</h2>
          <div className="project-list">
            {sortedBlocked.map((item) => (
              <div key={item.projectId} className="project-card status-blocked">
                <div className="card-header">
                  <span className="project-title">{item.title} {renderFocusBadge(item)}</span>
                  <span className="project-phase">Phase {item.currentPhase}: {item.phaseName}</span>
                </div>
                {renderBlockerGroups(item)}
                <div className="card-next">
                  <span className="next-label">To unblock:</span>
                  <span className="next-action">{buildActionForItem(item).label}</span>
                </div>
                {renderActionBlock(item)}
              </div>
            ))}
          </div>
        </section>
      )}
      
      {/* What's Active section */}
      <section className="producer-section">
        <h2 className="section-title">What's Active</h2>
        {active.length === 0 ? (
          <div className="section-empty">No active projects</div>
        ) : (
          <div className="project-list">
            {sortedActive.map((item) => (
              <div key={item.projectId} className={`project-card status-${item.workflowStatus}`}>
                <div className="card-header">
                  <span className="project-title">{item.title} {renderFocusBadge(item)}</span>
                  <span className="project-phase">Phase {item.currentPhase}: {item.phaseName}</span>
                </div>
                <div className="card-progress">
                  <div className="progress-bar">
                    <div 
                      className="progress-fill" 
                      style={{ 
                        width: `${item.totalTasks > 0 ? (item.completedTasks / item.totalTasks) * 100 : 0}%` 
                      }}
                    />
                  </div>
                  <span className="progress-text">
                    {item.completedTasks} / {item.totalTasks} tasks
                  </span>
                </div>
                {item.blockers.length > 0 && (
                  renderBlockerGroups(item)
                )}
                {renderActionBlock(item)}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
