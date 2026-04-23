import { generatePDF, type DossierData } from "../pdf";
import type { Project } from "../types/project";
import type { ArtifactTarget } from "./commandTypes";

export type ArtifactRecord = {
  trackTitle: string;
  artistName: string;
  songwriters: string[];
  producers: string[];
  ownershipSplit: string;
  releaseDate: string;
  genre: string;
  explicit: boolean;
  isrc: string;
  upc: string;
  platforms: string[];
  notes: string;
};

export type ArtifactCacheEntry = {
  splitSheet?: string;
  distributionRecord?: string;
  registrationFile?: string;
};

const ARTIFACT_SUFFIX_BY_TARGET: Record<ArtifactTarget, string> = {
  "split-sheet": "split-sheet",
  "distribution-record": "distribution-record",
  "registration-file": "registration-file",
  bundle: "bundle",
};

const ARTIFACT_EXT_BY_TARGET: Record<ArtifactTarget, string> = {
  "split-sheet": "txt",
  "distribution-record": "json",
  "registration-file": "json",
  bundle: "pdf",
};

function normalizeToString(value: unknown): string {
  if (typeof value === "string") {
    return value.trim();
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return "";
}

function normalizeToStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => normalizeToString(item))
      .filter(Boolean);
  }

  const text = normalizeToString(value);
  if (!text) {
    return [];
  }

  return text
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

function parseOwnershipTotal(raw: string): number {
  const matches = raw.match(/\d+(?:\.\d+)?/g);
  if (!matches) return 0;
  return matches.reduce((sum, value) => sum + Number(value), 0);
}

function displayValue(value: string): string {
  return value || "N/A";
}

function createDescription(record: ArtifactRecord): string {
  return [
    `Release Type: single`,
    `Songwriters: ${record.songwriters.join(", ")}`,
    `Producers: ${record.producers.join(", ")}`,
    `Ownership Split: ${record.ownershipSplit}`,
    `Release Date: ${record.releaseDate}`,
    `Genre: ${record.genre}`,
    `Explicit: ${record.explicit ? "Yes" : "No"}`,
    `ISRC: ${record.isrc}`,
    `UPC: ${record.upc}`,
    `Platforms: ${record.platforms.join(", ")}`,
    `Notes: ${record.notes}`,
  ].join("\n");
}

