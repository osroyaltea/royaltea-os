export interface ProducerProjectItem {
  projectId: string;
  title: string;
  template: string;
  currentPhase: number;
  phaseName: string;
  completedTasks: number;
  totalTasks: number;
  blockers: string[];
  nextAction: string;
  workflowStatus: "active" | "blocked" | "complete";
  updatedAt: string;
}

export interface ProducerSummary {
  active: ProducerProjectItem[];
  blocked: ProducerProjectItem[];
  next: ProducerProjectItem[];
  counts: {
    active: number;
    blocked: number;
    complete: number;
  };
  objectiveProjectId: string | null;
  generatedAt: string;
}

type PhaseTask = {
  id: string;
  label: string;
  completed: boolean;
};

type Phase = {
  phaseNumber: number;
  phaseName: string;
  tasks: PhaseTask[];
};

type ProjectLike = {
  _id?: { toString(): string };
  id?: string;
  title: string;
  template?: string;
  currentPhase: number;
  phases: Phase[];
  status: "active" | "complete";
  updatedAt?: Date | string;
};

function toProjectId(project: ProjectLike): string {
  if (project.id) return project.id;
  if (project._id) return project._id.toString();
  return "unknown-project";
}

function toTimestamp(value?: Date | string): string {
  if (!value) return new Date(0).toISOString();
  if (value instanceof Date) return value.toISOString();
  return new Date(value).toISOString();
}

function deriveProjectItem(project: ProjectLike): ProducerProjectItem {
  const currentPhase = project.phases.find(
    (phase) => phase.phaseNumber === project.currentPhase,
  );

  if (!currentPhase) {
    return {
      projectId: toProjectId(project),
      title: project.title,
      template: project.template || "unknown",
      currentPhase: project.currentPhase,
      phaseName: "Unknown Phase",
      completedTasks: 0,
      totalTasks: 0,
      blockers: ["Current phase could not be resolved"],
      nextAction: "Review project workflow data",
      workflowStatus: "blocked",
      updatedAt: toTimestamp(project.updatedAt),
    };
  }

  const completedTasks = currentPhase.tasks.filter((task) => task.completed).length;
  const totalTasks = currentPhase.tasks.length;
  const incompleteTasks = currentPhase.tasks.filter((task) => !task.completed);

  if (project.status === "complete") {
    return {
      projectId: toProjectId(project),
      title: project.title,
      template: project.template || "unknown",
      currentPhase: project.currentPhase,
      phaseName: currentPhase.phaseName,
      completedTasks: totalTasks,
      totalTasks,
      blockers: [],
      nextAction: "Review completed release",
      workflowStatus: "complete",
      updatedAt: toTimestamp(project.updatedAt),
    };
  }

  const blockers =
    incompleteTasks.length > 0
      ? [
          `${incompleteTasks.length} incomplete task${incompleteTasks.length === 1 ? "" : "s"} in ${currentPhase.phaseName}`,
        ]
      : [];

  const nextAction =
    incompleteTasks.length > 0
      ? incompleteTasks[0].label
      : project.currentPhase < 3
        ? `Advance to Phase ${project.currentPhase + 1}`
        : "Mark project as complete";

  return {
    projectId: toProjectId(project),
    title: project.title,
    template: project.template || "unknown",
    currentPhase: project.currentPhase,
    phaseName: currentPhase.phaseName,
    completedTasks,
    totalTasks,
    blockers,
    nextAction,
    workflowStatus: blockers.length > 0 ? "blocked" : "active",
    updatedAt: toTimestamp(project.updatedAt),
  };
}

export function deriveProducerSummary(projects: ProjectLike[]): ProducerSummary {
  const projectItems = [...projects]
    .sort(
      (left, right) =>
        new Date(toTimestamp(right.updatedAt)).getTime() -
        new Date(toTimestamp(left.updatedAt)).getTime(),
    )
    .map(deriveProjectItem);

  const active = projectItems.filter((item) => item.workflowStatus !== "complete");
  const blocked = active.filter((item) => item.workflowStatus === "blocked");
  const next = [...active]
    .sort((left, right) => {
      if (left.workflowStatus !== right.workflowStatus) {
        return left.workflowStatus === "active" ? -1 : 1;
      }
      return new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime();
    })
    .slice(0, 3);

  return {
    active,
    blocked,
    next,
    counts: {
      active: active.length,
      blocked: blocked.length,
      complete: projectItems.filter((item) => item.workflowStatus === "complete").length,
    },
    objectiveProjectId: active[0]?.projectId || null,
    generatedAt: new Date().toISOString(),
  };
}