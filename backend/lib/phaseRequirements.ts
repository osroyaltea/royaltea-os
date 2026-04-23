/**
 * Phase Requirements System — Service Business Edition
 *
 * Defines the required Vault subtypes for each service workflow phase.
 * Phases follow a 3-phase workflow: Intake → Execution → Delivery
 *
 * Modular: swap phase names and required subtypes for any service vertical.
 */

export type PhaseNumber = 1 | 2 | 3;

export type PhaseName = "Intake" | "Execution" | "Delivery";

export interface PhaseRequirement {
  phaseNumber: PhaseNumber;
  phaseName: PhaseName;
  requiredSubtypes: string[];
  description: string;
}

export const PHASE_REQUIREMENTS: Record<PhaseNumber, PhaseRequirement> = {
  1: {
    phaseNumber: 1,
    phaseName: "Intake",
    requiredSubtypes: ["intake-form", "signed-agreement", "client-brief"],
    description: "Intake phase: Capture client information and confirm scope",
  },
  2: {
    phaseNumber: 2,
    phaseName: "Execution",
    requiredSubtypes: ["proposal", "meeting-notes", "design-file"],
    description: "Execution phase: Deliver the service and document progress",
  },
  3: {
    phaseNumber: 3,
    phaseName: "Delivery",
    requiredSubtypes: ["final-report", "invoice", "receipt"],
    description: "Delivery phase: Finalize, invoice, and close the engagement",
  },
};

export function getPhaseRequirements(phaseNumber: PhaseNumber): PhaseRequirement | null {
  return PHASE_REQUIREMENTS[phaseNumber] || null;
}

export function getPhaseRequirementsByName(phaseName: PhaseName): PhaseRequirement | null {
  return (
    Object.values(PHASE_REQUIREMENTS).find((req) => req.phaseName === phaseName) || null
  );
}

export function getAllPhaseRequirements(): PhaseRequirement[] {
  return Object.values(PHASE_REQUIREMENTS);
}

export function validateVaultItemsForPhase(
  phaseNumber: PhaseNumber,
  availableSubtypes: string[]
): { isComplete: boolean; missingSubtypes: string[] } {
  const requirements = getPhaseRequirements(phaseNumber);
  if (!requirements) return { isComplete: false, missingSubtypes: [] };

  const missingSubtypes = requirements.requiredSubtypes.filter(
    (subtype) => !availableSubtypes.includes(subtype)
  );
  return { isComplete: missingSubtypes.length === 0, missingSubtypes };
}
