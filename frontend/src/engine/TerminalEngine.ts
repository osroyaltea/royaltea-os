/**
 * DOSSIER OS — Terminal Engine
 * Extracted from DossierPage.tsx
 * 
 * Pure logic module — no React, no UI.
 * Contains the command catalog, command parser, autocomplete logic.
 * All 40+ commands preserved.
 */

import type {
  TerminalCommandCatalogEntry,
  SystemDirective,
} from "./types";

// ── Command Catalog ───────────────────────────────────────────────

export const terminalCommandCatalog: TerminalCommandCatalogEntry[] = [
  {
    command: "help",
    description: "show command catalog",
    usage: "help",
    handlerRef: "executeCommand.help",
  },
  {
    command: "clear",
    description: "clear terminal history",
    usage: "clear",
    handlerRef: "executeCommand.clear",
  },
  {
    command: "status",
    description: "show system status",
    usage: "status",
    handlerRef: "executeCommand.status",
  },
  {
    command: "next",
    description: "run primary directive",
    usage: "next",
    handlerRef: "executeCommand.next",
  },
  {
    command: "what's missing",
    description: "show missing requirements",
    usage: "what's missing",
    handlerRef: "executeCommand.missing",
  },
  {
    command: "why blocked",
    description: "show canonical block reason",
    usage: "why blocked",
    handlerRef: "executeCommand.blocked",
  },
  {
    command: "what can i export",
    description: "show export readiness",
    usage: "what can i export",
    handlerRef: "executeCommand.exportability",
  },
  {
    command: "what's due",
    description: "show due task summary",
    usage: "what's due",
    handlerRef: "executeCommand.due",
  },
  {
    command: "tasks",
    description: "show task queue",
    usage: "tasks",
    handlerRef: "executeCommand.tasks",
  },
  {
    command: "open ownership",
    description: "open ownership",
    usage: "open ownership",
    handlerRef: "executeOpenView.ownership",
  },
  {
    command: "open release data",
    description: "open release data",
    usage: "open release data",
    handlerRef: "executeOpenView.release",
  },
  {
    command: "open identifiers",
    description: "open identifiers",
    usage: "open identifiers",
    handlerRef: "executeOpenView.identifiers",
  },
  {
    command: "open distribution",
    description: "open distribution",
    usage: "open distribution",
    handlerRef: "executeOpenView.distribution",
  },
  {
    command: "open split sheet",
    description: "open split sheet",
    usage: "open split sheet",
    handlerRef: "executeOpenView.split-sheet",
  },
  {
    command: "open tasks",
    description: "open tasks",
    usage: "open tasks",
    handlerRef: "executeOpenView.tasks",
  },
  {
    command: "open archive",
    description: "open archive",
    usage: "open archive",
    handlerRef: "executeOpenView.vault",
  },
  {
    command: "open distribution record",
    description: "open distribution record",
    usage: "open distribution record",
    handlerRef: "executeOpenView.distribution-record",
  },
  {
    command: "open registration file",
    description: "open registration file",
    usage: "open registration file",
    handlerRef: "executeOpenView.registration-file",
  },
  {
    command: "export split sheet",
    description: "export split sheet",
    usage: "export split sheet",
    handlerRef: "handleTerminalArtifactExport.split-sheet",
  },
  {
    command: "export distribution record",
    description: "export distribution record",
    usage: "export distribution record",
    handlerRef: "handleTerminalArtifactExport.distribution-record",
  },
  {
    command: "export registration file",
    description: "export registration file",
    usage: "export registration file",
    handlerRef: "handleTerminalArtifactExport.registration-file",
  },
  {
    command: "create split sheet",
    description: "prepare split sheet",
    usage: "create split sheet",
    handlerRef: "handlePrepareSplitSheet",
  },
  {
    command: "export release",
    description: "export release set",
    usage: "export release",
    handlerRef: "handleExportReleaseArtifacts",
  },
  {
    command: "-o own",
    description: "open ownership",
    usage: "-o own",
    handlerRef: "executeDirectiveAction.open-window",
  },
  {
    command: "-o rel",
    description: "open release data",
    usage: "-o rel",
    handlerRef: "executeDirectiveAction.open-window",
  },
  {
    command: "-o id",
    description: "open identifiers",
    usage: "-o id",
    handlerRef: "executeDirectiveAction.open-window",
  },
  {
    command: "-o dis",
    description: "open distribution",
    usage: "-o dis",
    handlerRef: "executeDirectiveAction.open-window",
  },
  {
    command: "-o spl",
    description: "open split sheet",
    usage: "-o spl",
    handlerRef: "executeDirectiveAction.open-window",
  },
  {
    command: "-o t",
    description: "open tasks",
    usage: "-o t",
    handlerRef: "executeDirectiveAction.open-utility",
  },
  {
    command: "-o arc",
    description: "open archive",
    usage: "-o arc",
    handlerRef: "executeDirectiveAction.open-window",
  },
  {
    command: "-e spl",
    description: "export split sheet",
    usage: "-e spl",
    handlerRef: "executeDirectiveAction.export-artifact",
  },
  {
    command: "-e dis",
    description: "export distribution record",
    usage: "-e dis",
    handlerRef: "executeDirectiveAction.export-artifact",
  },
  {
    command: "-e reg",
    description: "export registration file",
    usage: "-e reg",
    handlerRef: "executeDirectiveAction.export-artifact",
  },
  {
    command: "-c spl",
    description: "prepare split sheet",
    usage: "-c spl",
    handlerRef: "handlePrepareSplitSheet",
  },
  {
    command: "-c dis",
    description: "prepare distribution record",
    usage: "-c dis",
    handlerRef: "handlePrepareDistributionRecord",
  },
  {
    command: '-a t "Task text"',
    description: "add task",
    usage: '-a t "Task text"',
    handlerRef: "createTask",
    executeValue: '-a t "Task text"',
  },
  {
    command: '-a tas "Task text"',
    description: "add task",
    usage: '-a tas "Task text"',
    handlerRef: "createTask",
    executeValue: '-a tas "Task text"',
  },
  {
    command: '-a rem "Reminder text" MMDDYYYY',
    description: "schedule reminder",
    usage: '-a rem "Reminder text" MMDDYYYY',
    handlerRef: "createTask",
    executeValue: '-a rem "Reminder text" 01012026',
  },
  {
    command: "-t",
    description: "show tasks",
    usage: "-t",
    handlerRef: "buildTasksText",
  },
];

