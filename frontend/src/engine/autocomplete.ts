/**
 * CE-7 Autocomplete
 * Derives ranked command suggestions from the canonical registry.
 * Pure function — no side effects, no parallel command system.
 */

import type { CommandDefinition } from "./commandTypes";
import type { ObjectiveState } from "../types/objective";

export interface AutocompleteSuggestion {
  /** The alias text that matched the input prefix */
  alias: string;
  /** Human-readable description from the registry */
  description: string;
  /** Text to fill into the input on accept (may add trailing space/quote for arg commands) */
  fillValue: string;
}

/** Commands boosted when the objective is in a particular state */
const RELEVANCE_BOOST: Record<string, ReadonlyArray<ObjectiveState["status"]>> = {
  "why blocked": ["blocked"],
  "suggest": ["blocked", "active"],
  "do it": ["active"],
  "next": ["active"],
  "what's missing": ["blocked"],
  "do": ["active"],
};

function normalizeQuery(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

function getAutocompleteFillValue(alias: string, usage: string): string {
  const normalizedAlias = alias.trim().toLowerCase();
  const normalizedUsage = usage.trim().toLowerCase();

  if (!normalizedUsage.startsWith(normalizedAlias)) {
    return alias;
  }

  const remainder = normalizedUsage.slice(normalizedAlias.length);
  if (remainder.startsWith(' "')) {
    return `${alias} "`;
  }

  if (remainder.startsWith(" ")) {
    return `${alias} `;
  }

  return alias;
}

/**
 * Returns deduplicated, ranked suggestions for the current input.
 * At most `maxResults` items are returned.
 */
export function getAutocompleteSuggestions(
  rawInput: string,
  definitions: CommandDefinition[],
  objectiveState: ObjectiveState,
  maxResults = 6
): AutocompleteSuggestion[] {
  const query = normalizeQuery(rawInput);

  if (!query) {
    return [];
  }

  type Candidate = {
    alias: string;
    description: string;
    fillValue: string;
    score: number;
  };

  const seenCommandIds = new Set<string>();
  const candidates: Candidate[] = [];

  for (const definition of definitions) {
    for (const alias of definition.aliases) {
      const normalized = alias.trim().toLowerCase();

      // Must start with the query string
      if (!normalized.startsWith(query)) {
        continue;
      }

      // Skip if we already have a suggestion for this command
      // (keeps the shortest/most canonical alias per command)
      if (seenCommandIds.has(definition.id)) {
        continue;
      }
      seenCommandIds.add(definition.id);

      // Score: lower = better
      // 0 = exact match, 1 = alias length (shorter = more specific), +100 if not objective-relevant
      let score = normalized === query ? 0 : normalized.length;

      const boostStatuses = RELEVANCE_BOOST[normalized];
      if (!boostStatuses || !boostStatuses.includes(objectiveState.status)) {
        score += 100;
      }

      const fillValue = getAutocompleteFillValue(alias, definition.usage);

      candidates.push({
        alias,
        description: definition.description,
        fillValue,
        score,
      });
    }
  }

  candidates.sort((a, b) => a.score - b.score);

  return candidates.slice(0, maxResults).map(({ alias, description, fillValue }) => ({
    alias,
    description,
    fillValue,
  }));
}
