import React, { useContext, useEffect, useState } from "react";
import axios from "axios";
import type { Project, VaultItem, VaultFormState } from "../types/project";
import { ProjectContext } from "../context/ProjectContext";
import { useModal } from "../context/ModalContext";
import {
  VAULT_CATEGORY_SUBTYPE_MAP,
  VAULT_CATEGORIES,
  VaultPanelContent,
  VaultWindow,
} from "./VaultWindow";
import "./ProjectCard.css";

const PHASE_REQUIREMENTS: Record<number, { name: string; subtypes: string[] }> = {
  1: {
    name: "Production",
    subtypes: ["final-audio", "lyrics-doc", "visual-concept", "project-source"],
  },
  2: {
    name: "Branding",
    subtypes: ["cover-art", "metadata-doc", "track-description", "thumbnail"],
  },
  3: {
    name: "Release",
    subtypes: ["final-video", "release-master", "platform-copy", "rollout-clip"],
  },
};

interface ProjectCardProps {
  project: Project;
  onToggleTask: (phaseNumber: 1 | 2 | 3, taskId: string, completed: boolean) => Promise<void>;
  onAdvancePhase: () => Promise<void>;
  onDelete: () => Promise<void>;
  workspaceMode?: boolean;
  onOpenWorkspace?: () => void;
}

