/**
 * Producer Engine
 * Enriches ProducerSummary with vault/requirements awareness.
 * Mirrors the Objective Engine's vault logic so Producer and Objective
 * always reflect the same blocked state.
 */

import type { ProducerSummary, ProducerProjectItem } from "../types/producer";
import { dedupeNormalizedBlockers, getCanonicalVaultBlocker } from "./blockerUtils";

export interface VaultRequirementsEntry {
  requiredSubtypes: string[];
  availableSubtypes: string[];
}

export type VaultRequirementsMap = Record<string, VaultRequirementsEntry>;

export class ProducerEngine {
  /** Deduplicate a list by projectId, keeping first occurrence. */
  private static dedup(items: ProducerProjectItem[]): ProducerProjectItem[] {
    const seen = new Set<string>();
    return items.filter((item) => {
      if (seen.has(item.projectId)) return false;
      seen.add(item.projectId);
      return true;
    });
  }

  /**
   * Enrich a raw ProducerSummary with vault/requirements data.
   *
   * For each project item:
  *   - If required vault subtypes are missing → workflowStatus becomes "blocked",
  *     blockers list gets canonical vault blockers, nextAction becomes "Add [subtype]"
    *   - Blocked remains a condition, not a replacement for active lifecycle status
    *   - Active includes all non-complete projects, including blocked ones
    *   - Blocked is the subset of active projects with blockers
   *   - The next list is filtered to remove newly-blocked items
   *
   * This ensures Producer and Objective always reflect the same state.
   */
  static enrichWithVault(
    summary: ProducerSummary,
    vaultMap: VaultRequirementsMap
  ): ProducerSummary {
    const enrichItem = (item: ProducerProjectItem): ProducerProjectItem => {
      const entry = vaultMap[item.projectId];
      if (!entry) return item;

      const { requiredSubtypes, availableSubtypes } = entry;
      const available = new Set(availableSubtypes);
      const missing = requiredSubtypes.filter((s) => !available.has(s));

      if (missing.length === 0) return item;

      const firstMissing = missing[0];

      return {
        ...item,
        workflowStatus: "blocked",
        blockers: dedupeNormalizedBlockers([
          ...item.blockers.filter((blocker) => !getCanonicalVaultBlocker(blocker)),
          ...missing.map((subtype) => `MISSING REQUIRED VAULT ASSET: ${subtype}`),
        ]),
        nextAction: `Add ${firstMissing}`,
      };
    };

    const enrichedFromActive = summary.active.map((item) => enrichItem(item));
    const enrichedFromBlocked = summary.blocked.map((item) => enrichItem(item));

    // Active is a lifecycle group: all non-complete projects remain active,
    // even when they are currently blocked.
    const enrichedActive = [...enrichedFromActive, ...enrichedFromBlocked].filter(
      (item) => item.workflowStatus !== "complete"
    );

    // Blocked is a condition subset of active projects.
    const enrichedBlocked = [...enrichedFromActive, ...enrichedFromBlocked].filter(
      (item) => item.workflowStatus === "blocked"
    );

    // Next only includes projects that can actually proceed right now.
    const enrichedNext = summary.next
      .map((item) => enrichItem(item))
      .filter((item) => item.workflowStatus !== "blocked");

    const finalActive = this.dedup(enrichedActive);
    const finalBlocked = this.dedup(enrichedBlocked);
    const finalNext = this.dedup(enrichedNext);

    return {
      ...summary,
      active: finalActive,
      blocked: finalBlocked,
      next: finalNext,
      counts: {
        active: finalActive.length,
        blocked: finalBlocked.length,
        complete: summary.counts.complete,
      },
    };
  }
}