// ── Command Matching / Autocomplete ───────────────────────────────

export function getMatchingTerminalCommandSuggestions(
  input: string,
  commandCatalog: TerminalCommandCatalogEntry[] = terminalCommandCatalog,
) {
  const normalizedInput = input.trim().toLowerCase();
  if (!normalizedInput) {
    return [] as TerminalCommandCatalogEntry[];
  }

  const seen = new Set<string>();
  const ranked = commandCatalog
    .filter((entry) => {
      const normalizedCommand = entry.command.toLowerCase();
      return normalizedCommand.startsWith(normalizedInput);
    })
    .sort((left, right) => {
      return left.command.localeCompare(right.command);
    })
    .filter((entry) => {
      const key = entry.command.toLowerCase();
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });

  return ranked.slice(0, 8);
}

// ── Terminal Directive Hint ───────────────────────────────────────

export function getTerminalDirectiveHint(systemDirective: SystemDirective) {
  const action = systemDirective.primaryAction;

  if (action.actionType === "open-window") {
    const commandMap: Partial<Record<string, string>> = {
      ownership: "-o own",
      release: "-o rel",
      identifiers: "-o id",
      distribution: "-o dis",
      "split-sheet": "-o spl",
      "registration-file": "-o reg",
      tasks: "-o t",
      vault: "-o arc",
    };

    const suggestedCommand = commandMap[action.target];
    return suggestedCommand ? `SYSTEM HINT: TRY "${suggestedCommand}"` : null;
  }

  if (action.actionType === "open-utility") {
    if (action.target === "tasks") {
      return 'SYSTEM HINT: TRY "-o t"';
    }

    return null;
  }

  if (action.actionType === "export-artifact") {
    const commandMap: Partial<Record<string, string>> = {
      "split-sheet": "-e spl",
      "distribution-record": "-e dis",
      "registration-file": "-e reg",
    };

    const suggestedCommand = commandMap[action.target];
    return suggestedCommand ? `SYSTEM HINT: TRY "${suggestedCommand}"` : null;
  }

  return null;
}