export const ProjectCard: React.FC<ProjectCardProps> = ({
  project,
  onToggleTask,
  onAdvancePhase,
  onDelete,
  workspaceMode = false,
  onOpenWorkspace,
}) => {
  const projectContext = useContext(ProjectContext);
  const { showAlert, showConfirm } = useModal();
  const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:61234";
  const [isExpanded, setIsExpanded] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [vaultItems, setVaultItems] = useState<VaultItem[]>([]);
  const [vaultLoading, setVaultLoading] = useState(false);
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [editingVaultId, setEditingVaultId] = useState<string | null>(null);
  const [vaultFilterCategory, setVaultFilterCategory] = useState("");
  const [vaultFilterSubtype, setVaultFilterSubtype] = useState("");
  const [vaultDetached, setVaultDetached] = useState(false);
  const [vaultForm, setVaultForm] = useState<VaultFormState>({
    category: "audio",
    subtype: "final-audio",
    name: "",
    description: "",
    source: "",
    url: "",
    tags: "",
  });

  const currentPhaseData = project.phases[project.currentPhase - 1];
  const allCurrentPhaseTasks = currentPhaseData?.tasks.every(t => t.completed) ?? false;
  const isOpen = workspaceMode || isExpanded;

  const handleAdvancePhase = async () => {
    if (!allCurrentPhaseTasks) {
      await showAlert(
        "Cannot Advance Phase",
        "Please complete all tasks in the current phase before advancing"
      );
      return;
    }

    const confirmed = await showConfirm("Advance Phase", "Advance to next phase?");
    if (!confirmed) return;

    setAdvancing(true);
    try {
      await onAdvancePhase();
    } catch (err: any) {
      await showAlert("Advance Failed", err.message || "Failed to advance phase");
    } finally {
      setAdvancing(false);
    }
  };

  const handleTaskToggle = async (taskId: string, completed: boolean) => {
    try {
      await onToggleTask(project.currentPhase, taskId, completed);
    } catch (err: any) {
      await showAlert("Task Update Failed", err.message || "Failed to toggle task");
    }
  };

  const handleDelete = async () => {
    const confirmed = await showConfirm(
      "Delete Project",
      `Delete "${project.title}"? This cannot be undone.`
    );
    if (!confirmed) return;
    setDeleting(true);
    try {
      await onDelete();
    } catch (err: any) {
      await showAlert("Delete Failed", err.message || "Failed to delete project");
      setDeleting(false);
    }
  };

  const fetchVaultItems = async () => {
    setVaultLoading(true);
    setVaultError(null);
    try {
      const res = await axios.get(`${BACKEND_URL}/api/vault/${project.id}`);
      setVaultItems(res.data.items || []);
      await Promise.all([
        projectContext?.refreshObjectiveState(),
        projectContext?.refreshProducerSummary(),
      ]);
    } catch (err: any) {
      console.error(err);
      setVaultError(err.response?.data?.message || "Failed to load vault items");
    } finally {
      setVaultLoading(false);
    }
  };

  const toggleExpanded = () => {
    if (workspaceMode) {
      return;
    }

    if (onOpenWorkspace) {
      onOpenWorkspace();
      return;
    }

    const next = !isExpanded;
    setIsExpanded(next);
    if (next) {
      fetchVaultItems();
    }
  };

  useEffect(() => {
    if (workspaceMode) {
      fetchVaultItems();
    }
  }, [workspaceMode, project.id]);

  const resetVaultForm = () => {
    setVaultForm({
      category: "audio",
      subtype: "final-audio",
      name: "",
      description: "",
      source: "",
      url: "",
      tags: "",
    });
    setEditingVaultId(null);
  };

  const submitVaultItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultForm.name.trim() || !vaultForm.category || !vaultForm.subtype) {
      await showAlert("Missing Vault Fields", "Category, subtype, and name are required.");
      return;
    }

    const payload = {
      projectId: project.id,
      category: vaultForm.category,
      subtype: vaultForm.subtype,
      name: vaultForm.name.trim(),
      description: vaultForm.description.trim(),
      source: vaultForm.source.trim(),
      url: vaultForm.url.trim(),
      tags: vaultForm.tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
    };

    try {
      if (editingVaultId) {
        await axios.patch(`${BACKEND_URL}/api/vault/${editingVaultId}`, payload);
      } else {
        await axios.post(`${BACKEND_URL}/api/vault`, payload);
      }
      await fetchVaultItems();
      resetVaultForm();
    } catch (err: any) {
      console.error(err);
      await showAlert(
        "Vault Save Failed",
        err.response?.data?.message || "Failed to save vault item"
      );
    }
  };

  const startEditVaultItem = (item: VaultItem) => {
    const fallbackCategory = VAULT_CATEGORIES.includes(item.category) ? item.category : "audio";
    const allowedSubtypes = VAULT_CATEGORY_SUBTYPE_MAP[fallbackCategory];
    const fallbackSubtype = item.subtype && allowedSubtypes.includes(item.subtype)
      ? item.subtype
      : allowedSubtypes[0];

    setEditingVaultId(item.id);
    setVaultForm({
      category: fallbackCategory,
      subtype: fallbackSubtype,
      name: item.name || "",
      description: item.description || "",
      source: item.source || "",
      url: item.url || "",
      tags: Array.isArray(item.tags) ? item.tags.join(", ") : "",
    });
  };

  const removeVaultItem = async (item: VaultItem) => {
    const confirmed = await showConfirm(
      "Delete Vault Item",
      `Delete vault item "${item.name}"?`
    );
    if (!confirmed) return;
    try {
      await axios.delete(`${BACKEND_URL}/api/vault/${item.id}`);
      await fetchVaultItems();
    } catch (err: any) {
      console.error(err);
      await showAlert(
        "Vault Delete Failed",
        err.response?.data?.message || "Failed to delete vault item"
      );
    }
  };

  const filteredVaultItems = vaultItems.filter((item) => {
    const categoryMatch = vaultFilterCategory ? item.category === vaultFilterCategory : true;
    const subtypeMatch = vaultFilterSubtype ? item.subtype === vaultFilterSubtype : true;
    return categoryMatch && subtypeMatch;
  });

  const uniqueCategories = Array.from(new Set(vaultItems.map((item) => item.category).filter(Boolean)));
  const uniqueSubtypes = Array.from(new Set(vaultItems.map((item) => item.subtype || "").filter(Boolean)));
  const currentPhaseRequirements = PHASE_REQUIREMENTS[project.currentPhase]?.subtypes || [];
  const completedPhaseCount = project.phases.filter((phase) => Boolean(phase.completedAt)).length;

  return (
    <div className={`project-card ${workspaceMode ? "project-card-workspace-mode" : ""}`}>
      <div className={`project-card-header ${workspaceMode ? "workspace-mode" : ""}`} onClick={toggleExpanded}>
        <div className="project-card-title">
          <h3>{project.title}</h3>
          <span className="project-card-template">{project.template}</span>
        </div>
        <div className="project-card-status">
          <span className={`project-status-badge ${project.status}`}>
            {project.status}
          </span>
          <span className="project-phase-indicator">
            Phase {project.currentPhase}/3: {currentPhaseData?.phaseName}
          </span>
        </div>
      </div>

      {isOpen && (
        <div className={`project-card-body ${workspaceMode ? "workspace-mode" : ""}`}>
          <div className="project-workspace">
            <section className="project-panel project-panel-objective">
              <div className="project-panel-header">
                <div>
                  <p className="project-panel-label">Objective</p>
                  <h4>Current phase</h4>
                </div>
                <span className="project-panel-phase-chip">
                  Phase {project.currentPhase}: {currentPhaseData?.phaseName}
                </span>
              </div>

              <div className="project-panel-body">
                {currentPhaseData ? (
                <div className="phase-section current project-phase-focus">
                  <div className="phase-header">
                    <h4>
                      Phase {currentPhaseData.phaseNumber}: {currentPhaseData.phaseName}
                    </h4>
                    {currentPhaseData.completedAt ? (
                      <span className="phase-completed">✓ Completed</span>
                    ) : null}
                  </div>

                  <div className="phase-tasks">
                    {currentPhaseData.tasks.map((task) => (
                      <label key={task.id} className="task-item">
                        <input
                          type="checkbox"
                          checked={task.completed}
                          onChange={(e) => handleTaskToggle(task.id, e.target.checked)}
                        />
                        <span className={task.completed ? "completed" : ""}>{task.label}</span>
                        {task.completedAt ? (
                          <span className="task-completed-time">
                            {new Date(task.completedAt).toLocaleDateString()}
                          </span>
                        ) : null}
                      </label>
                    ))}
                  </div>

                  <div className="phase-requirements">
                    <div className="phase-requirements-title">Required vault items</div>
                    <div className="phase-requirements-list">
                      {currentPhaseRequirements.map((subtype) => {
                        const hasItem = vaultItems.some((item) => item.subtype === subtype);
                        return (
                          <div
                            key={subtype}
                            className={`phase-requirement-item ${hasItem ? "fulfilled" : "pending"}`}
                          >
                            {hasItem ? "✓" : "◯"} {subtype}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
                ) : null}
              </div>
            </section>

            <section className="project-panel project-panel-vault vault-section">
              <div className="project-panel-header">
                <div>
                  <p className="project-panel-label">Vault</p>
                  <h4>Assets</h4>
                </div>
                <div className="vault-panel-header-controls">
                  <button
                    type="button"
                    className="vault-detach-button"
                    onClick={() => setVaultDetached(true)}
                    title="Open Vault in Window"
                    disabled={vaultDetached}
                  >
                    ⧉ Open in Window
                  </button>
                  <button type="button" className="vault-refresh-button" onClick={fetchVaultItems}>
                    Refresh
                  </button>
                </div>
              </div>

              <div className="project-panel-body project-panel-body-vault">
                {vaultDetached ? (
                  <div className="vault-detached-placeholder">
                    <span className="vault-detached-icon">⧉</span>
                    <p>Vault is open in a separate window</p>
                    <p className="vault-detached-count">
                      {vaultItems.length} item{vaultItems.length !== 1 ? "s" : ""}
                    </p>
                    <button
                      type="button"
                      className="vault-reattach-button"
                      onClick={() => setVaultDetached(false)}
                    >
                      Reattach
                    </button>
                  </div>
                ) : (
                  <VaultPanelContent
                    vaultForm={vaultForm}
                    setVaultForm={setVaultForm}
                    editingVaultId={editingVaultId}
                    vaultFilterCategory={vaultFilterCategory}
                    setVaultFilterCategory={setVaultFilterCategory}
                    vaultFilterSubtype={vaultFilterSubtype}
                    setVaultFilterSubtype={setVaultFilterSubtype}
                    filteredVaultItems={filteredVaultItems}
                    vaultLoading={vaultLoading}
                    vaultError={vaultError}
                    uniqueCategories={uniqueCategories}
                    uniqueSubtypes={uniqueSubtypes}
                    onSubmit={submitVaultItem}
                    onStartEdit={startEditVaultItem}
                    onRemove={removeVaultItem}
                    onResetForm={resetVaultForm}
                  />
                )}
              </div>
            </section>

            {vaultDetached ? (
              <VaultWindow
                projectTitle={project.title}
                onClose={() => setVaultDetached(false)}
                onRefresh={fetchVaultItems}
                vaultForm={vaultForm}
                setVaultForm={setVaultForm}
                editingVaultId={editingVaultId}
                vaultFilterCategory={vaultFilterCategory}
                setVaultFilterCategory={setVaultFilterCategory}
                vaultFilterSubtype={vaultFilterSubtype}
                setVaultFilterSubtype={setVaultFilterSubtype}
                filteredVaultItems={filteredVaultItems}
                vaultLoading={vaultLoading}
                vaultError={vaultError}
                uniqueCategories={uniqueCategories}
                uniqueSubtypes={uniqueSubtypes}
                onSubmit={submitVaultItem}
                onStartEdit={startEditVaultItem}
                onRemove={removeVaultItem}
                onResetForm={resetVaultForm}
              />
            ) : null}

            <section className="project-panel project-panel-meta">
              <div className="project-panel-header">
                <div>
                  <p className="project-panel-label">Metadata / Actions</p>
                  <h4>Project control</h4>
                </div>
              </div>

              <div className="project-panel-body project-panel-body-meta">
              <div className="project-meta-block">
                <div className="project-meta-row">
                  <span className="project-meta-key">Title</span>
                  <span className="project-meta-value">{project.title}</span>
                </div>
                <div className="project-meta-row">
                  <span className="project-meta-key">Template</span>
                  <span className="project-meta-value">{project.template}</span>
                </div>
                <div className="project-meta-row">
                  <span className="project-meta-key">Status</span>
                  <span className="project-meta-value">{project.status}</span>
                </div>
                <div className="project-meta-row">
                  <span className="project-meta-key">Created</span>
                  <span className="project-meta-value">{new Date(project.createdAt).toLocaleDateString()}</span>
                </div>
                <div className="project-meta-row">
                  <span className="project-meta-key">Updated</span>
                  <span className="project-meta-value">{new Date(project.updatedAt).toLocaleDateString()}</span>
                </div>
              </div>

              <div className="project-phase-status-panel">
                <div className="phase-requirements-title">Phase status</div>
                <div className="project-phase-status-list">
                  {project.phases.map((phase) => {
                    const isCurrent = phase.phaseNumber === project.currentPhase;
                    const isPast = phase.phaseNumber < project.currentPhase;
                    const completedTasks = phase.tasks.filter((task) => task.completed).length;

                    return (
                      <div
                        key={phase.phaseNumber}
                        className={`project-phase-status-item ${isCurrent ? "current" : ""} ${isPast ? "past" : ""}`}
                      >
                        <div className="project-phase-status-title">
                          <span>Phase {phase.phaseNumber}</span>
                          <span>{phase.phaseName}</span>
                        </div>
                        <div className="project-phase-status-meta">
                          {completedTasks} / {phase.tasks.length} tasks
                          {phase.completedAt ? " • Completed" : isCurrent ? " • Current" : isPast ? " • Archived" : " • Upcoming"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="project-action-panel">
                <div className="project-action-summary">
                  <span>{completedPhaseCount} / 3 phases complete</span>
                  <span>{vaultItems.length} vault items</span>
                </div>

                {allCurrentPhaseTasks && project.currentPhase < 3 ? (
                  <button
                    className="advance-phase-button"
                    onClick={handleAdvancePhase}
                    disabled={advancing}
                  >
                    {advancing ? "Advancing..." : `Advance to Phase ${project.currentPhase + 1}`}
                  </button>
                ) : null}

                {allCurrentPhaseTasks && project.currentPhase === 3 ? (
                  <button
                    className="complete-project-button"
                    onClick={handleAdvancePhase}
                    disabled={advancing}
                  >
                    {advancing ? "Completing..." : "Complete Project"}
                  </button>
                ) : null}

                {!allCurrentPhaseTasks ? (
                  <div className="project-action-note">
                    Complete current phase tasks and required vault items before advancing.
                  </div>
                ) : null}

                <button
                  className="delete-project-button"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  {deleting ? "Deleting..." : "Delete Project"}
                </button>
              </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
