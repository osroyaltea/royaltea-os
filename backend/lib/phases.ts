/**
 * Phase Templates — Service Business Edition
 * Defines 3-phase workflows for different service project types.
 * Modular: add new templates for any service vertical.
 */

export interface PhaseTask {
  id: string;
  label: string;
  completed: boolean;
  completedAt?: Date;
}

export interface Phase {
  phaseNumber: 1 | 2 | 3;
  phaseName: string;
  tasks: PhaseTask[];
  completedAt?: Date;
}

export type ProjectTemplate = "service" | "consultation" | "product-order" | "event";

/**
 * Service template: Intake → Execution → Delivery
 * Generic service engagement workflow.
 */
const serviceTemplate: Phase[] = [
  {
    phaseNumber: 1,
    phaseName: "Intake",
    tasks: [
      { id: "intake-1", label: "Complete client intake form", completed: false },
      { id: "intake-2", label: "Confirm service scope and pricing", completed: false },
      { id: "intake-3", label: "Collect signed agreement", completed: false },
      { id: "intake-4", label: "Schedule appointment", completed: false },
    ],
  },
  {
    phaseNumber: 2,
    phaseName: "Execution",
    tasks: [
      { id: "exec-1", label: "Confirm appointment and resources", completed: false },
      { id: "exec-2", label: "Deliver service", completed: false },
      { id: "exec-3", label: "Document progress and notes", completed: false },
      { id: "exec-4", label: "Collect client feedback", completed: false },
    ],
  },
  {
    phaseNumber: 3,
    phaseName: "Delivery",
    tasks: [
      { id: "del-1", label: "Prepare final deliverables", completed: false },
      { id: "del-2", label: "Issue invoice", completed: false },
      { id: "del-3", label: "Confirm payment received", completed: false },
      { id: "del-4", label: "Archive project and update client history", completed: false },
    ],
  },
];

/**
 * Consultation template: Discovery → Analysis → Recommendation
 */
const consultationTemplate: Phase[] = [
  {
    phaseNumber: 1,
    phaseName: "Discovery",
    tasks: [
      { id: "disc-1", label: "Conduct intake interview", completed: false },
      { id: "disc-2", label: "Define goals and success criteria", completed: false },
      { id: "disc-3", label: "Gather existing documentation", completed: false },
      { id: "disc-4", label: "Sign consulting agreement", completed: false },
    ],
  },
  {
    phaseNumber: 2,
    phaseName: "Analysis",
    tasks: [
      { id: "anal-1", label: "Analyze client situation", completed: false },
      { id: "anal-2", label: "Research solutions", completed: false },
      { id: "anal-3", label: "Draft recommendations", completed: false },
      { id: "anal-4", label: "Review with client", completed: false },
    ],
  },
  {
    phaseNumber: 3,
    phaseName: "Recommendation",
    tasks: [
      { id: "rec-1", label: "Finalize recommendation report", completed: false },
      { id: "rec-2", label: "Present findings", completed: false },
      { id: "rec-3", label: "Issue invoice", completed: false },
      { id: "rec-4", label: "Archive and close engagement", completed: false },
    ],
  },
];

/**
 * Product Order template: Selection → Procurement → Fulfillment
 */
const productOrderTemplate: Phase[] = [
  {
    phaseNumber: 1,
    phaseName: "Selection",
    tasks: [
      { id: "sel-1", label: "Confirm product requirements with client", completed: false },
      { id: "sel-2", label: "Select products and quantities", completed: false },
      { id: "sel-3", label: "Get client approval on selection", completed: false },
      { id: "sel-4", label: "Confirm pricing and deposit", completed: false },
    ],
  },
  {
    phaseNumber: 2,
    phaseName: "Procurement",
    tasks: [
      { id: "proc-1", label: "Place supplier order", completed: false },
      { id: "proc-2", label: "Track order status", completed: false },
      { id: "proc-3", label: "Receive and inspect goods", completed: false },
      { id: "proc-4", label: "Notify client of arrival", completed: false },
    ],
  },
  {
    phaseNumber: 3,
    phaseName: "Fulfillment",
    tasks: [
      { id: "ful-1", label: "Prepare order for client", completed: false },
      { id: "ful-2", label: "Complete delivery or pickup", completed: false },
      { id: "ful-3", label: "Issue final invoice", completed: false },
      { id: "ful-4", label: "Record in client history", completed: false },
    ],
  },
];

/**
 * Event template: Planning → Preparation → Execution
 */
const eventTemplate: Phase[] = [
  {
    phaseNumber: 1,
    phaseName: "Planning",
    tasks: [
      { id: "plan-1", label: "Define event scope and date", completed: false },
      { id: "plan-2", label: "Confirm client requirements", completed: false },
      { id: "plan-3", label: "Book venue and resources", completed: false },
      { id: "plan-4", label: "Sign event agreement", completed: false },
    ],
  },
  {
    phaseNumber: 2,
    phaseName: "Preparation",
    tasks: [
      { id: "prep-1", label: "Coordinate suppliers and vendors", completed: false },
      { id: "prep-2", label: "Confirm logistics and timeline", completed: false },
      { id: "prep-3", label: "Send client confirmation", completed: false },
      { id: "prep-4", label: "Final walkthrough", completed: false },
    ],
  },
  {
    phaseNumber: 3,
    phaseName: "Execution",
    tasks: [
      { id: "exe-1", label: "Run the event", completed: false },
      { id: "exe-2", label: "Document outcomes and photos", completed: false },
      { id: "exe-3", label: "Collect client feedback", completed: false },
      { id: "exe-4", label: "Issue invoice and archive", completed: false },
    ],
  },
];

export const PHASE_TEMPLATES: Record<ProjectTemplate, Phase[]> = {
  service: serviceTemplate,
  consultation: consultationTemplate,
  "product-order": productOrderTemplate,
  event: eventTemplate,
};

export function getPhaseTemplate(template: ProjectTemplate): Phase[] {
  return PHASE_TEMPLATES[template] ?? serviceTemplate;
}
