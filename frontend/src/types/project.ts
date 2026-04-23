/**
 * Frontend types for DOSSIER OS projects
 * Must match backend types
 */

export interface PhaseTask {
  id: string;
  label: string;
  completed: boolean;
  completedAt?: string;
}

export interface Phase {
  phaseNumber: 1 | 2 | 3;
  phaseName: string;
  tasks: PhaseTask[];
  completedAt?: string;
}

export type ProjectTemplate = "service" | "consultation" | "product-order" | "event";

export interface Project {
  id: string;
  userId: string;
  title: string;
  type: string;
  template: ProjectTemplate;
  currentPhase: 1 | 2 | 3;
  phases: Phase[];
  status: "active" | "complete";
  description?: string;
  metadata?: Record<string, any>;
  folderPath: string;
  rootFolder: string;
  createdAt: string;
  updatedAt: string;
  ownerId?: string;        // v2: workspace owner id (defaults to "self" if absent)
  ownerType?: "self" | "client";  // v2: workspace type (defaults to "self" if absent)
}

export interface VaultItem {
  id: string;
  projectId: string;
  category: string;
  subtype?: string;
  name: string;
  description?: string;
  source?: string;
  url?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export type VaultFormState = {
  category: string;
  subtype: string;
  name: string;
  description: string;
  source: string;
  url: string;
  tags: string;
};

export interface CreateProjectRequest {
  title: string;
  template: ProjectTemplate;
  type?: string;
  description?: string;
  metadata?: Record<string, any>;
}

export interface ToggleTaskRequest {
  phaseNumber: 1 | 2 | 3;
  taskId: string;
  completed: boolean;
}

export interface CreateTaskRequest {
  label: string;
  phaseNumber?: 1 | 2 | 3;
}

export interface DeleteTaskRequest {
  taskId: string;
  phaseNumber?: 1 | 2 | 3;
}

export const PROJECT_TEMPLATES: Array<{ value: ProjectTemplate; label: string; description: string }> = [
  {
    value: "service",
    label: "Service Engagement",
    description: "Intake → Execution → Delivery",
  },
  {
    value: "consultation",
    label: "Consultation",
    description: "Discovery → Analysis → Recommendation",
  },
  {
    value: "product-order",
    label: "Product Order",
    description: "Selection → Procurement → Fulfillment",
  },
  {
    value: "event",
    label: "Event",
    description: "Planning → Preparation → Execution",
  },
];
