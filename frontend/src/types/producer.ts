/**
 * Frontend types for Producer View
 * Aggregates "what's active, what's blocked, what's next" from all projects
 */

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