// ── Shortcut-to-View Resolution ───────────────────────────────────

const shortcutViewMap: Record<string, string> = {
  own: "ownership",
  rel: "release",
  id: "identifiers",
  dis: "distribution",
  spl: "split-sheet",
  t: "tasks",
  arc: "vault",
  reg: "registration-file",
};

const shortcutArtifactMap: Record<string, string> = {
  spl: "split-sheet",
  dis: "distribution-record",
  reg: "registration-file",
};

export function resolveShortcutView(shortcut: string): string | null {
  return shortcutViewMap[shortcut] ?? null;
}

export function resolveShortcutArtifact(shortcut: string): string | null {
  return shortcutArtifactMap[shortcut] ?? null;
}

// ── Command Parsing ───────────────────────────────────────────────

export type ParsedCommand =
  | { type: "builtin"; command: string }
  | { type: "open"; target: string }
  | { type: "export"; target: string }
  | { type: "create"; target: string }
  | { type: "add-task"; text: string; dueDate: string | null }
  | { type: "show-tasks" }
  | { type: "unknown"; raw: string };

export function parseTerminalCommand(input: string): ParsedCommand {
  const trimmed = input.trim().toLowerCase();

  // Built-in commands
  const builtins = [
    "help",
    "clear",
    "status",
    "next",
    "what's missing",
    "why blocked",
    "what can i export",
    "what's due",
    "tasks",
  ];
  if (builtins.includes(trimmed)) {
    return { type: "builtin", command: trimmed };
  }

  // "open X" commands
  if (trimmed.startsWith("open ")) {
    return { type: "open", target: trimmed.slice(5).trim() };
  }

  // "-o" shortcut
  if (trimmed.startsWith("-o ")) {
    const shortcut = trimmed.slice(3).trim();
    const view = resolveShortcutView(shortcut);
    return view
      ? { type: "open", target: view }
      : { type: "unknown", raw: input };
  }

  // "export X" commands
  if (trimmed.startsWith("export ")) {
    return { type: "export", target: trimmed.slice(7).trim() };
  }

  // "-e" shortcut
  if (trimmed.startsWith("-e ")) {
    const shortcut = trimmed.slice(3).trim();
    const artifact = resolveShortcutArtifact(shortcut);
    return artifact
      ? { type: "export", target: artifact }
      : { type: "unknown", raw: input };
  }

  // "create X" commands
  if (trimmed.startsWith("create ")) {
    return { type: "create", target: trimmed.slice(7).trim() };
  }

  // "-c" shortcut
  if (trimmed.startsWith("-c ")) {
    const shortcut = trimmed.slice(3).trim();
    const artifact = resolveShortcutArtifact(shortcut);
    return artifact
      ? { type: "create", target: artifact }
      : { type: "unknown", raw: input };
  }

  // "-a t" / "-a tas" add task
  if (trimmed.startsWith("-a t ") || trimmed.startsWith("-a tas ")) {
    const quoteMatch = input.match(/"([^"]+)"/);
    const taskText = quoteMatch ? quoteMatch[1] : "";
    const dateMatch = input.match(/\b(\d{8})\b/);
    return {
      type: "add-task",
      text: taskText,
      dueDate: dateMatch ? dateMatch[1] : null,
    };
  }

  // "-a rem" add reminder with date
  if (trimmed.startsWith("-a rem ")) {
    const quoteMatch = input.match(/"([^"]+)"/);
    const taskText = quoteMatch ? quoteMatch[1] : "";
    const dateMatch = input.match(/\b(\d{8})\b/);
    return {
      type: "add-task",
      text: taskText,
      dueDate: dateMatch ? dateMatch[1] : null,
    };
  }

  // "-t" show tasks
  if (trimmed === "-t") {
    return { type: "show-tasks" };
  }

  return { type: "unknown", raw: input };
}
