import { ObjectiveEngine } from "./ObjectiveEngine";
import { resolveIntents, resolveProducerActionTarget, resolveProjectPriority } from "./intentResolver";
import type {
  ArtifactTarget,
  CommandGroup,
  CommandFocusTarget,
  CommandDefinition,
  CommandRegistry,
  CommandResult,
} from "./commandTypes";

function asSystemBlock(title: string, body: string): string {
  return [`SYSTEM: ${title}`, "", body].join("\n");
}

function asSystemLines(title: string, lines: string[]): string {
  return [`SYSTEM: ${title}`, "", ...lines].join("\n");
}

function asSystemError(code: string, lines: string[]): string {
  return [`SYSTEM ERROR: ${code}`, "", ...lines].join("\n");
}

function formatCatalogRow(command: string, description: string): string {
  return `${command.padEnd(18)} - ${description}`;
}

const commandGroupOrder: CommandGroup[] = [
  "Objective",
  "Open / Navigation",
  "Tasks",
  "Projects",
  "Artifacts",
  "Query / Suggestions",
  "System",
];

function getPrimaryAlias(definition: CommandDefinition): string {
  return definition.aliases[0] || definition.id;
}

function getCatalogGroups(definitions: CommandDefinition[]) {
  return commandGroupOrder
    .map((group) => ({
      group,
      definitions: definitions.filter((definition) => definition.group === group),
    }))
    .filter((entry) => entry.definitions.length > 0);
}

function renderGroupedHelp(definitions: CommandDefinition[]): string[] {
  const lines: string[] = [];

  for (const entry of getCatalogGroups(definitions)) {
    if (lines.length > 0) {
      lines.push("");
    }

    lines.push(`${entry.group.toUpperCase()}`);
    lines.push("-".repeat(entry.group.length));

    for (const definition of entry.definitions) {
      lines.push(formatCatalogRow(getPrimaryAlias(definition), definition.description));
      lines.push(`Usage: ${definition.usage}`);
      if (definition.aliases.length > 1) {
        lines.push(`Aliases: ${definition.aliases.join(", ")}`);
      }
      lines.push(`Examples: ${definition.examples.join(" | ")}`);
      lines.push("");
    }

    if (lines[lines.length - 1] === "") {
      lines.pop();
    }
  }

  return lines;
}

function renderCompactCatalog(definitions: CommandDefinition[]): string[] {
  const lines: string[] = [];

  for (const entry of getCatalogGroups(definitions)) {
    if (lines.length > 0) {
      lines.push("");
    }
    lines.push(`${entry.group.toUpperCase()}`);
    lines.push(...entry.definitions.map((definition) =>
      formatCatalogRow(getPrimaryAlias(definition), definition.description)
    ));
  }

  return lines;
}

const artifactLabelMap: Record<ArtifactTarget, string> = {
  "split-sheet": "SPLIT SHEET",
  "distribution-record": "DISTRIBUTION RECORD",
  "registration-file": "REGISTRATION FILE",
  bundle: "BUNDLE",
};

function parseArtifactBlockerReason(blockers: string[]): string {
  if (blockers.length === 0) {
    return "Project is blocked by unresolved requirements.";
  }
  return blockers[0];
}

function formatResolvedIntent(intent: ReturnType<typeof resolveIntents>["primary"]): string[] {
  return [
    `Intent: ${intent.title}`,
    `Detail: ${intent.detail}`,
    `Command: ${intent.command}`,
    `Mode: ${intent.executable ? "EXECUTABLE" : "INFO"}`,
  ];
}

function resolveCurrentIntent(context: Parameters<CommandDefinition["execute"]>[0]) {
  const objectiveState = getCurrentObjectiveState(context);
  const producerSummary = getCurrentProducerSummary(context);
  return resolveIntents(objectiveState, producerSummary);
}

async function executeArtifactAction(
  context: Parameters<CommandDefinition["execute"]>[0],
  mode: "create" | "export",
  target: ArtifactTarget
): Promise<CommandResult> {
  await context.actions.refreshObjectiveState?.();
  await context.actions.refreshProducerSummary?.();

  const objectiveState = getCurrentObjectiveState(context);
  const blockers = getMergedBlockers(context);
  const label = artifactLabelMap[target];

  if (mode === "export" && blockers.length > 0) {
    return {
      ok: false,
      output: asSystemError("EXPORT BLOCKED", [
        `Action: EXPORT`,
        `Artifact: ${label}`,
        `Reason: ${parseArtifactBlockerReason(blockers)}`,
        `Blockers: ${blockers.length}`,
      ]),
      effect: "none",
    };
  }

  const executor = mode === "create" ? context.actions.createArtifact : context.actions.exportArtifact;
  if (!executor) {
    return {
      ok: false,
      output: asSystemError("SYSTEM UNAVAILABLE", [
        `Action: ${mode.toUpperCase()}`,
        `Artifact: ${label}`,
        `Reason: ${mode === "create" ? "Create" : "Export"} path is not wired in the current DOSSIER flow.`,
      ]),
      effect: "none",
    };
  }

  let result: { message?: string; filename?: string } | void;
  try {
    result = await executor(target);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Artifact action failed.";
    const normalizedDetail = detail.toLowerCase().includes("no active project")
      ? "No active project context is available."
      : detail;

    return {
      ok: false,
      output: asSystemError("ARTIFACT CONTEXT UNAVAILABLE", [
        `Action: ${mode.toUpperCase()}`,
        `Artifact: ${label}`,
        `Reason: ${normalizedDetail}`,
      ]),
      effect: "none",
    };
  }

  await context.actions.refreshObjectiveState?.();
  await context.actions.refreshProducerSummary?.();

  const refreshedState = getCurrentObjectiveState(context);
  const resolvedResult = (result ?? {}) as { message?: string; filename?: string };
  const message = resolvedResult.message || `${mode === "create" ? "Create" : "Export"} ${label} completed.`;
  const filename = resolvedResult.filename;

  return {
    ok: true,
    output: asSystemLines("ARTIFACT ACTION", [
      `Action: ${mode.toUpperCase()}`,
      `Artifact: ${label}`,
      `Status: ${message}`,
      ...(filename ? [`File: ${filename}`] : []),
      `Objective: ${refreshedState.objective || objectiveState.objective || "N/A"}`,
    ]),
    effect: "none",
  };
}

function executeOpenNavigation(
  target: CommandFocusTarget,
  label: string,
  context: Parameters<CommandDefinition["execute"]>[0]
): CommandResult {
  context.actions.focusView?.(target);
  return {
    ok: true,
    output: asSystemLines("NAVIGATION", [
      `Opened: ${label}`,
      `Active view: ${target}`,
    ]),
    effect: "none",
  };
}

type ObjectiveTaskRef = {
  id: string;
  label: string;
  completed: boolean;
};

function resolveTaskByReference(
  reference: string,
  tasks: ObjectiveTaskRef[]
): { task: ObjectiveTaskRef | null; reason: string | null } {
  if (!reference) {
    return { task: null, reason: "Task reference required. Use: -c tas [task-id]" };
  }

  const direct = tasks.find((task) => task.id === reference);
  if (direct) {
    return { task: direct, reason: null };
  }

  const numericIndex = Number(reference);
  if (Number.isInteger(numericIndex) && numericIndex >= 1 && numericIndex <= tasks.length) {
    return { task: tasks[numericIndex - 1], reason: null };
  }

  const labelMatch = tasks.find((task) => task.label.toLowerCase() === reference.toLowerCase());
  if (labelMatch) {
    return { task: labelMatch, reason: null };
  }

  return {
    task: null,
    reason: `Task not found: ${reference}`,
  };
}

function getCurrentObjectiveState(
  context: Parameters<CommandDefinition["execute"]>[0]
) {
  return context.actions.getObjectiveState?.() ?? context.objectiveState;
}

function getCurrentProducerSummary(
  context: Parameters<CommandDefinition["execute"]>[0]
) {
  return context.actions.getProducerSummary?.() ?? context.producerSummary;
}

