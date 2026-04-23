/**
 * Objective Panel Component
 * Displays the current objective derived from project workflow
 */

import React, { useContext } from "react";
import { ProjectContext } from "../../context/ProjectContext";
import "./ObjectivePanel.css";

export const ObjectivePanel: React.FC = () => {
  const context = useContext(ProjectContext);
  
  if (!context) {
    return null;
  }
  
  const { objectiveState, activeWorkspace } = context;
  
  const workspaceIndicator = (
    <div style={{ fontSize: '0.8em', color: 'var(--primary-color)', marginTop: '4px', fontWeight: 'bold' }}>
      Workspace: {activeWorkspace.name} ({activeWorkspace.type})
    </div>
  );
  
  if (objectiveState.status === "idle") {
    return (
      <div className="objective-panel">
        <div className="objective-idle">
          <div className="objective-icon">○</div>
          <div className="objective-title">No Active Objective</div>
          {workspaceIndicator}
          <div className="objective-hint">{objectiveState.nextAction}</div>
        </div>
      </div>
    );
  }
  
  const statusIcon = {
    active: "→",
    blocked: "⊗",
    complete: "✓",
  }[objectiveState.status];
  
  const progressPercent = objectiveState.totalTasks > 0
    ? Math.round((objectiveState.completedTasks / objectiveState.totalTasks) * 100)
    : 0;
  
  return (
    <div className="objective-panel">
      <div className={`objective-content status-${objectiveState.status}`}>
        {/* Header */}
        <div className="objective-header">
          <div className="objective-icon">{statusIcon}</div>
          <div>
            <div className="objective-title">{objectiveState.objective}</div>
            {workspaceIndicator}
          </div>
        </div>
        
        {/* Project Info */}
        {objectiveState.projectTitle && (
          <div className="objective-project">
            Project: <span className="project-name">{objectiveState.projectTitle}</span>
          </div>
        )}
        
        {/* Progress Bar */}
        <div className="objective-progress">
          <div className="progress-bar">
            <div 
              className="progress-fill" 
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <div className="progress-text">
            {objectiveState.completedTasks} / {objectiveState.totalTasks} tasks
          </div>
        </div>
        
        {/* Description */}
        {objectiveState.description && (
          <div className="objective-description">
            {objectiveState.description}
          </div>
        )}
        
        {/* Tasks */}
        {objectiveState.tasks.length > 0 && (
          <div className="objective-tasks">
            {objectiveState.tasks.map((task) => (
              <div 
                key={task.id} 
                className={`task-item ${task.completed ? 'completed' : 'incomplete'}`}
              >
                <span className="task-checkbox">
                  {task.completed ? "✓" : "○"}
                </span>
                <span className="task-label">{task.label}</span>
              </div>
            ))}
          </div>
        )}
        
        {/* Blockers */}
        {objectiveState.blockers.length > 0 && (
          <div className="objective-blockers">
            <div className="blockers-title">Blockers:</div>
            {objectiveState.blockers.map((blocker, index) => (
              <div key={index} className="blocker-item">
                • {blocker}
              </div>
            ))}
          </div>
        )}
        
        {/* Next Action */}
        <div className="objective-next">
          <div className="next-label">Next:</div>
          <div className="next-action">{objectiveState.nextAction}</div>
        </div>
      </div>
    </div>
  );
};
