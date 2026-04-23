/**
 * Vault Schema — Service Business Edition
 * Categories and subtypes for service workflow deliverables.
 * Modular: adapt category/subtype lists for any service vertical.
 */
export const VAULT_CATEGORY_SUBTYPE_MAP = {
  intake: ["intake-form", "signed-agreement", "client-brief"],
  deliverable: ["final-report", "proposal", "invoice", "receipt"],
  asset: ["photo", "design-file", "reference-doc"],
  communication: ["email-thread", "meeting-notes", "feedback-doc"],
  source: ["project-source", "drive-folder"],
} as const;

export const VAULT_CATEGORIES = Object.keys(VAULT_CATEGORY_SUBTYPE_MAP) as Array<keyof typeof VAULT_CATEGORY_SUBTYPE_MAP>;

export const VAULT_SUBTYPES = Object.values(VAULT_CATEGORY_SUBTYPE_MAP).flat();

export function isValidCategorySubtype(category: string, subtype: string): boolean {
  const allowedSubtypes = VAULT_CATEGORY_SUBTYPE_MAP[category as keyof typeof VAULT_CATEGORY_SUBTYPE_MAP];
  if (!allowedSubtypes) return false;
  return allowedSubtypes.includes(subtype as never);
}
