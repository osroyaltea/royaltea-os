/**
 * DOSSIER OS — Utility Functions
 * Extracted from DossierPage.tsx
 * 
 * Pure utility functions used across all engines and components.
 */

import type { RecordFormData } from "./types";

// ── Value Helpers ─────────────────────────────────────────────────

export function hasValue(value?: string | null) {
  if (!value) {
    return false;
  }

  const normalized = value.trim().toLowerCase();
  return normalized !== "" && normalized !== "n/a" && normalized !== "na";
}

export function hasAllValues(values: string[]) {
  return values.every((value) => hasValue(value));
}

export function hasAnyValues(values: string[]) {
  return values.some((value) => hasValue(value));
}

export function displayValue(value: string) {
  return value || "N/A";
}

export function displayOptionalValue(value: string) {
  return value || "PENDING";
}

export function splitStructuredValues(value: string) {
  return value
    .split(/[,;\n]+/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

// ── ID Generation ─────────────────────────────────────────────────

export function createId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (value) =>
    (value % 36).toString(36),
  ).join("");
}

export function formatDisplayId(id: string) {
  const normalized = id.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const padded = `${normalized}XXXXXXX`.slice(0, 8);
  return `DX-${padded.slice(0, 4)}-${padded.slice(4, 8)} :: OK`;
}

// ── Description Builder ───────────────────────────────────────────

export function buildDescription(data: RecordFormData) {
  return [
    "SECTION 01 - PROJECT CORE",
    `Track Title: ${data.trackTitle || "N/A"}`,
    `Artist Name: ${data.artistName || "N/A"}`,
    `Release Type: ${data.releaseType || "N/A"}`,
    "",
    "SECTION 02 - OWNERSHIP",
    `Songwriters: ${data.songwriters || "N/A"}`,
    `Producers: ${data.producers || "N/A"}`,
    `Ownership Split: ${data.ownershipSplit || "N/A"}`,
    "",
    "SECTION 03 - RELEASE DATA",
    `Release Date: ${data.releaseDate || "N/A"}`,
    `Genre: ${data.genre || "N/A"}`,
    `Explicit: ${data.explicit ? "Yes" : "No"}`,
    "",
    "SECTION 04 - IDENTIFIERS",
    `ISRC: ${data.isrc || "N/A"}`,
    `UPC: ${data.upc || "N/A"}`,
    "",
    "SECTION 05 - DISTRIBUTION",
    `Platforms: ${data.platforms || "N/A"}`,
    `Notes: ${data.notes || "N/A"}`,
  ].join("\n");
}

export function readDescriptionValue(description: string, prefix: string) {
  return (
    description
      .split("\n")
      .find((line) => line.startsWith(prefix))
      ?.slice(prefix.length)
      .trim() || ""
  );
}

export function readDocumentValue(document: string | null, prefix: string) {
  if (!document) {
    return null;
  }

  const line = document
    .split("\n")
    .find((entry) => entry.trimStart().startsWith(prefix));

  return line ? line.slice(line.indexOf(prefix) + prefix.length).trim() : null;
}

// ── Ownership Validation ──────────────────────────────────────────

export function parseOwnershipTotal(ownershipSplit: string) {
  const numericParts = ownershipSplit.match(/\d+(?:\.\d+)?/g) ?? [];
  return numericParts.reduce((total, entry) => total + Number(entry), 0);
}

// ── Date Helpers ──────────────────────────────────────────────────

export function startOfToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

export function getDaysUntil(dueDate: string) {
  const target = new Date(`${dueDate}T00:00:00`);
  const today = startOfToday();
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export function getDueLabel(dueDate: string) {
  const daysRemaining = getDaysUntil(dueDate);

  if (daysRemaining < 0) {
    return `OVERDUE BY ${Math.abs(daysRemaining)} DAY${Math.abs(daysRemaining) === 1 ? "" : "S"}`;
  }

  if (daysRemaining === 0) {
    return "DUE TODAY";
  }

  return `DUE IN ${daysRemaining} DAY${daysRemaining === 1 ? "" : "S"}`;
}

// ── Blob Download ─────────────────────────────────────────────────

export function downloadBlob(
  filename: string,
  content: BlobPart,
  mimeType: string,
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

// ── Storage Helpers ───────────────────────────────────────────────

export function readStoredJson<T>(key: string, fallback: T) {
  if (typeof window === "undefined") {
    return fallback;
  }

  const storedValue = localStorage.getItem(key);
  if (!storedValue) {
    return fallback;
  }

  try {
    return JSON.parse(storedValue) as T;
  } catch {
    return fallback;
  }
}

export function readStoredString<T extends string>(
  key: string,
  allowedValues: readonly T[],
  fallback: T,
) {
  if (typeof window === "undefined") {
    return fallback;
  }

  const storedValue = localStorage.getItem(key);
  if (!storedValue) {
    return fallback;
  }

  return allowedValues.includes(storedValue as T)
    ? (storedValue as T)
    : fallback;
}

// ── Async Helpers ─────────────────────────────────────────────────

export function wait(duration: number) {
  return new Promise((resolve) => window.setTimeout(resolve, duration));
}
