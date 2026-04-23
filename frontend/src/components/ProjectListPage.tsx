import React, { useState, useContext } from "react";
import { ProjectContext } from "../context/ProjectContext";
import { ProjectCard } from "./ProjectCard";
import { CreateProjectModal } from "./CreateProjectModal";
import { OnboardingFlow } from "./Onboarding/OnboardingFlow";
import type { CreateProjectRequest } from "../types/project";
import "./ProjectListPage.css";

export const ProjectListPage: React.FC = () => {
  const context = useContext(ProjectContext);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isEnteringProjectView, setIsEnteringProjectView] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  if (!context) {
    return <div className="error-state">ProjectContext not available</div>;
  }

  const { projects, loading, error, createProject, toggleTask, advancePhase, deleteProject, activeWorkspace } = context;
  const selectedProject = selectedProjectId
    ? projects.find((project) => project.id === selectedProjectId) ?? null
    : null;

  const handleCreateProject = async (data: CreateProjectRequest): Promise<void> => {
    setIsEnteringProjectView(true);
    try {
      const createdProject = await createProject(data);
      setSelectedProjectId(createdProject.id);
    } finally {
      window.setTimeout(() => {
        setIsEnteringProjectView(false);
      }, 280);
    }
  };

  const handleToggleTask = async (
    projectId: string,
    phaseNumber: 1 | 2 | 3,
    taskId: string,
    completed: boolean
  ) => {
    await toggleTask(projectId, { phaseNumber, taskId, completed });
  };

  if (loading) {
    return (
      <div className="project-list-page">
        <div className="loading-state">Loading projects...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="project-list-page">
        <div className="error-state">
          <p>Error: {error}</p>
          <button onClick={() => window.location.reload()}>Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="project-list-page">
      {selectedProject ? (
        <div className="project-workspace-surface">
          <div className="project-workspace-shell-header">
            <button
              className="project-workspace-back"
              onClick={() => setSelectedProjectId(null)}
            >
              ← Back to Projects
            </button>
            <div className="project-workspace-shell-meta">
              <h1>{selectedProject.title}</h1>
              <p className="subtitle">Dedicated project workspace</p>
            </div>
          </div>

          <ProjectCard
            key={selectedProject.id}
            project={selectedProject}
            workspaceMode
            onToggleTask={(phaseNumber, taskId, completed) =>
              handleToggleTask(selectedProject.id, phaseNumber, taskId, completed)
            }
            onAdvancePhase={async () => {
              await advancePhase(selectedProject.id);
            }}
            onDelete={async () => {
              await deleteProject(selectedProject.id);
              setSelectedProjectId(null);
            }}
          />
        </div>
      ) : (
        <>
          <div className="project-list-header">
            <div className="header-content">
              <h1>DOSSIER OS</h1>
              <p className="subtitle">
                Phase 3: Project Workflow System
                <span style={{ color: "var(--primary-color)", marginLeft: '12px', fontWeight: 600, fontSize: '0.85em', background: 'var(--surface-dark)', padding: '2px 8px', borderRadius: '4px' }}>
                  Workspace: {activeWorkspace.name} ({activeWorkspace.type})
                </span>
              </p>
            </div>
            <button className="create-project-button" onClick={() => setShowCreateModal(true)}>
              + New Project
            </button>
          </div>

          {projects.length === 0 ? (
            <OnboardingFlow onCreate={handleCreateProject} />
          ) : (
            <div className={`project-list ${isEnteringProjectView ? "project-list--entering" : ""}`}>
              {projects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  onOpenWorkspace={() => setSelectedProjectId(project.id)}
                  onToggleTask={(phaseNumber, taskId, completed) =>
                    handleToggleTask(project.id, phaseNumber, taskId, completed)
                  }
                  onAdvancePhase={async () => {
                    await advancePhase(project.id);
                  }}
                  onDelete={async () => {
                    await deleteProject(project.id);
                  }}
                />
              ))}
            </div>
          )}
        </>
      )}

      {showCreateModal && (
        <CreateProjectModal
          onClose={() => setShowCreateModal(false)}
          onCreate={handleCreateProject}
        />
      )}
    </div>
  );
};
