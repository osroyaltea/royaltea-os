import { useContext, useState } from "react";
import { ProjectContext } from "../../context/ProjectContext";
import { useModal } from "../../context/ModalContext";

export default function Dashboard({
  onSelectProject,
}: {
  onSelectProject: (project: any) => void;
}) {
  const context = useContext(ProjectContext);
  const { showAlert, showConfirm } = useModal();
  if (!context)
    throw new Error("Dashboard must be used within ProjectProvider");

  const { projects, loading, error, deleteProject } = context;
  const [pendingProjectName, setPendingProjectName] = useState("");
  const [pendingProjectType, setPendingProjectType] = useState<
    "single" | "album"
  >("single");
  const [isCreating, setIsCreating] = useState(false);
  const [deletingProjectId, setDeletingProjectId] = useState<string | null>(null);

  const handleCreate = async (type: "single" | "album") => {
    setPendingProjectType(type);
    setIsCreating(true);
    try {
      const name =
        pendingProjectName.trim() || `Untitled ${type.toUpperCase()}`;
      const newProj = await context.createProject({
        title: name,
        type: "personal",
        template: "audio",
        metadata: { projectType: type },
      });
      if (newProj) {
        onSelectProject(newProj);
      }
    } catch (e) {
      console.error(e);
      await showAlert("Create Project Failed", "Failed to create project");
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async (project: any) => {
    const confirmed = await showConfirm(
      "Delete Project",
      `Delete \"${project.title || "UNTITLED PROJECT"}\"? This cannot be undone.`
    );
    if (!confirmed) {
      return;
    }

    setDeletingProjectId(project.id);
    try {
      await deleteProject(project.id);
    } catch (e) {
      console.error(e);
      await showAlert("Delete Project Failed", "Failed to delete project");
    } finally {
      setDeletingProjectId(null);
    }
  };

  if (loading) {
    return (
      <div
        className="dossier-shell"
        style={{ color: "var(--dossier-text-secondary)", padding: 40 }}
      >
        INITIALIZING SYSTEM...
      </div>
    );
  }

  if (error) {
    return (
      <div
        className="dossier-shell"
        style={{ color: "var(--dossier-warning-text)", padding: 40 }}
      >
        SYSTEM ERROR // {error}
      </div>
    );
  }

  return (
    <div
      className="dossier-shell"
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        padding: "22px",
        overflow: "auto",
        gap: 20,
      }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 20,
        }}
      >
        <div>
          <div
            className="dossier-system-label"
            style={{
              fontSize: 10,
              letterSpacing: "0.14em",
              color: "var(--dossier-text-secondary)",
              marginBottom: 4,
            }}
          >
            DOSSIER OS // PROJECT LAUNCHER
          </div>
          <h1
            className="dossier-brand-jitter"
            style={{
              margin: 0,
              fontSize: 34,
              letterSpacing: "0.24em",
              lineHeight: 1,
              fontFamily: "var(--dossier-font-brand)",
              fontWeight: "normal",
            }}
          >
            DOSSIER OS
          </h1>
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          <div
            style={{
              padding: "4px 8px",
              border: "1px solid rgba(232,233,231,0.2)",
              fontSize: 10,
              letterSpacing: "0.1em",
            }}
          >
            SYSTEM STATE: BOOT
          </div>
        </div>
      </header>

      <section
        style={{
          border: "1px solid rgba(232,233,231,0.22)",
          backgroundColor: "rgba(10,12,10,0.42)",
          padding: "16px",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <div
          style={{
            fontSize: 10,
            letterSpacing: "0.18em",
            color: "var(--dossier-text-secondary)",
            textTransform: "uppercase",
          }}
        >
          RECENT PROJECTS
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {projects.length === 0 ? (
            <p
              style={{
                margin: 0,
                color: "var(--dossier-text-secondary)",
                fontSize: 12,
              }}
            >
              No projects yet. Create a Single or Album project to enter the
              desktop.
            </p>
          ) : (
            projects.map((project) => (
              <div
                key={project.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 14,
                  padding: "12px",
                  border: "1px solid rgba(232, 233, 231, 0.12)",
                  backgroundColor: "rgba(255, 255, 255, 0.02)",
                }}
              >
                <div>
                  <div style={{ fontSize: 12, letterSpacing: "0.1em" }}>
                    {project.title || "UNTITLED PROJECT"}
                  </div>
                  <div
                    style={{
                      color: "var(--dossier-text-secondary)",
                      fontSize: 10,
                      marginTop: 4,
                    }}
                  >
                    STATUS: {project.status?.toUpperCase() || "PENDING"} ·
                    PHASE: {project.currentPhase || 1}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => onSelectProject(project)}
                    style={{
                      backgroundColor: "transparent",
                      color: "var(--dossier-text-primary)",
                      border: "1px solid var(--dossier-text-primary)",
                      padding: "6px 12px",
                      cursor: "pointer",
                      fontSize: 10,
                      letterSpacing: "0.14em",
                    }}
                  >
                    OPEN
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(project)}
                    disabled={deletingProjectId === project.id}
                    style={{
                      backgroundColor: "transparent",
                      color: "var(--dossier-warning-text)",
                      border: "1px solid var(--dossier-warning-text)",
                      padding: "6px 12px",
                      cursor: deletingProjectId === project.id ? "not-allowed" : "pointer",
                      fontSize: 10,
                      letterSpacing: "0.14em",
                      opacity: deletingProjectId === project.id ? 0.6 : 1,
                    }}
                  >
                    {deletingProjectId === project.id ? "DELETING..." : "DELETE"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section
        style={{
          border: "1px solid rgba(232,233,231,0.22)",
          backgroundColor: "rgba(10,12,10,0.42)",
          padding: "16px",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <div
          style={{
            fontSize: 10,
            letterSpacing: "0.18em",
            color: "var(--dossier-text-secondary)",
            textTransform: "uppercase",
          }}
        >
          NEW PROJECT
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span
              style={{
                fontSize: 10,
                letterSpacing: "0.1em",
                color: "var(--dossier-text-secondary)",
              }}
            >
              Project Name
            </span>
            <input
              type="text"
              value={pendingProjectName}
              onChange={(e) => setPendingProjectName(e.target.value)}
              placeholder="Enter project name"
              style={{
                background: "transparent",
                border: "none",
                borderBottom: "1px solid rgba(232, 233, 231, 0.32)",
                color: "var(--dossier-text-primary)",
                padding: "8px 0",
                fontSize: 12,
                outline: "none",
              }}
            />
          </label>
          <div style={{ display: "flex", gap: 12 }}>
            <button
              type="button"
              onClick={() => handleCreate("single")}
              disabled={isCreating}
              style={{
                backgroundColor:
                  pendingProjectType === "single"
                    ? "var(--dossier-text-primary)"
                    : "transparent",
                color:
                  pendingProjectType === "single"
                    ? "#000"
                    : "var(--dossier-text-primary)",
                border: "1px solid var(--dossier-text-primary)",
                padding: "6px 12px",
                cursor: "pointer",
                fontSize: 10,
                letterSpacing: "0.14em",
              }}
            >
              NEW SINGLE
            </button>
            <button
              type="button"
              onClick={() => handleCreate("album")}
              disabled={isCreating}
              style={{
                backgroundColor:
                  pendingProjectType === "album"
                    ? "var(--dossier-text-primary)"
                    : "transparent",
                color:
                  pendingProjectType === "album"
                    ? "#000"
                    : "var(--dossier-text-primary)",
                border: "1px solid var(--dossier-text-primary)",
                padding: "6px 12px",
                cursor: "pointer",
                fontSize: 10,
                letterSpacing: "0.14em",
              }}
            >
              NEW ALBUM
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