function downloadBlob(filename: string, content: string | Uint8Array, mimeType: string): void {
  const blob = (() => {
    if (typeof content === "string") {
      return new Blob([content], { type: mimeType });
    }

    const bytes = content;
    const buffer = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(buffer).set(bytes);
    return new Blob([buffer], { type: mimeType });
  })();

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function sanitizeFilenamePart(value: string): string {
  const normalized = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");

  return normalized || "untitled";
}

function shortProjectId(projectId: string): string {
  const compact = projectId.replace(/[^a-zA-Z0-9]/g, "");
  return compact.slice(0, 8).toLowerCase() || "project";
}

export function buildArtifactFilename(project: Project, target: ArtifactTarget): string {
  const titleSlug = sanitizeFilenamePart(project.title || "untitled");
  const projectToken = shortProjectId(project.id);
  const suffix = ARTIFACT_SUFFIX_BY_TARGET[target];
  const ext = ARTIFACT_EXT_BY_TARGET[target];

  return `dossier-${projectToken}-${titleSlug}-${suffix}.${ext}`;
}

export function getArtifactRecordFromProject(project: Project): ArtifactRecord {
  const metadata = project.metadata || {};

  return {
    trackTitle: project.title,
    artistName: normalizeToString((metadata as any).artistName || (metadata as any).creator) || "Unknown Artist",
    songwriters: normalizeToStringArray((metadata as any).songwriters),
    producers: normalizeToStringArray((metadata as any).producers),
    ownershipSplit: normalizeToString((metadata as any).ownershipSplit),
    releaseDate: normalizeToString((metadata as any).releaseDate),
    genre: normalizeToString((metadata as any).genre) || project.template,
    explicit: Boolean((metadata as any).explicit),
    isrc: normalizeToString((metadata as any).isrc),
    upc: normalizeToString((metadata as any).upc),
    platforms: normalizeToStringArray((metadata as any).platforms),
    notes: normalizeToString((metadata as any).notes || project.description || ""),
  };
}

export function generateSplitSheetText(record: ArtifactRecord, projectId: string): string {
  const ownershipTotal = parseOwnershipTotal(record.ownershipSplit);
  const timestamp = new Date().toISOString();
  const parties = [...new Set([...record.songwriters, ...record.producers])].filter(Boolean);
  const signatureLines = parties.length
    ? parties.map((name) => `${name}: _________________________________________________ Date: ___________`)
    : ["[Party Name]: _________________________________________________ Date: ___________"];

  return [
    "SPLIT SHEET // OWNERSHIP STRUCTURE",
    "================================================================",
    `PROJECT ID: ${projectId}`,
    `GENERATED:  ${timestamp}`,
    "================================================================",
    "",
    `TRACK TITLE: ${displayValue(record.trackTitle)}`,
    `ARTIST:      ${displayValue(record.artistName)}`,
    "",
    "COLLABORATORS",
    "----------------------------------------------------------------",
    `SONGWRITERS: ${record.songwriters.length > 0 ? record.songwriters.join("; ") : "N/A"}`,
    `PRODUCERS:   ${record.producers.length > 0 ? record.producers.join("; ") : "N/A"}`,
    "",
    "OWNERSHIP SPLIT",
    "----------------------------------------------------------------",
    `PERCENTAGES:      ${displayValue(record.ownershipSplit)}`,
    `TOTAL VALIDATION: ${ownershipTotal}% ${ownershipTotal === 100 ? "// VERIFIED" : "// INVALID — MUST EQUAL 100%"}`,
    "",
    "SIGNATURES",
    "----------------------------------------------------------------",
    "By signing below, all parties confirm the ownership split above",
    "is accurate. This document is for internal record-keeping only.",
    "",
    ...signatureLines,
  ].join("\n");
}

export function generateDistributionRecordJson(record: ArtifactRecord): string {
  return JSON.stringify(
    {
      title: record.trackTitle,
      artist: record.artistName,
      releaseDate: record.releaseDate,
      genre: record.genre,
      explicit: record.explicit,
      ISRC: record.isrc,
      UPC: record.upc,
      platforms: record.platforms,
      notes: record.notes,
    },
    null,
    2
  );
}

export function generateRegistrationFileJson(record: ArtifactRecord): string {
  return JSON.stringify(
    {
      proRegistration: {
        title: record.trackTitle,
        artist: record.artistName,
        songwriters: record.songwriters,
        producers: record.producers,
        ownershipSplit: record.ownershipSplit,
      },
      rightsTracking: {
        releaseDate: record.releaseDate,
        isrc: record.isrc,
        upc: record.upc,
        genre: record.genre,
        explicit: record.explicit,
        notes: record.notes,
      },
    },
    null,
    2
  );
}

export function prepareArtifact(target: ArtifactTarget, project: Project, cache: ArtifactCacheEntry): ArtifactCacheEntry {
  const record = getArtifactRecordFromProject(project);
  const nextCache: ArtifactCacheEntry = { ...cache };

  if (target === "split-sheet") {
    nextCache.splitSheet = generateSplitSheetText(record, project.id);
    return nextCache;
  }

  if (target === "distribution-record") {
    nextCache.distributionRecord = generateDistributionRecordJson(record);
    return nextCache;
  }

  if (target === "registration-file") {
    nextCache.registrationFile = generateRegistrationFileJson(record);
    return nextCache;
  }

  return nextCache;
}

export async function exportArtifact(
  target: ArtifactTarget,
  project: Project,
  cache: ArtifactCacheEntry
): Promise<{ message: string; filename: string; cache: ArtifactCacheEntry }> {
  let nextCache = { ...cache };
  const record = getArtifactRecordFromProject(project);
  const filename = buildArtifactFilename(project, target);

  if (target === "split-sheet") {
    if (!nextCache.splitSheet) {
      nextCache = prepareArtifact("split-sheet", project, nextCache);
    }
    downloadBlob(filename, nextCache.splitSheet || "", "text/plain;charset=utf-8");
    return { message: "Split sheet export ready.", filename, cache: nextCache };
  }

  if (target === "distribution-record") {
    if (!nextCache.distributionRecord) {
      nextCache = prepareArtifact("distribution-record", project, nextCache);
    }
    downloadBlob(filename, nextCache.distributionRecord || "{}", "application/json");
    return { message: "Distribution record export ready.", filename, cache: nextCache };
  }

  if (target === "registration-file") {
    if (!nextCache.registrationFile) {
      nextCache = prepareArtifact("registration-file", project, nextCache);
    }
    downloadBlob(filename, nextCache.registrationFile || "{}", "application/json");
    return { message: "Registration file export ready.", filename, cache: nextCache };
  }

  if (target === "bundle") {
    const data: DossierData = {
      id: project.id,
      title: record.trackTitle,
      creator: record.artistName,
      createdAt: project.createdAt,
      description: createDescription(record),
    };
    const bytes = await generatePDF(data);
    downloadBlob(filename, bytes, "application/pdf");
    return { message: "Bundle export ready.", filename, cache: nextCache };
  }

  return { message: "Artifact target unavailable.", filename, cache: nextCache };
}