function getMergedBlockers(
  context: Parameters<CommandDefinition["execute"]>[0]
) {
  return resolveCurrentIntent(context).mergedBlockers;
}

function getActiveWorkspace(
  context: Parameters<CommandDefinition["execute"]>[0]
) {
  return (
    context.actions.getActiveWorkspace?.() ??
    context.activeWorkspace ?? {
      id: "self",
      type: "self" as const,
      name: "Personal",
    }
  );
}

function getClients(
  context: Parameters<CommandDefinition["execute"]>[0]
) {
  return context.actions.getClients?.() ?? context.clients ?? [];
}

function getWorkspaceProjects(
  context: Parameters<CommandDefinition["execute"]>[0],
  projects: ReturnType<NonNullable<NonNullable<typeof context.actions.getProjects>>>
) {
  const activeWorkspace = getActiveWorkspace(context);
  return projects.filter((project) => (project.ownerId ?? "self") === activeWorkspace.id);
}

function getPrimaryActionForProject(
  context: Parameters<CommandDefinition["execute"]>[0],
  projectId: string
): { command: string | null; title: string } {
  const objectiveState = getCurrentObjectiveState(context);
  const producerSummary = getCurrentProducerSummary(context);

  if (projectId === objectiveState.projectId) {
    const target = resolveProducerActionTarget(objectiveState, producerSummary);
    return {
      command: target.command,
      title: target.label,
    };
  }

  const producerItem =
    producerSummary?.active.find((item) => item.projectId === projectId) ||
    producerSummary?.blocked.find((item) => item.projectId === projectId) ||
    producerSummary?.next.find((item) => item.projectId === projectId) ||
    null;

  if (!producerItem) {
    return {
      command: null,
      title: "Project not found in Producer summary",
    };
  }

  if (producerItem.workflowStatus === "blocked" || producerItem.blockers.length > 0) {
    return {
      command: "-o arc",
      title: "Add required Vault item",
    };
  }

  if (producerItem.workflowStatus !== "complete") {
    const projects = context.actions.getProjects?.() ?? [];
    const project = projects.find((candidate) => candidate.id === projectId);
    const phaseTasks = project?.phases.find((phase) => phase.phaseNumber === producerItem.currentPhase)?.tasks ?? [];
    const nextTask = phaseTasks.find((task) => !task.completed);

    if (nextTask) {
      return {
        command: `-c tas ${nextTask.id}`,
        title: `Complete task: ${nextTask.label}`,
      };
    }

    return {
      command: "do it",
      title: "Advance phase",
    };
  }

  return {
    command: "status",
    title: "Review completion status",
  };
}

function withProjectSwitch(command: string | null, focusProjectId: string | null, activeProjectId: string | null): string {
  if (!command) {
    return "N/A";
  }

  if (!focusProjectId || focusProjectId === activeProjectId) {
    return command;
  }

  return `-s proj ${focusProjectId} -> ${command}`;
}

