import React, { useState } from "react";
import { type CreateProjectRequest, type ProjectTemplate } from "../../types/project";
import { TemplatePicker } from "../TemplatePicker/TemplatePicker";
import "./OnboardingFlow.css";

interface OnboardingFlowProps {
  onCreate: (data: CreateProjectRequest) => Promise<void>;
}

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({ onCreate }) => {
  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState<ProjectTemplate>("audio");
  const [creating, setCreating] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Project name is required.");
      return;
    }

    setCreating(true);
    setError(null);
    setStatusMessage("Initializing project workspace...");

    try {
      await onCreate({
        title: trimmedTitle,
        template,
      });
      setIsTransitioning(true);
      setStatusMessage("Project initialized. Entering project view...");
    } catch (err: any) {
      setError(err.message || "Failed to initialize project");
      setStatusMessage(null);
      setCreating(false);
    }
  };

  return (
    <section className={`onboarding-flow ${isTransitioning ? "is-transitioning" : ""}`}>
      <div className="onboarding-flow__panel">
        <h2 className="onboarding-flow__title">Initialize System</h2>
        <p className="onboarding-flow__subtitle">Create your first project</p>

        <form className="onboarding-flow__form" onSubmit={handleSubmit}>
          <TemplatePicker
            value={template}
            onChange={setTemplate}
            disabled={creating}
            inputId="onboarding-template"
          />

          <div className="onboarding-flow__field">
            <label htmlFor="onboarding-title">Project Name</label>
            <input
              id="onboarding-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter project name..."
              autoFocus
              disabled={creating}
            />
          </div>

          {error && <div className="onboarding-flow__error">{error}</div>}

          {statusMessage && !error && (
            <div className="onboarding-flow__status" aria-live="polite">
              <span className={`onboarding-flow__status-dot ${creating ? "is-pulsing" : ""}`} />
              {statusMessage}
            </div>
          )}

          <button type="submit" className="onboarding-flow__submit" disabled={creating}>
            <span>{creating ? "Initializing..." : "Initialize"}</span>
            {creating && <span className="onboarding-flow__spinner" aria-hidden="true" />}
          </button>
        </form>
      </div>
    </section>
  );
};