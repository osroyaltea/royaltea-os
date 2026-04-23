/**
 * Objective System Types
 * Defines the shared state for objectives derived from project workflow
 */

export interface ObjectiveTask {
  id: string;
  label: string;
  completed: boolean;
  required: boolean;
}

export interface ObjectiveState {
  // Current objective
  objective: string | null;
  description: string | null;
  
  // Associated project
  projectId: string | null;
  projectTitle: string | null;
  
  // Current context
  currentPhase: number | null;
  phaseName: string | null;
  
  // Tasks for this objective
  tasks: ObjectiveTask[];
  completedTasks: number;
  totalTasks: number;
  
  // Blockers
  blockers: string[];
  canProceed: boolean;
  
  // Next action
  nextAction: string | null;
  
  // Status
  status: "idle" | "active" | "blocked" | "complete";
}

export interface ObjectiveCommand {
  command: "next" | "do" | "status" | "show" | "missing" | "blocked";
  response: string;
  state?: ObjectiveState;
}