export const commandDefinitions: CommandDefinition[] = [
  {
    id: "help",
    group: "System",
    aliases: ["help", "-h", "?"],
    description: "show the grouped command help view",
    usage: "help",
    examples: ["help", "-h"],
    execute: async (): Promise<CommandResult> => ({
      ok: true,
      output: asSystemLines("COMMAND HELP", renderGroupedHelp(commandDefinitions)),
      effect: "none",
    }),
  },
  {
    id: "command-catalog",
    group: "System",
    aliases: ["-cmd"],
    description: "show the compact command catalog",
    usage: "-cmd",
    examples: ["-cmd"],
    execute: async (): Promise<CommandResult> => ({
      ok: true,
      output: asSystemLines("COMMAND CATALOG", renderCompactCatalog(commandDefinitions)),
      effect: "none",
    }),
  },
  {
    id: "clear",
    group: "System",
    aliases: ["clear", "cls"],
    description: "clear terminal history",
    usage: "clear",
    examples: ["clear", "cls"],
    execute: async (): Promise<CommandResult> => ({ ok: true, output: "", effect: "clear-history" }),
  },
  {
    id: "auto-on",
    group: "System",
    aliases: ["auto on"],
    description: "enable optional system-driven execution",
    usage: "auto on",
    examples: ["auto on"],
    execute: async (context): Promise<CommandResult> => {
      if (!context.actions.setAutoMode) {
        return {
          ok: false,
          output: asSystemError("AUTO MODE", ["Auto mode controls are unavailable."]),
          effect: "none",
        };
      }

      context.actions.setAutoMode(true);
      return {
        ok: true,
        output: asSystemLines("AUTO MODE", ["Status: ACTIVE", "System-driven execution is enabled."]),
        effect: "none",
      };
    },
  },
  {
    id: "auto-off",
    group: "System",
    aliases: ["auto off"],
    description: "disable optional system-driven execution",
    usage: "auto off",
    examples: ["auto off"],
    execute: async (context): Promise<CommandResult> => {
      if (!context.actions.setAutoMode) {
        return {
          ok: false,
          output: asSystemError("AUTO MODE", ["Auto mode controls are unavailable."]),
          effect: "none",
        };
      }

      context.actions.setAutoMode(false);
      return {
        ok: true,
        output: asSystemLines("AUTO MODE", ["Status: INACTIVE", "System-driven execution is disabled."]),
        effect: "none",
      };
    },
  },
  {
    id: "auto-status",
    group: "System",
    aliases: ["auto status"],
    description: "show current auto mode status",
    usage: "auto status",
    examples: ["auto status"],
    execute: async (context): Promise<CommandResult> => {
      const isActive = context.actions.getAutoMode?.() ?? false;
      const isApprovalMode = context.actions.getApprovalMode?.() ?? false;
      const pendingAction = context.actions.getPendingAutoAction?.() ?? null;
      const stopReason = context.actions.getAutoStopReason?.() ?? null;
      const log = context.actions.getAutoLog?.() ?? [];
      const lastAction = log.length > 0 ? log[0] : null;

      const lines = [
        `Status: ${isActive ? "ACTIVE" : "INACTIVE"}`,
        `Approval Mode: ${isApprovalMode ? "ON" : "OFF"}`,
      ];

      if (pendingAction) {
        lines.push(`Pending Action: ${pendingAction.command} [Project: ${pendingAction.projectId}]`);
      }

      if (stopReason) {
        lines.push(`Stopped Reason: ${stopReason}`);
      }

      if (lastAction) {
        lines.push(`Last Action: ${lastAction.command} [Project: ${lastAction.projectId}] (${lastAction.success ? "SUCCESS" : "FAILED"})`);
      } else {
        lines.push("Last Action: None");
      }

      lines.push(
        isActive
          ? "System will execute safe actions for the current focus project."
          : "Run 'auto on' to enable system-driven execution."
      );

      return {
        ok: true,
        output: asSystemLines("AUTO MODE", lines),
        effect: "none",
      };
    },
  },
  {
    id: "auto-log",
    group: "System",
    aliases: ["auto log"],
    description: "show the last 10 auto execution actions",
    usage: "auto log",
    examples: ["auto log"],
    execute: async (context): Promise<CommandResult> => {
      const log = context.actions.getAutoLog?.() ?? [];
      if (log.length === 0) {
        return {
          ok: true,
          output: asSystemLines("AUTO LOG", ["No automated actions have been recorded yet."]),
          effect: "none",
        };
      }

      const lines = log.map((entry, index) => {
        const time = new Date(entry.timestamp).toLocaleTimeString();
        return `${index + 1}. [${time}] ${entry.command} (Project: ${entry.projectId}) - ${entry.success ? "SUCCESS" : "FAILED"}`;
      });

      return {
        ok: true,
        output: asSystemLines("AUTO LOG", lines),
        effect: "none",
      };
    },
  },
  {
    id: "auto-step",
    group: "System",
    aliases: ["auto step"],
    description: "run one manual auto decision cycle",
    usage: "auto step",
    examples: ["auto step"],
    execute: async (context): Promise<CommandResult> => {
      if (!context.actions.runAutoStep) {
        return {
          ok: false,
          output: asSystemError("AUTO STEP", ["Auto step controls are unavailable."]),
          effect: "none",
        };
      }

      const result = await context.actions.runAutoStep();
      const lines = [
        `Executed: ${result.executed ? "YES" : "NO"}`,
      ];

      if (result.command) {
        lines.push(`Command: ${result.command}`);
        lines.push(`Project: ${result.projectId || "N/A"}`);
        lines.push(`Success: ${result.success ? "YES" : "NO"}`);
      }

      if (result.stopReason) {
        lines.push(`Stop Reason: ${result.stopReason}`);
      }

      lines.push(`Message: ${result.message}`);

      return {
        ok: result.success || !result.executed,
        output: asSystemLines("AUTO STEP", lines),
        effect: "none",
      };
    },
  },
  {
    id: "approval-on",
    group: "System",
    aliases: ["approval on"],
    description: "enable approval mode for autonomy system",
    usage: "approval on",
    examples: ["approval on"],
    execute: async (context): Promise<CommandResult> => {
      if (!context.actions.setApprovalMode) {
        return { ok: false, output: asSystemError("APPROVAL MODE", ["Approval mode controls are unavailable."]), effect: "none" };
      }
      context.actions.setApprovalMode(true);
      return { ok: true, output: asSystemLines("APPROVAL MODE", ["Status: ON", "System-driven execution requires manual approval."]), effect: "none" };
    },
  },
  {
    id: "approval-off",
    group: "System",
    aliases: ["approval off"],
    description: "disable approval mode for autonomy system",
    usage: "approval off",
    examples: ["approval off"],
    execute: async (context): Promise<CommandResult> => {
      if (!context.actions.setApprovalMode) {
        return { ok: false, output: asSystemError("APPROVAL MODE", ["Approval mode controls are unavailable."]), effect: "none" };
      }
      context.actions.setApprovalMode(false);
      return { ok: true, output: asSystemLines("APPROVAL MODE", ["Status: OFF", "System-driven execution happens automatically."]), effect: "none" };
    },
  },
  {
    id: "approval-status",
    group: "System",
    aliases: ["approval status"],
    description: "show current approval mode status and pending actions",
    usage: "approval status",
    examples: ["approval status"],
    execute: async (context): Promise<CommandResult> => {
      const isApprovalMode = context.actions.getApprovalMode?.() ?? false;
      const pendingAction = context.actions.getPendingAutoAction?.() ?? null;

      const lines = [
        `Approval Mode: ${isApprovalMode ? "ON" : "OFF"}`,
      ];

      if (pendingAction) {
        lines.push(`Pending Action: ${pendingAction.command} [Project: ${pendingAction.projectId}]`);
        lines.push(`Reason: ${pendingAction.reason}`);
      } else {
        lines.push("Pending Action: None");
      }

      return { ok: true, output: asSystemLines("APPROVAL MODE", lines), effect: "none" };
    },
  },
  {
    id: "approve",
    group: "System",
    aliases: ["approve"],
    description: "approve and execute the pending auto action",
    usage: "approve",
    examples: ["approve"],
    execute: async (context): Promise<CommandResult> => {
      if (!context.actions.approvePendingAction) {
        return { ok: false, output: asSystemError("APPROVE", ["Approval controls are unavailable."]), effect: "none" };
      }
      
      const pending = context.actions.getPendingAutoAction?.();
      if (!pending) {
        return { ok: false, output: asSystemError("APPROVE", ["No pending action to approve."]), effect: "none" };
      }

      const result = await context.actions.approvePendingAction();
      const lines = [
        `Executed: ${result.executed ? "YES" : "NO"}`,
      ];

      if (result.command) {
        lines.push(`Command: ${result.command}`);
        lines.push(`Project: ${result.projectId || "N/A"}`);
        lines.push(`Success: ${result.success ? "YES" : "NO"}`);
      }

      if (result.stopReason) {
        lines.push(`Stop Reason: ${result.stopReason}`);
      }

      lines.push(`Message: ${result.message}`);

      return {
        ok: result.success || !result.executed,
        output: asSystemLines("APPROVE", lines),
        effect: "none",
      };
    },
  },
  {
    id: "reject",
    group: "System",
    aliases: ["reject"],
    description: "reject and clear the pending auto action",
    usage: "reject",
    examples: ["reject"],
    execute: async (context): Promise<CommandResult> => {
      if (!context.actions.rejectPendingAction) {
        return { ok: false, output: asSystemError("REJECT", ["Approval controls are unavailable."]), effect: "none" };
      }
      
      const pending = context.actions.getPendingAutoAction?.();
      if (!pending) {
        return { ok: false, output: asSystemError("REJECT", ["No pending action to reject."]), effect: "none" };
      }

      return context.actions.rejectPendingAction();
    },
  },
  {
    id: "next",
    group: "Objective",
    aliases: ["next"],
    description: "show the top resolved intent",
    usage: "next",
    examples: ["next"],
    execute: async (context): Promise<CommandResult> => {
      await context.actions.refreshObjectiveState?.();
      await context.actions.refreshProducerSummary?.();
      const resolution = resolveCurrentIntent(context);
      return {
        ok: true,
        output: asSystemLines("NEXT ACTION", formatResolvedIntent(resolution.primary)),
        effect: "none",
      };
    },
    },
  {
    id: "create-client",
    group: "System",
    aliases: ["-a cli"],
    description: "create a client workspace",
    usage: '-a cli "client name"',
    examples: ['-a cli "Warner Bros"', '-a cli "Universal"'],
    execute: async (context, parsed): Promise<CommandResult> => {
      if (!context.actions.createClient) {
        return {
          ok: false,
          output: asSystemError("CLIENT CREATE", ["Client create action is unavailable."]),
          effect: "none",
        };
      }

      const name = (parsed.args[0] || "").trim();
      if (!name) {
        return {
          ok: false,
          output: asSystemError("CLIENT CREATE", ['Usage: -a cli "client name"']),
          effect: "none",
        };
      }

      try {
        const client = await context.actions.createClient(name);
        return {
          ok: true,
          output: asSystemLines("CLIENT CREATED", [`Client "${client.name}" created with id ${client.id}`]),
          effect: "none",
        };
      } catch (err: any) {
        return {
          ok: false,
          output: asSystemError("CLIENT CREATE", [err.message || "Failed to create client"]),
          effect: "none",
        };
      }
    },
  },
  {
    id: "list-clients",
    group: "System",
    aliases: ["-v cli"],
    description: "list all client workspaces",
    usage: "-v cli",
    examples: ["-v cli"],
    execute: async (context): Promise<CommandResult> => {
      const clients = getClients(context);
      const activeWorkspace = getActiveWorkspace(context);
      
      if (clients.length === 0) {
        return {
          ok: true,
          output: asSystemLines("CLIENT LIST", ["Personal (active)", "No client workspaces yet."]),
          effect: "none",
        };
      }

      const lines = [];
      lines.push(activeWorkspace.type === "self" ? "Personal (active)" : "Personal");
      for (const client of clients) {
        const marker = activeWorkspace.id === client.id ? " *" : "";
        const notesPreview = client.notes ? ` - ${client.notes.substring(0, 40)}${client.notes.length > 40 ? "..." : ""}` : "";
        lines.push(`${client.name} [${client.status}]${notesPreview}${marker}`);
      }

      return {
        ok: true,
        output: asSystemLines("CLIENT LIST", lines),
        effect: "none",
      };
    },
  },
  {
    id: "select-client",
    group: "System",
    aliases: ["-s cli"],
    description: "switch active client workspace",
    usage: '-s cli "client name"',
    examples: ['-s cli "Warner Bros"', '-s cli personal'],
    execute: async (context, parsed): Promise<CommandResult> => {
      if (!context.actions.selectWorkspace) {
        return {
          ok: false,
          output: asSystemError("WORKSPACE SWITCH", ["Workspace switch action is unavailable."]),
          effect: "none",
        };
      }

      const query = (parsed.args[0] || "").trim().toLowerCase();
      if (!query) {
        return {
          ok: false,
          output: asSystemError("WORKSPACE SWITCH", ['-s cli "client name"']),
          effect: "none",
        };
      }

      // Check for "personal" or "self"
      if (query === "personal" || query === "self") {
        try {
          await context.actions.selectWorkspace("self");
          return {
            ok: true,
            output: asSystemLines("WORKSPACE SWITCHED", ["Active workspace: Personal"]),
            effect: "none",
          };
        } catch (err: any) {
          return {
            ok: false,
            output: asSystemError("WORKSPACE SWITCH", [err.message || "Failed to switch workspace"]),
            effect: "none",
          };
        }
      }

      const clients = getClients(context);
      const exactMatch = clients.find((c) => c.name.toLowerCase() === query);
      
      if (exactMatch) {
        try {
          await context.actions.selectWorkspace(exactMatch.id);
          return {
            ok: true,
            output: asSystemLines("WORKSPACE SWITCHED", [`Active workspace: ${exactMatch.name}`]),
            effect: "none",
          };
        } catch (err: any) {
          return {
            ok: false,
            output: asSystemError("WORKSPACE SWITCH", [err.message || "Failed to switch workspace"]),
            effect: "none",
          };
        }
      }

      // Partial match
      const partialMatches = clients.filter((c) => c.name.toLowerCase().includes(query));
      
      if (partialMatches.length === 1) {
        try {
          await context.actions.selectWorkspace(partialMatches[0].id);
          return {
            ok: true,
            output: asSystemLines("WORKSPACE SWITCHED", [`Active workspace: ${partialMatches[0].name}`]),
            effect: "none",
          };
        } catch (err: any) {
          return {
            ok: false,
            output: asSystemError("WORKSPACE SWITCH", [err.message || "Failed to switch workspace"]),
            effect: "none",
          };
        }
      }

      if (partialMatches.length > 1) {
        const names = partialMatches.map((c) => c.name).join(", ");
        return {
          ok: false,
          output: asSystemError("WORKSPACE SWITCH AMBIGUOUS", [
            `Multiple matches found: ${names}`,
            "Use exact client name to disambiguate.",
          ]),
          effect: "none",
        };
      }

      return {
        ok: false,
        output: asSystemError("WORKSPACE NOT FOUND", [`No client workspace found matching "${query}"`]),
        effect: "none",
      };
    },
  },
  {
    id: "show-workspace",
    group: "System",
    aliases: ["-who"],
    description: "show active workspace owner",
    usage: "-who",
    examples: ["-who"],
    execute: async (context): Promise<CommandResult> => {
      const workspace = getActiveWorkspace(context);
      const lines = [
        `Active Workspace: ${workspace.name} (${workspace.type})`,
        `ID: ${workspace.id}`,
      ];

      return {
        ok: true,
        output: asSystemLines("WORKSPACE INFO", lines),
        effect: "none",
      };
    },
  },
  {
    id: "action",
    group: "Objective",
    aliases: ["action"],
    description: "show the top resolved intent alias",
    usage: "action",
    examples: ["action"],
    execute: async (context): Promise<CommandResult> => {
      await context.actions.refreshObjectiveState?.();
      await context.actions.refreshProducerSummary?.();
      const resolution = resolveCurrentIntent(context);
      return {
        ok: true,
        output: asSystemLines("NEXT ACTION", formatResolvedIntent(resolution.primary)),
        effect: "none",
      };
    },
  },
  {
    id: "do-it",
    group: "Objective",
    aliases: ["do it", "do"],
    description: "execute the safest resolved intent",
    usage: "do it",
    examples: ["do it", "do"],
    execute: async (context): Promise<CommandResult> => {
      await context.actions.refreshObjectiveState?.();
      await context.actions.refreshProducerSummary?.();
      const state = getCurrentObjectiveState(context);
      const resolution = resolveCurrentIntent(context);
      const intent = resolution.primary;

      if (intent.kind === "idle-fallback") {
        return {
          ok: false,
          output: asSystemError("NO ACTIVE OBJECTIVE", formatResolvedIntent(intent)),
          effect: "none",
        };
      }

      if (intent.kind === "missing-vault") {
        return {
          ok: false,
          output: asSystemError("OBJECTIVE BLOCKED", [
            ...resolution.mergedBlockers.map((blocker, index) => `${index + 1}. ${blocker}`),
            "",
            `Recommended: ${intent.command}`,
          ]),
          effect: "none",
        };
      }

      const canToggleTask = Boolean(
        intent.kind === "complete-task" &&
          intent.taskId &&
          state.projectId &&
          (state.currentPhase === 1 || state.currentPhase === 2 || state.currentPhase === 3) &&
          context.actions.toggleTask
      );

      if (canToggleTask && intent.taskId && state.projectId && context.actions.toggleTask) {
        const nextTask = state.tasks.find((task) => task.id === intent.taskId);
        await context.actions.toggleTask(state.projectId, {
          phaseNumber: state.currentPhase as 1 | 2 | 3,
          taskId: intent.taskId,
          completed: true,
        });
        await context.actions.refreshObjectiveState?.();
        await context.actions.refreshProducerSummary?.();
        const refreshed = getCurrentObjectiveState(context);

        return {
          ok: true,
          output: asSystemLines("ACTION EXECUTED", [
            `Marked task complete: ${nextTask?.label || intent.taskId}`,
            `Next: ${refreshed.nextAction || "N/A"}`,
            "Objective and Producer refreshed.",
          ]),
          effect: "none",
        };
      }

      const canAdvance = Boolean(
        intent.kind === "advance-phase" &&
          state.projectId &&
          context.actions.advancePhase
      );

      if (canAdvance && state.projectId && context.actions.advancePhase) {
        await context.actions.advancePhase(state.projectId);
        await context.actions.refreshObjectiveState?.();
        await context.actions.refreshProducerSummary?.();
        const refreshed = getCurrentObjectiveState(context);

        return {
          ok: true,
          output: asSystemLines("ACTION EXECUTED", [
            "Advanced to next phase.",
            `Next: ${refreshed.nextAction || "N/A"}`,
            "Objective and Producer refreshed.",
          ]),
          effect: "none",
        };
      }

      if (intent.kind === "artifact-readiness") {
        return {
          ok: true,
          output: asSystemLines("EXPORT READINESS", [
            "Status: READY",
            "No blockers detected in Objective or Producer state.",
            `Recommended: ${intent.command}`,
          ]),
          effect: "none",
        };
      }

      return {
        ok: true,
        output: asSystemLines("NO SAFE ACTION", [
          "No executable action found from the current intent resolver.",
          `Recommended: ${intent.command}`,
        ]),
        effect: "none",
      };
    },
  },
  {
    id: "status",
    group: "Objective",
    aliases: ["status"],
    description: "show full objective and producer status",
    usage: "status",
    examples: ["status"],
    execute: async (context): Promise<CommandResult> => {
      await context.actions.refreshObjectiveState?.();
      await context.actions.refreshProducerSummary?.();
      const objectiveState = getCurrentObjectiveState(context);
      const producerSummary = getCurrentProducerSummary(context);

      const statusBlock = ObjectiveEngine.formatStatus(objectiveState);
      const producerLines = producerSummary
        ? [
            "",
            "PRODUCER SUMMARY:",
            `  Active: ${producerSummary.counts.active}`,
            `  Blocked: ${producerSummary.counts.blocked}`,
            `  Complete: ${producerSummary.counts.complete}`,
          ]
        : ["", "PRODUCER SUMMARY: unavailable"];

      return {
        ok: true,
        output: asSystemBlock("SYSTEM STATUS", `${statusBlock}\n${producerLines.join("\n")}`),
        effect: "none",
      };
    },
  },
  {
    id: "show-objective",
    group: "Objective",
    aliases: ["show objective", "objective"],
    description: "show current objective detail",
    usage: "show objective",
    examples: ["show objective", "objective"],
    execute: async (context): Promise<CommandResult> => ({
      ok: true,
      output: asSystemBlock("OBJECTIVE DETAIL", ObjectiveEngine.formatStatus(context.objectiveState)),
      effect: "none",
    }),
  },
  {
    id: "missing",
    group: "Query / Suggestions",
    aliases: ["what's missing", "whats missing", "missing"],
    description: "show unmet task and vault requirements",
    usage: "what's missing",
    examples: ["what's missing", "missing"],
    execute: async (context): Promise<CommandResult> => {
      await context.actions.refreshObjectiveState?.();
      await context.actions.refreshProducerSummary?.();
      const objectiveState = getCurrentObjectiveState(context);
      const incompleteTasks = objectiveState.tasks.filter((task) => !task.completed);
      const mergedBlockers = getMergedBlockers(context);
      const vaultBlockers = mergedBlockers.filter((blocker) =>
        blocker.toLowerCase().includes("vault") || blocker.toLowerCase().includes("missing")
      );

      const lines: string[] = [];
      if (incompleteTasks.length > 0) {
        lines.push("TASK REQUIREMENTS:");
        lines.push(...incompleteTasks.map((task, index) => `${index + 1}. ${task.label}`));
      }

      if (vaultBlockers.length > 0) {
        if (lines.length > 0) {
          lines.push("");
        }
        lines.push("VAULT REQUIREMENTS:");
        lines.push(...vaultBlockers.map((item, index) => `${index + 1}. ${item}`));
      }

      if (lines.length === 0) {
        lines.push("No unmet requirements.");
      }

      return {
        ok: true,
        output: asSystemLines("MISSING REQUIREMENTS", lines),
        effect: "none",
      };
    },
  },
  {
    id: "why-blocked",
    group: "Query / Suggestions",
    aliases: ["why blocked", "blocked"],
    description: "show merged objective and producer blockers",
    usage: "why blocked",
    examples: ["why blocked", "blocked"],
    execute: async (context): Promise<CommandResult> => {
      await context.actions.refreshObjectiveState?.();
      await context.actions.refreshProducerSummary?.();
      const objectiveState = getCurrentObjectiveState(context);
      const merged = getMergedBlockers(context);

      const lines = merged.length
        ? merged.map((b, index) => `${index + 1}. ${b}`)
        : ["No blockers. Objective is clear."];

      if (objectiveState.nextAction) {
        lines.push("", `To unblock: ${objectiveState.nextAction}`);
      }

      return {
        ok: merged.length === 0,
        output: asSystemLines(merged.length > 0 ? "BLOCKED" : "BLOCKER ANALYSIS", lines),
        effect: "none",
      };
    },
  },
  {
    id: "suggest",
    group: "Query / Suggestions",
    aliases: ["suggest"],
    description: "show the top resolved command recommendations",
    usage: "suggest",
    examples: ["suggest"],
    execute: async (context): Promise<CommandResult> => {
      await context.actions.refreshObjectiveState?.();
      await context.actions.refreshProducerSummary?.();

      const objectiveState = getCurrentObjectiveState(context);
      const producerSummary = getCurrentProducerSummary(context);
      const priority = resolveProjectPriority(producerSummary);

      if (!priority.focusProjectId) {
        const resolution = resolveCurrentIntent(context);
        const lines: string[] = resolution.intents.slice(0, 3).map((intent, index) =>
          `${index + 1}. ${intent.command}  // ${intent.title}`
        );

        if (objectiveState.status === "idle") {
          lines.push("", "NOTE: Create a project in Projects view before task/asset commands.");
        }

        return {
          ok: true,
          output: asSystemLines("SUGGESTIONS", lines),
          effect: "none",
        };
      }

      const focusItem = priority.rankedProjects.find((item) => item.projectId === priority.focusProjectId) || null;
      const focusTitle = focusItem?.title || "Unknown project";
      const focusAction = getPrimaryActionForProject(context, priority.focusProjectId);
      const switchedPrimary = withProjectSwitch(focusAction.command, priority.focusProjectId, objectiveState.projectId);
      const switchedStatus = withProjectSwitch("status", priority.focusProjectId, objectiveState.projectId);
      const switchedNext = withProjectSwitch("next", priority.focusProjectId, objectiveState.projectId);
      const lines: string[] = [
        `Focus Project: ${focusTitle} (${priority.focusProjectId})`,
        "",
        `1. ${switchedPrimary}  // ${focusAction.title}`,
        `2. ${switchedStatus}  // Review objective + producer alignment`,
        `3. ${switchedNext}  // Confirm next resolver action`,
      ];

      if (objectiveState.status === "idle") {
        lines.push("", "NOTE: Create a project in Projects view before task/asset commands.");
      }

      return {
        ok: true,
        output: asSystemLines("SUGGESTIONS", lines),
        effect: "none",
      };
    },
  },
  {
    id: "export-readiness",
    group: "Query / Suggestions",
    aliases: ["what can i export"],
    description: "show export readiness for the active project",
    usage: "what can i export",
    examples: ["what can i export"],
    execute: async (context): Promise<CommandResult> => {
      const resolution = resolveCurrentIntent(context);
      const blockers = resolution.mergedBlockers;

      if (blockers.length > 0) {
        return {
          ok: false,
          output: asSystemError("EXPORT READINESS", [
            "Status: BLOCKED",
            ...blockers.map((b, index) => `${index + 1}. ${b}`),
          ]),
          effect: "none",
        };
      }

      return {
        ok: true,
        output: asSystemLines("EXPORT READINESS", [
          "Status: READY",
          "No blockers detected in Objective or Producer state.",
        ]),
        effect: "none",
      };
    },
  },
  {
    id: "open-ownership",
    group: "Open / Navigation",
    aliases: ["-o own"],
    description: "open the ownership section",
    usage: "-o own",
    examples: ["-o own"],
    execute: async (context): Promise<CommandResult> =>
      executeOpenNavigation("projects", "Ownership", context),
  },
  {
    id: "open-release-data",
    group: "Open / Navigation",
    aliases: ["-o rel"],
    description: "open the release data section",
    usage: "-o rel",
    examples: ["-o rel"],
    execute: async (context): Promise<CommandResult> =>
      executeOpenNavigation("projects", "Release Data", context),
  },
  {
    id: "open-identifiers",
    group: "Open / Navigation",
    aliases: ["-o id"],
    description: "open the identifiers section",
    usage: "-o id",
    examples: ["-o id"],
    execute: async (context): Promise<CommandResult> =>
      executeOpenNavigation("projects", "Identifiers", context),
  },
  {
    id: "open-distribution",
    group: "Open / Navigation",
    aliases: ["-o dis"],
    description: "open the distribution section",
    usage: "-o dis",
    examples: ["-o dis"],
    execute: async (context): Promise<CommandResult> =>
      executeOpenNavigation("projects", "Distribution", context),
  },
  {
    id: "open-projects",
    group: "Open / Navigation",
    aliases: ["-o proj"],
    description: "open the projects workspace",
    usage: "-o proj",
    examples: ["-o proj"],
    execute: async (context): Promise<CommandResult> =>
      executeOpenNavigation("projects", "Projects", context),
  },
  {
    id: "open-terminal",
    group: "Open / Navigation",
    aliases: ["-o term"],
    description: "open the terminal view",
    usage: "-o term",
    examples: ["-o term"],
    execute: async (context): Promise<CommandResult> =>
      executeOpenNavigation("terminal", "Terminal", context),
  },
  {
    id: "open-archive",
    group: "Open / Navigation",
    aliases: ["-o arc"],
    description: "open the archive and vault section",
    usage: "-o arc",
    examples: ["-o arc"],
    execute: async (context): Promise<CommandResult> =>
      executeOpenNavigation("projects", "Archive / Vault", context),
  },
  {
    id: "open-tasks",
    group: "Open / Navigation",
    aliases: ["-o t"],
    description: "open the objective task view",
    usage: "-o t",
    examples: ["-o t"],
    execute: async (context): Promise<CommandResult> =>
      executeOpenNavigation("objective", "Objective Tasks", context),
  },
  {
    id: "add-task",
    group: "Tasks",
    aliases: ["-a tas", "-a t"],
    description: "add a task to the active project phase",
    usage: "-a tas \"task label\" [phaseNumber]",
    examples: ['-a tas "Artwork review"', '-a t "Clear sample" 2'],
    execute: async (context, parsed): Promise<CommandResult> => {
      if (!context.objectiveState.projectId) {
        return {
          ok: false,
          output: asSystemError("TASK ADD", ["No active project context."]),
          effect: "none",
        };
      }

      if (!context.actions.createTask) {
        return {
          ok: false,
          output: asSystemError("TASK ADD", ["Task create action is unavailable."]),
          effect: "none",
        };
      }

      const args = [...parsed.args];
      let phaseNumber: 1 | 2 | 3 | undefined;
      const maybePhase = Number(args[args.length - 1]);
      if (Number.isInteger(maybePhase) && [1, 2, 3].includes(maybePhase)) {
        phaseNumber = maybePhase as 1 | 2 | 3;
        args.pop();
      }

      const taskLabel = args.join(" ").trim();
      if (!taskLabel) {
        return {
          ok: false,
          output: asSystemError("TASK ADD", ["Usage: -a tas \"Task label\" [phaseNumber]"]),
          effect: "none",
        };
      }

      await context.actions.createTask(context.objectiveState.projectId, {
        label: taskLabel,
        phaseNumber,
      });
      await context.actions.refreshObjectiveState?.();
      await context.actions.refreshProducerSummary?.();

      return {
        ok: true,
        output: asSystemLines("TASK CREATED", [
          `Added: ${taskLabel}`,
          `Phase: ${phaseNumber || context.objectiveState.currentPhase || "current"}`,
          "Objective and Producer refreshed.",
        ]),
        effect: "none",
      };
    },
  },
  {
    id: "list-tasks",
    group: "Tasks",
    aliases: ["-t"],
    description: "list tasks for the current objective",
    usage: "-t",
    examples: ["-t"],
    execute: async (context): Promise<CommandResult> => {
      const tasks = context.objectiveState.tasks;
      if (!tasks.length) {
        return {
          ok: true,
          output: asSystemLines("TASK LIST", ["No tasks in current objective."]),
          effect: "none",
        };
      }

      return {
        ok: true,
        output: asSystemLines(
          "TASK LIST",
          tasks.map((task, index) => {
            const status = task.completed ? "DONE" : "TODO";
            const indexLabel = String(index + 1).padStart(2, "0");
            return `${indexLabel}. [${status.padEnd(4)}] ${task.id.padEnd(16)} ${task.label}`;
          })
        ),
        effect: "none",
      };
    },
  },
  {
    id: "complete-task",
    group: "Tasks",
    aliases: ["-c tas"],
    description: "complete a task by id, index, or exact label",
    usage: "-c tas [task-id|index|label]",
    examples: ["-c tas task-1", "-c tas 1"],
    execute: async (context, parsed): Promise<CommandResult> => {
      const state = context.objectiveState;
      if (!state.projectId || !(state.currentPhase === 1 || state.currentPhase === 2 || state.currentPhase === 3)) {
        return {
          ok: false,
          output: asSystemError("TASK COMPLETE", ["No active phase task context available."]),
          effect: "none",
        };
      }

      if (!context.actions.toggleTask) {
        return {
          ok: false,
          output: asSystemError("TASK COMPLETE", ["Task toggle action is unavailable."]),
          effect: "none",
        };
      }

      const reference = (parsed.args[0] || "").trim();
      const resolved = resolveTaskByReference(reference, state.tasks);
      if (!resolved.task) {
        return {
          ok: false,
          output: asSystemError("TASK COMPLETE", [resolved.reason || "Task reference invalid."]),
          effect: "none",
        };
      }

      if (resolved.task.completed) {
        return {
          ok: true,
          output: asSystemLines("TASK COMPLETE", [
            `Already complete: ${resolved.task.label}`,
            `Task ID: ${resolved.task.id}`,
          ]),
          effect: "none",
        };
      }

      await context.actions.toggleTask(state.projectId, {
        phaseNumber: state.currentPhase,
        taskId: resolved.task.id,
        completed: true,
      });
      await context.actions.refreshObjectiveState?.();
      await context.actions.refreshProducerSummary?.();

      return {
        ok: true,
        output: asSystemLines("TASK COMPLETE", [
          `Completed: ${resolved.task.label}`,
          `Task ID: ${resolved.task.id}`,
          "Objective and Producer refreshed.",
        ]),
        effect: "none",
      };
    },
  },
  {
    id: "delete-task",
    group: "Tasks",
    aliases: ["-d tas"],
    description: "delete a task by id, index, or exact label",
    usage: "-d tas [task-id|index|label]",
    examples: ["-d tas task-1", "-d tas 1"],
    execute: async (context, parsed): Promise<CommandResult> => {
      if (!context.objectiveState.projectId) {
        return {
          ok: false,
          output: asSystemError("TASK DELETE", ["No active project context."]),
          effect: "none",
        };
      }

      if (!context.actions.deleteTask) {
        return {
          ok: false,
          output: asSystemError("TASK DELETE", ["Task delete action is unavailable."]),
          effect: "none",
        };
      }

      const reference = (parsed.args[0] || "").trim();
      if (!reference) {
        return {
          ok: false,
          output: asSystemError("TASK DELETE", ["Usage: -d tas [task-id]"]),
          effect: "none",
        };
      }

      const state = context.objectiveState;
      const resolved = resolveTaskByReference(reference, state.tasks);
      if (!resolved.task) {
        return {
          ok: false,
          output: asSystemError("TASK DELETE", [resolved.reason || "Task reference invalid."]),
          effect: "none",
        };
      }

      await context.actions.deleteTask(context.objectiveState.projectId, {
        taskId: resolved.task.id,
        phaseNumber:
          state.currentPhase === 1 || state.currentPhase === 2 || state.currentPhase === 3
            ? state.currentPhase
            : undefined,
      });
      await context.actions.refreshObjectiveState?.();
      await context.actions.refreshProducerSummary?.();

      return {
        ok: true,
        output: asSystemLines("TASK DELETED", [
          `Deleted: ${resolved.task.label}`,
          `Task ID: ${resolved.task.id}`,
          "Objective and Producer refreshed.",
        ]),
        effect: "none",
      };
    },
  },
  {
    id: "create-split-sheet",
    group: "Artifacts",
    aliases: ["-c spl"],
    description: "prepare the split sheet artifact",
    usage: "-c spl",
    examples: ["-c spl"],
    execute: async (context): Promise<CommandResult> =>
      executeArtifactAction(context, "create", "split-sheet"),
  },
  {
    id: "export-split-sheet",
    group: "Artifacts",
    aliases: ["-e spl"],
    description: "export the split sheet artifact",
    usage: "-e spl",
    examples: ["-e spl"],
    execute: async (context): Promise<CommandResult> =>
      executeArtifactAction(context, "export", "split-sheet"),
  },
  {
    id: "create-distribution-record",
    group: "Artifacts",
    aliases: ["-c dis"],
    description: "prepare the distribution record artifact",
    usage: "-c dis",
    examples: ["-c dis"],
    execute: async (context): Promise<CommandResult> =>
      executeArtifactAction(context, "create", "distribution-record"),
  },
  {
    id: "export-distribution-record",
    group: "Artifacts",
    aliases: ["-e dis"],
    description: "export the distribution record artifact",
    usage: "-e dis",
    examples: ["-e dis"],
    execute: async (context): Promise<CommandResult> =>
      executeArtifactAction(context, "export", "distribution-record"),
  },
  {
    id: "create-registration-file",
    group: "Artifacts",
    aliases: ["-c reg"],
    description: "prepare the registration file artifact",
    usage: "-c reg",
    examples: ["-c reg"],
    execute: async (context): Promise<CommandResult> =>
      executeArtifactAction(context, "create", "registration-file"),
  },
  {
    id: "export-registration-file",
    group: "Artifacts",
    aliases: ["-e reg"],
    description: "export the registration file artifact",
    usage: "-e reg",
    examples: ["-e reg"],
    execute: async (context): Promise<CommandResult> =>
      executeArtifactAction(context, "export", "registration-file"),
  },
  {
    id: "export-bundle",
    group: "Artifacts",
    aliases: ["-e bun"],
    description: "export the current bundle artifact",
    usage: "-e bun",
    examples: ["-e bun"],
    execute: async (context): Promise<CommandResult> =>
      executeArtifactAction(context, "export", "bundle"),
  },
  {
    id: "create-project",
    group: "Projects",
    aliases: ["-a proj"],
    description: "create a project from the canonical template system",
    usage: "-a proj \"title\" <single|album|visual|bundle>",
    examples: ['-a proj "release plan" single', '-a proj "campaign visuals" visual'],
    execute: async (context, parsed): Promise<CommandResult> => {
      if (!context.actions.createProject) {
        return {
          ok: false,
          output: asSystemError("PROJECT CREATE", ["Project create action is unavailable."]),
          effect: "none",
        };
      }

      const title = (parsed.args[0] || "").trim();
      if (!title) {
        return {
          ok: false,
          output: asSystemError("PROJECT CREATE", [
            'Usage: -a proj "title" <single|album|visual|bundle>',
          ]),
          effect: "none",
        };
      }

      const typeArg = (parsed.args[1] || "single").trim();
      const templateMap: Record<string, "audio" | "visual" | "document" | "visual-album"> = {
        single: "audio",
        album: "visual-album",
        visual: "visual",
        bundle: "document",
      };
      const template = templateMap[typeArg];
      if (!template) {
        return {
          ok: false,
          output: asSystemError("PROJECT CREATE", [
            `Unknown type: ${typeArg}`,
            "Valid types: single | album | visual | bundle",
          ]),
          effect: "none",
        };
      }

      let project: Awaited<ReturnType<NonNullable<typeof context.actions.createProject>>>;
      try {
        project = await context.actions.createProject({ title, template, type: typeArg });
      } catch (error) {
        const detail = error instanceof Error ? error.message : "Project creation failed.";
        return {
          ok: false,
          output: asSystemError("PROJECT CREATE", [detail]),
          effect: "none",
        };
      }
      await context.actions.refreshObjectiveState?.();
      await context.actions.refreshProducerSummary?.();

      return {
        ok: true,
        output: asSystemLines("PROJECT CREATED", [
          `Title:    ${project.title}`,
          `ID:       ${project.id}`,
          `Template: ${template} (${typeArg})`,
          "Project is now active.",
          "Objective and Producer updated.",
        ]),
        effect: "none",
      };
    },
  },
  {
    id: "switch-project",
    group: "Projects",
    aliases: ["-s proj"],
    description: "switch the active project context by title or id",
    usage: "-s proj \"title or id\"",
    examples: ['-s proj "test project"', '-s proj "project-1"'],
    execute: async (context, parsed): Promise<CommandResult> => {
      const getProjects = context.actions.getProjects;
      const selectProject = context.actions.selectProject;

      if (!getProjects || !selectProject) {
        return {
          ok: false,
          output: asSystemError("PROJECT SWITCH", ["Project switch action is unavailable."]),
          effect: "none",
        };
      }

      const query = (parsed.args[0] || "").trim();
      if (!query) {
        return {
          ok: false,
          output: asSystemError("PROJECT SWITCH", [
            'Usage: -s proj "title or id"',
          ]),
          effect: "none",
        };
      }

      const allProjects = getWorkspaceProjects(context, getProjects());
      const normalizedQuery = query.toLowerCase();

      // 1. Exact id match
      const idMatch = allProjects.find((p) => p.id === query);
      // 2. Exact title match (case-insensitive)
      const exactTitleMatch = allProjects.find(
        (p) => p.title.toLowerCase() === normalizedQuery
      );
      // 3. Partial title matches (case-insensitive) — only used when no exact match
      const partialMatches = (!idMatch && !exactTitleMatch)
        ? allProjects.filter((p) => p.title.toLowerCase().includes(normalizedQuery))
        : [];

      const match = idMatch || exactTitleMatch || (partialMatches.length === 1 ? partialMatches[0] : null);

      if (!match && partialMatches.length > 1) {
        return {
          ok: false,
          output: asSystemError("PROJECT SWITCH AMBIGUOUS", [
            `Query "${query}" matches ${partialMatches.length} projects:`,
            ...partialMatches.map((p) => `  ${p.id.slice(0, 8)}  ${p.title}`),
            "Use a more specific title or provide the full project id.",
          ]),
          effect: "none",
        };
      }

      if (!match) {
        return {
          ok: false,
          output: asSystemError("PROJECT SWITCH", [
            `No project found matching: ${query}`,
            "Use -v proj to list available projects.",
          ]),
          effect: "none",
        };
      }

      await selectProject(match.id);

      return {
        ok: true,
        output: asSystemLines("PROJECT SWITCHED", [
          `Title:  ${match.title}`,
          `ID:     ${match.id}`,
          `Status: ${match.status.toUpperCase()}`,
          "Objective and Producer updated.",
        ]),
        effect: "none",
      };
    },
  },
  {
    id: "list-projects",
    group: "Projects",
    aliases: ["-v proj"],
    description: "list projects and mark the current project",
    usage: "-v proj",
    examples: ["-v proj"],
    execute: async (context): Promise<CommandResult> => {
      const getProjects = context.actions.getProjects;
      if (!getProjects) {
        return {
          ok: false,
          output: asSystemError("PROJECT LIST", ["Project list action is unavailable."]),
          effect: "none",
        };
      }

      const allProjects = getWorkspaceProjects(context, getProjects());
      if (allProjects.length === 0) {
        return {
          ok: true,
          output: asSystemLines("PROJECT LIST", ["No projects found."]),
          effect: "none",
        };
      }

      const currentProjectId = getCurrentObjectiveState(context).projectId;
      const lines = allProjects.map((p) => {
        const active = p.id === currentProjectId ? " *" : "  ";
        const status = p.status === "active" ? "ACTIVE  " : "COMPLETE";
        return `${active} [${status}] ${p.id.slice(0, 8)}  ${p.title}`;
      });

      return {
        ok: true,
        output: asSystemLines("PROJECT LIST", [
          `${allProjects.length} project(s)  (* = current)`,
          "",
          ...lines,
        ]),
        effect: "none",
      };
    },
  },
  {
    id: "create-session",
    group: "Projects",
    aliases: ["-a ses"],
    description: "create a session for the active workspace and project",
    usage: '-a ses "session title"',
    examples: ['-a ses "client sync 01"'],
    execute: async (context, parsed): Promise<CommandResult> => {
      if (!context.actions.createSession) {
        return {
          ok: false,
          output: asSystemError("SESSION CREATE", ["Session create action is unavailable."]),
          effect: "none",
        };
      }

      const title = (parsed.args[0] || "").trim();
      if (!title) {
        return {
          ok: false,
          output: asSystemError("SESSION CREATE", ['Usage: -a ses "session title"']),
          effect: "none",
        };
      }

      try {
        const session = await context.actions.createSession(title);
        const workspace = getActiveWorkspace(context);
        const workspaceLabel = workspace.type === "client" ? `${workspace.name} (client)` : "Personal (self)";
        return {
          ok: true,
          output: asSystemLines("SESSION CREATED", [
            `Title: ${session.title}`,
            `ID: ${session.id}`,
            `Project ID: ${session.projectId}`,
            `Workspace: ${workspaceLabel}`,
          ]),
          effect: "none",
        };
      } catch (error) {
        const detail = error instanceof Error ? error.message : "Session creation failed.";
        return {
          ok: false,
          output: asSystemError("SESSION CREATE", [detail]),
          effect: "none",
        };
      }
    },
  },
  {
    id: "generate-report",
    group: "Projects",
    aliases: ["-gen rep"],
    description: "generate a report draft from canonical DOSSIER state",
    usage: "-gen rep",
    examples: ["-gen rep"],
    execute: async (context): Promise<CommandResult> => {
      if (!context.actions.generateReportDraft) {
        return {
          ok: false,
          output: asSystemError("REPORT DRAFT", ["Report draft action is unavailable."]),
          effect: "none",
        };
      }

      if (!context.actions.getCurrentSession?.()) {
        return {
          ok: false,
          output: asSystemError("NO ACTIVE SESSION", ["Create a session first with -a ses."]),
          effect: "none",
        };
      }

      const currentDraftState = context.actions.getCurrentReportDraftState?.() ?? "no-draft";

      try {
        const report = await context.actions.generateReportDraft();
        const lines = [
          `Session: ${report.sessionTitle}`,
          `Project: ${report.projectTitle}`,
          `System State: ${report.systemState.toUpperCase()}`,
          `Objective: ${report.currentObjective}`,
          `Tasks: ${report.tasksToComplete.length}`,
          `Blockers: ${report.blockersToWatch.length}`,
        ];

        if (report.clientName) {
          lines.splice(1, 0, `Client: ${report.clientName}`);
        }

        if (currentDraftState !== "no-draft") {
          lines.push("", "WARNING: Existing draft overwritten.");
        }

        return {
          ok: true,
          output: asSystemLines(
            currentDraftState === "no-draft" ? "REPORT DRAFT GENERATED" : "REPORT DRAFT OVERWRITTEN",
            lines,
          ),
          effect: "none",
        };
      } catch (error) {
        const detail = error instanceof Error ? error.message : "Report draft generation failed.";
        return {
          ok: false,
          output: asSystemError(
            detail === "No active session. Create one with -a ses." ? "NO ACTIVE SESSION" : "REPORT DRAFT",
            [detail === "No active session. Create one with -a ses." ? "Create a session first with -a ses." : detail],
          ),
          effect: "none",
        };
      }
    },
  },
  {
    id: "save-report",
    group: "Projects",
    aliases: ["-save rep"],
    description: "save the current report draft",
    usage: "-save rep",
    examples: ["-save rep"],
    execute: async (context): Promise<CommandResult> => {
      if (!context.actions.saveReport) {
        return {
          ok: false,
          output: asSystemError("REPORT SAVE", ["Report save action is unavailable."]),
          effect: "none",
        };
      }

      if (!context.actions.getCurrentReportDraft?.()) {
        return {
          ok: false,
          output: asSystemError("REPORT SAVE", ["No active report draft to save."]),
          effect: "none",
        };
      }

      try {
        const report = await context.actions.saveReport();
        return {
          ok: true,
          output: asSystemLines("REPORT SAVED", [
            `Report ID: ${report.id}`,
            `Session: ${report.sessionTitle}`,
            `Project: ${report.projectTitle}`,
          ]),
          effect: "none",
        };
      } catch (error) {
        const detail = error instanceof Error ? error.message : "Report save failed.";
        return {
          ok: false,
          output: asSystemError("REPORT SAVE", [detail]),
          effect: "none",
        };
      }
    },
  },
  {
    id: "list-reports",
    group: "Projects",
    aliases: ["-v rep"],
    description: "list reports for the active workspace and project",
    usage: "-v rep",
    examples: ["-v rep"],
    execute: async (context): Promise<CommandResult> => {
      if (!context.actions.listReports) {
        return {
          ok: false,
          output: asSystemError("REPORT LIST", ["Report list action is unavailable."]),
          effect: "none",
        };
      }

      const reports = context.actions.listReports();
      const currentDraft = context.actions.getCurrentReportDraft?.() ?? null;
      const currentDraftState = context.actions.getCurrentReportDraftState?.() ?? "no-draft";
      const reportEntries = reports.map((report) => ({
        report,
        status: currentDraft?.id === report.id && currentDraftState === "draft" ? "DRAFT" : "SAVED",
      }));

      if (currentDraft && currentDraftState === "draft" && !reportEntries.some((entry) => entry.report.id === currentDraft.id)) {
        reportEntries.unshift({ report: currentDraft, status: "DRAFT" });
      }

      if (reportEntries.length === 0) {
        return {
          ok: true,
          output: asSystemLines("REPORT LIST", ["No reports found for the active workspace and project."]),
          effect: "none",
        };
      }

      return {
        ok: true,
        output: asSystemLines("REPORT LIST", [
          `${reportEntries.length} report(s)`,
          "",
          ...reportEntries.map((entry, index) => {
            const r = entry.report;
            const createdDate = new Date(r.createdAt).toISOString().slice(0, 10);
            const clientLabel = r.ownerType === "client" ? (r.clientName ?? r.ownerId).padEnd(14) : "[self]        ";
            const projectLabel = r.projectTitle ? r.projectTitle.substring(0, 16).padEnd(16) : "(no project)    ";
            const sessionLabel = r.sessionTitle ? r.sessionTitle.substring(0, 14).padEnd(14) : "(no session)  ";
            return `${index + 1}. [${r.ownerType === "client" ? `cli:${clientLabel.trimEnd()}` : "self"}]  ${projectLabel}  ${sessionLabel}  ${r.systemState.toUpperCase().padEnd(8)}  ${entry.status}  ${createdDate}`;
          }),
        ]),
        effect: "none",
      };
    },
  },
  {
    id: "export-report",
    group: "Projects",
    aliases: ["-e rep"],
    description: "export the current report as markdown",
    usage: "-e rep",
    examples: ["-e rep"],
    execute: async (context): Promise<CommandResult> => {
      if (!context.actions.exportReport) {
        return {
          ok: false,
          output: asSystemError("REPORT EXPORT", ["Report export action is unavailable."]),
          effect: "none",
        };
      }

      if (!context.actions.getCurrentSavedReport?.()) {
        return {
          ok: false,
          output: asSystemError("REPORT EXPORT", ["No saved report available for export."]),
          effect: "none",
        };
      }

      try {
        const result = await context.actions.exportReport();
        return {
          ok: true,
          output: asSystemLines("REPORT EXPORTED", [
            `Status: ${result?.message || "Session report exported."}`,
            `Filename: ${result?.filename || "unknown"}`,
          ]),
          effect: "none",
        };
      } catch (error) {
        const detail = error instanceof Error ? error.message : "Report export failed.";
        return {
          ok: false,
          output: asSystemError("REPORT EXPORT", [detail]),
          effect: "none",
        };
      }
    },
  },
  {
    id: "focus",
    group: "Open / Navigation",
    aliases: ["focus"],
    description: "focus a primary shell view",
    usage: "focus <objective|projects|producer|terminal>",
    examples: ["focus objective", "focus terminal"],
    execute: async (_context, parsed): Promise<CommandResult> => {
      const targetRaw = (parsed.args[0] || "").toLowerCase();
      const aliasMap: Record<string, CommandFocusTarget> = {
        objective: "objective",
        obj: "objective",
        projects: "projects",
        project: "projects",
        producer: "producer",
        prod: "producer",
        terminal: "terminal",
        term: "terminal",
      };

      const target = aliasMap[targetRaw];
      if (!target) {
        return {
          ok: false,
          output: asSystemError("FOCUS COMMAND", [
            "Usage: focus <objective|projects|producer|terminal>",
          ]),
          effect: "none",
        };
      }

      _context.actions.focusView?.(target);
      return {
        ok: true,
        output: asSystemLines("FOCUS UPDATED", [`Active view: ${target}`]),
        effect: "none",
      };
    },
  },
];

export function createCommandRegistry(definitions: CommandDefinition[]): CommandRegistry {
  const aliasMap = new Map<string, CommandDefinition>();

  for (const definition of definitions) {
    for (const alias of definition.aliases) {
      const normalizedAlias = alias.trim().toLowerCase();
      if (!normalizedAlias) {
        continue;
      }
      if (aliasMap.has(normalizedAlias)) {
        throw new Error(`Duplicate command alias registered: ${normalizedAlias}`);
      }
      aliasMap.set(normalizedAlias, definition);
    }
  }

  return { definitions, aliasMap };
}

export const defaultCommandRegistry = createCommandRegistry(commandDefinitions);
