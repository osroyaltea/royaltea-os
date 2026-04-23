const VAULT_BLOCKER_PREFIX = "MISSING REQUIRED VAULT ASSET: ";

function normalizeAssetName(assetName: string): string {
  return assetName.trim().replace(/\s+/g, " ");
}

export function getCanonicalVaultBlocker(blocker: string): string | null {
  const trimmed = blocker.trim();
  if (!trimmed) {
    return null;
  }

  const canonicalMatch = trimmed.match(/^missing required vault asset:\s*(.+)$/i);
  if (canonicalMatch) {
    const assetName = normalizeAssetName(canonicalMatch[1]);
    return assetName ? `${VAULT_BLOCKER_PREFIX}${assetName}` : null;
  }

  const shorthandMatch = trimmed.match(/^missing\s+([^:]+)$/i);
  if (shorthandMatch) {
    const assetName = normalizeAssetName(shorthandMatch[1]);
    return assetName ? `${VAULT_BLOCKER_PREFIX}${assetName}` : null;
  }

  return null;
}

export function normalizeBlocker(blocker: string): string {
  return getCanonicalVaultBlocker(blocker) ?? blocker.trim();
}

export function dedupeNormalizedBlockers(blockers: string[]): string[] {
  const seen = new Set<string>();
  const deduped: string[] = [];

  for (const blocker of blockers) {
    const normalized = normalizeBlocker(blocker);
    if (!normalized || seen.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    deduped.push(normalized);
  }

  return deduped;
}