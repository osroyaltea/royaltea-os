import React, { useState } from "react";
import { useModal } from "../context/ModalContext";
import { type ProjectTemplate } from "../types/project";
import { TemplatePicker } from "./TemplatePicker/TemplatePicker";
import "./CreateProjectModal.css";

interface CreateProjectModalProps {
  onClose: () => void;
  onCreate: (data: { title: string; template: ProjectTemplate; description?: string }) => Promise<void>;
}

export const CreateProjectModal: React.FC<CreateProjectModalProps> = ({
  onClose,
  onCreate,
}) => {
  const { showAlert } = useModal();
  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState<ProjectTemplate>("service");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      await showAlert("Missing Title", "Please enter a project title");
      return;
    }

    setCreating(true);
    setStatusMessage("Creating project workspace...");
    try {
      await onCreate({
        title: title.trim(),
        template,
        description: description.trim() || undefined,
      });
      onClose();
    } catch (err: any) {
      await showAlert("Create Project Failed", err.message || "Failed to create project");
      setStatusMessage(null);
      setCreating(false);
    }
  };

  return (
    <div className="create-project-modal-overlay" onClick={onClose}>
      <div className="create-project-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="create-project-modal-header">
          <h2>Create New Project</h2>
          <button className="create-project-modal-close" onClick={onClose}>
            ✕
          </button>
        </div>

        <form className="create-project-form" onSubmit={handleSubmit}>
          <div className="create-project-form-group">
            <label htmlFor="title">Project Title *</label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter project title..."
              autoFocus
              required
              disabled={creating}
            />
          </div>

          <div className="create-project-form-group">
            <TemplatePicker
              value={template}
              onChange={setTemplate}
              disabled={creating}
              inputId="template"
              label="Project Template"
            />
          </div>

          <div className="create-project-form-group">
            <label htmlFor="description">Description (optional)</label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add a brief description..."
              rows={3}
              disabled={creating}
            />
          </div>

          {statusMessage && (
            <div className="create-project-status" aria-live="polite">
              <span className="create-project-status__dot" />
              {statusMessage}
            </div>
          )}

          <div className="create-project-modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={creating}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={creating}>
              <span>{creating ? "Creating..." : "Create Project"}</span>
              {creating && <span className="create-project-spinner" aria-hidden="true" />}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
