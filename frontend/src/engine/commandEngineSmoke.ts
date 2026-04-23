import { commandDefinitions, defaultCommandRegistry } from "./commandRegistry";
import { 
  getProjectsByWorkspace, 
  getProducerSummaryByWorkspace, 
  getReportsByWorkspace, 
  getSessionsByWorkspace 
} from "./workspaceSelectors";
import type { Project } from "../types/project";
import type { ProducerSummary } from "../types/producer";
import type { Session, SessionReport } from "../types/session";
import { executeCommand } from "./executeCommand";
import { getAutocompleteSuggestions } from "./autocomplete";
import { getMergedBlockers, resolveIntents, resolveProducerActionTarget, resolveProjectPriority, resolveAutoExecutionDecision, isSafeAutoCommand } from "./intentResolver";
import { parseCommand } from "./parseCommand";
import { ProducerEngine } from "./ProducerEngine";
import type { ObjectiveState } from "../types/objective";

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(`CE smoke test failed: ${message}`);
  }
}

const mockObjectiveState: ObjectiveState = {
  status: "active",
  objective: "Ship release package",
  description: "Complete remaining tasks",
  projectId: "project-1",
  projectTitle: "Test Project",
  currentPhase: 2,
  phaseName: "Branding",
  tasks: [
    {
      id: "task-1",
      label: "Artwork review",
      completed: false,
      required: true,
    },
  ],
  completedTasks: 0,
  totalTasks: 1,
  blockers: [],
  canProceed: false,
  nextAction: "Complete artwork review",
};

export async function runCommandEngineSmoke(): Promise<void> {
  for (const definition of commandDefinitions) {
    assert(Boolean(definition.id.trim()), `command ${definition.aliases[0]} must include an id`);
    assert(Boolean(definition.group.trim()), `command ${definition.id} must include a group`);
    assert(Boolean(definition.description.trim()), `command ${definition.id} must include a description`);
    assert(Boolean(definition.usage.trim()), `command ${definition.id} must include usage text`);
    assert(definition.examples.length > 0, `command ${definition.id} must include examples`);
  }

  // ── Registry integrity: no duplicate ids ──────────────────────────────────
  const seenIds = new Set<string>();
  for (const definition of commandDefinitions) {
    assert(!seenIds.has(definition.id), `duplicate command id detected: ${definition.id}`);
    seenIds.add(definition.id);
  }

  // ── Registry integrity: every alias resolves in aliasMap ─────────────────
  for (const definition of commandDefinitions) {
    for (const alias of definition.aliases) {
      assert(
        defaultCommandRegistry.aliasMap.has(alias),
        `alias "${alias}" on command ${definition.id} is missing from aliasMap`
      );
      assert(
        defaultCommandRegistry.aliasMap.get(alias) === definition,
        `alias "${alias}" on command ${definition.id} resolves to wrong definition`
      );
    }
  }

  // ── Registry integrity: aliasMap contains no entries absent from definitions ─
  const allKnownAliases = new Set(commandDefinitions.flatMap((d) => d.aliases));
  for (const [alias] of defaultCommandRegistry.aliasMap) {
    assert(
      allKnownAliases.has(alias),
      `aliasMap contains orphan entry "${alias}" not found in any commandDefinition`
    );
  }

  assert(defaultCommandRegistry.aliasMap.has("status"), "registry must resolve known command alias");
  assert(defaultCommandRegistry.aliasMap.has("action"), "registry must resolve CE-5 action alias");
  assert(defaultCommandRegistry.aliasMap.has("suggest"), "registry must resolve CE-6 suggest alias");
  assert(defaultCommandRegistry.aliasMap.has("-h"), "registry must resolve CE-10 -h alias");
  assert(defaultCommandRegistry.aliasMap.has("-cmd"), "registry must resolve CE-10 -cmd alias");
  assert(defaultCommandRegistry.aliasMap.has("focus"), "registry must resolve CE-2 focus alias");
  assert(defaultCommandRegistry.aliasMap.has("-o own"), "registry must resolve CE-3 open alias");
  assert(defaultCommandRegistry.aliasMap.has("-a tas"), "registry must resolve CE-4 add alias");
  assert(defaultCommandRegistry.aliasMap.has("-t"), "registry must resolve CE-4 list alias");
  assert(defaultCommandRegistry.aliasMap.has("-c tas"), "registry must resolve CE-4 complete alias");
  assert(defaultCommandRegistry.aliasMap.has("-d tas"), "registry must resolve CE-4 delete alias");
  assert(defaultCommandRegistry.aliasMap.has("-c spl"), "registry must resolve CE-8 create split alias");
  assert(defaultCommandRegistry.aliasMap.has("-e spl"), "registry must resolve CE-8 export split alias");
  assert(defaultCommandRegistry.aliasMap.has("-c dis"), "registry must resolve CE-8 create distribution alias");
  assert(defaultCommandRegistry.aliasMap.has("-e dis"), "registry must resolve CE-8 export distribution alias");
  assert(defaultCommandRegistry.aliasMap.has("-c reg"), "registry must resolve CE-8 create registration alias");
  assert(defaultCommandRegistry.aliasMap.has("-e reg"), "registry must resolve CE-8 export registration alias");
  assert(defaultCommandRegistry.aliasMap.has("-e bun"), "registry must resolve CE-8 export bundle alias");
  assert(defaultCommandRegistry.aliasMap.has("-a cli"), "registry must resolve workspace create alias");
  assert(defaultCommandRegistry.aliasMap.has("-v cli"), "registry must resolve workspace list alias");
  assert(defaultCommandRegistry.aliasMap.has("-s cli"), "registry must resolve workspace switch alias");
  assert(defaultCommandRegistry.aliasMap.has("-who"), "registry must resolve workspace info alias");
  assert(defaultCommandRegistry.aliasMap.has("-a ses"), "registry must resolve session create alias");
  assert(defaultCommandRegistry.aliasMap.has("-gen rep"), "registry must resolve report draft alias");
  assert(defaultCommandRegistry.aliasMap.has("-save rep"), "registry must resolve report save alias");
  assert(defaultCommandRegistry.aliasMap.has("-v rep"), "registry must resolve report list alias");
  assert(defaultCommandRegistry.aliasMap.has("-e rep"), "registry must resolve report export alias");

  const parsed = parseCommand("   WHAT'S   MISSING   ", defaultCommandRegistry);
  assert(parsed.definitionFound, "parser should resolve normalized command");
  assert(parsed.parsed.commandKey === "what's missing", "parser should normalize command key");

  const help = await executeCommand("help", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {},
  });
  assert(help.ok, "help should execute successfully");
  assert(help.output.includes("SYSTEM: COMMAND HELP"), "help should use canonical help title");

  const helpAlias = await executeCommand("-h", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {},
  });
  assert(helpAlias.ok, "-h should execute successfully");
  assert(helpAlias.output === help.output, "-h should resolve to the same grouped help output as help");

  const compactCatalog = await executeCommand("-cmd", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {},
  });
  assert(compactCatalog.ok, "-cmd should execute successfully");
  assert(compactCatalog.output.includes("SYSTEM: COMMAND CATALOG"), "-cmd should use canonical catalog title");

  for (const definition of commandDefinitions) {
    const primaryAlias = definition.aliases[0];
    assert(help.output.includes(primaryAlias), `help output must include ${primaryAlias}`);
    assert(help.output.includes(definition.description), `help output must include the description for ${definition.id}`);
    assert(help.output.includes(`Usage: ${definition.usage}`), `help output must include usage for ${definition.id}`);
    assert(compactCatalog.output.includes(primaryAlias), `catalog output must include ${primaryAlias}`);
  }

  const autocompleteStatus = getAutocompleteSuggestions("st", commandDefinitions, mockObjectiveState);
  const statusSuggestion = autocompleteStatus.find((item) => item.alias === "status");
  assert(Boolean(statusSuggestion), "autocomplete should suggest status for st");
  assert(
    statusSuggestion?.description === commandDefinitions.find((definition) => definition.id === "status")?.description,
    "autocomplete descriptions must match registry help metadata"
  );

  let toggleInvoked = false;

  const unknown = await executeCommand("totally unknown", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {},
  });
  assert(!unknown.ok, "unknown command should fail safely");
  assert(
    unknown.output.startsWith("SYSTEM ERROR: COMMAND NOT RECOGNIZED"),
    "unknown command should return canonical system error"
  );

  const missingTaskArgs = await executeCommand("-c tas", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {},
  });
  assert(!missingTaskArgs.ok, "-c tas without task reference should fail");
  assert(
    missingTaskArgs.output.startsWith("SYSTEM ERROR:"),
    "task failure output should use canonical SYSTEM ERROR prefix"
  );

  const missingProjectArgs = await executeCommand("-s proj", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      getProjects: () => [],
      selectProject: async () => {},
    },
  });
  assert(!missingProjectArgs.ok, "-s proj without query should fail");
  assert(
    missingProjectArgs.output.startsWith("SYSTEM ERROR:"),
    "project failure output should use canonical SYSTEM ERROR prefix"
  );

  // ── -s proj: exact id match ───────────────────────────────────────────────
  let switchedId = "";
  const switchByExactId = await executeCommand("-s proj project-1", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      getProjects: () => [
        { id: "project-1", title: "Alpha Release", status: "active", template: "audio", updatedAt: new Date().toISOString(), phases: [], type: "single" } as any,
        { id: "project-2", title: "Beta Release", status: "active", template: "audio", updatedAt: new Date().toISOString(), phases: [], type: "single" } as any,
      ],
      selectProject: async (id) => { switchedId = id; },
    },
  });
  assert(switchByExactId.ok, "-s proj should match exact project id");
  assert(switchedId === "project-1", "-s proj exact id should select the correct project");

  // ── -s proj: exact title match (case-insensitive) ─────────────────────────
  let switchedTitle = "";
  const switchByExactTitle = await executeCommand('-s proj "Alpha Release"', {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      getProjects: () => [
        { id: "project-1", title: "Alpha Release", status: "active", template: "audio", updatedAt: new Date().toISOString(), phases: [], type: "single" } as any,
        { id: "project-2", title: "Beta Release", status: "active", template: "audio", updatedAt: new Date().toISOString(), phases: [], type: "single" } as any,
      ],
      selectProject: async (id) => { switchedTitle = id; },
    },
  });
  assert(switchByExactTitle.ok, "-s proj should match exact title case-insensitively");
  assert(switchedTitle === "project-1", "-s proj exact title should select the correct project");

  // ── -s proj: ambiguous partial match ──────────────────────────────────────
  const switchAmbiguous = await executeCommand("-s proj release", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      getProjects: () => [
        { id: "project-1", title: "Alpha Release", status: "active", template: "audio", updatedAt: new Date().toISOString(), phases: [], type: "single" } as any,
        { id: "project-2", title: "Beta Release", status: "active", template: "audio", updatedAt: new Date().toISOString(), phases: [], type: "single" } as any,
      ],
      selectProject: async () => {},
    },
  });
  assert(!switchAmbiguous.ok, "-s proj with ambiguous partial match should fail");
  assert(
    switchAmbiguous.output.startsWith("SYSTEM ERROR: PROJECT SWITCH AMBIGUOUS"),
    "ambiguous match should return canonical SYSTEM ERROR: PROJECT SWITCH AMBIGUOUS"
  );

  // ── -s proj: not-found ────────────────────────────────────────────────────
  const switchNotFound = await executeCommand("-s proj nonexistent", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      getProjects: () => [
        { id: "project-1", title: "Alpha Release", status: "active", template: "audio", updatedAt: new Date().toISOString(), phases: [], type: "single" } as any,
      ],
      selectProject: async () => {},
    },
  });
  assert(!switchNotFound.ok, "-s proj with no match should fail");
  assert(
    switchNotFound.output.startsWith("SYSTEM ERROR: PROJECT SWITCH"),
    "not-found should return canonical SYSTEM ERROR: PROJECT SWITCH"
  );

  // ── -v proj: active marker uses live objective state ──────────────────────
  const listProjects = await executeCommand("-v proj", {
    objectiveState: { ...mockObjectiveState, projectId: "project-1" },
    producerSummary: null,
    actions: {
      getProjects: () => [
        { id: "project-1", title: "Alpha Release", status: "active", template: "audio", updatedAt: new Date().toISOString(), phases: [], type: "single" } as any,
        { id: "project-2", title: "Beta Release", status: "active", template: "audio", updatedAt: new Date().toISOString(), phases: [], type: "single" } as any,
      ],
    },
  });
  assert(listProjects.ok, "-v proj should execute successfully");
  assert(listProjects.output.includes("SYSTEM: PROJECT LIST"), "-v proj should use canonical SYSTEM header");
  assert(listProjects.output.includes(" *"), "-v proj should mark the active project");

  // ── -a proj: create failure returns canonical error ───────────────────────
  const createProjectFail = await executeCommand('-a proj "Test Project" single', {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      createProject: async () => { throw new Error("Duplicate project title"); },
    },
  });
  assert(!createProjectFail.ok, "-a proj should fail when createProject throws");
  assert(
    createProjectFail.output.startsWith("SYSTEM ERROR: PROJECT CREATE"),
    "createProject failure should return canonical SYSTEM ERROR: PROJECT CREATE"
  );
  assert(
    createProjectFail.output.includes("Duplicate project title"),
    "createProject failure should surface the error message"
  );

  const producerSummaryWithDuplicateVaultBlocker = {
    active: [
      {
        projectId: "project-1",
        title: "Test Project",
        template: "audio",
        currentPhase: 2,
        phaseName: "Branding",
        completedTasks: 0,
        totalTasks: 1,
        blockers: ["Missing cover-art"],
        nextAction: "Add cover-art",
        workflowStatus: "blocked" as const,
        updatedAt: new Date().toISOString(),
      },
    ],
    blocked: [],
    next: [],
    counts: { active: 1, blocked: 1, complete: 0 },
    objectiveProjectId: "project-1",
    generatedAt: new Date().toISOString(),
  };

  const enrichedProducer = ProducerEngine.enrichWithVault(producerSummaryWithDuplicateVaultBlocker, {
    "project-1": {
      requiredSubtypes: ["cover-art"],
      availableSubtypes: [],
    },
  });
  assert(
    enrichedProducer.active[0].blockers.length === 1,
    "producer enrichment should collapse duplicate vault blockers to one entry"
  );
  assert(
    enrichedProducer.active[0].blockers[0] === "MISSING REQUIRED VAULT ASSET: cover-art",
    "producer enrichment should emit canonical vault blocker format"
  );

  const mergedDuplicateVaultBlockers = getMergedBlockers(
    {
      ...mockObjectiveState,
      blockers: ["Missing required vault asset: cover-art"],
    },
    {
      ...producerSummaryWithDuplicateVaultBlocker,
      active: [
        {
          ...producerSummaryWithDuplicateVaultBlocker.active[0],
          blockers: ["Missing cover-art"],
        },
      ],
    }
  );
  assert(
    mergedDuplicateVaultBlockers.length === 1,
    "merged blockers should remove canonical and derived duplicate vault entries"
  );
  assert(
    mergedDuplicateVaultBlockers[0] === "MISSING REQUIRED VAULT ASSET: cover-art",
    "merged blockers should prefer the canonical vault blocker format"
  );

  let createdClientName = "";
  const createClient = await executeCommand('-a cli "Acme"', {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    activeWorkspace: { id: "self", type: "self", name: "Personal" },
    clients: [],
    actions: {
      createClient: async (name) => {
        createdClientName = name;
        return { id: "client-1", name, status: "active", createdAt: "now" };
      },
    },
  });
  assert(createClient.ok, "-a cli should execute when createClient is available");
  assert(createdClientName === "acme", "-a cli should forward the normalized client name");

  const listClients = await executeCommand("-v cli", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    activeWorkspace: { id: "client-2", type: "client", name: "Beta" },
    clients: [
      { id: "client-1", name: "Acme", status: "active", createdAt: "now" },
      { id: "client-2", name: "Beta", status: "active", createdAt: "now" },
    ],
    actions: {},
  });
  assert(listClients.ok, "-v cli should execute successfully");
  assert(listClients.output.includes("Beta [active] *"), "-v cli should mark the active client workspace with status");

  let switchedWorkspaceId = "";
  const switchClient = await executeCommand('-s cli "Acme"', {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    activeWorkspace: { id: "self", type: "self", name: "Personal" },
    clients: [
      { id: "client-1", name: "Acme", status: "active", createdAt: "now" },
      { id: "client-2", name: "Beta", status: "active", createdAt: "now" },
    ],
    actions: {
      selectWorkspace: async (ownerId) => {
        switchedWorkspaceId = ownerId;
      },
    },
  });
  assert(switchClient.ok, "-s cli should execute for exact client name match");
  assert(switchedWorkspaceId === "client-1", "-s cli should select the matched client workspace");

  const showWorkspace = await executeCommand("-who", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    activeWorkspace: { id: "client-1", type: "client", name: "Acme" },
    clients: [{ id: "client-1", name: "Acme", status: "active", createdAt: "now" }],
    actions: {},
  });
  assert(showWorkspace.ok, "-who should execute successfully");
  assert(showWorkspace.output.includes("Active Workspace: Acme (client)"), "-who should include the active workspace name and type");

  const workspaceProjectList = await executeCommand("-v proj", {
    objectiveState: { ...mockObjectiveState, projectId: "project-2" },
    producerSummary: null,
    activeWorkspace: { id: "client-1", type: "client", name: "Acme" },
    actions: {
      getProjects: () => [
        { id: "project-1", title: "Personal Release", status: "active", template: "audio", updatedAt: new Date().toISOString(), phases: [], type: "single" } as any,
        { id: "project-2", title: "Client One", status: "active", template: "audio", updatedAt: new Date().toISOString(), phases: [], type: "single", ownerId: "client-1", ownerType: "client" } as any,
        { id: "project-3", title: "Client Two", status: "active", template: "audio", updatedAt: new Date().toISOString(), phases: [], type: "single", ownerId: "client-2", ownerType: "client" } as any,
      ],
    },
  });
  assert(workspaceProjectList.ok, "-v proj should execute for client workspace");
  assert(workspaceProjectList.output.includes("Client One"), "-v proj should include projects in the active workspace");
  assert(!workspaceProjectList.output.includes("Personal Release"), "-v proj should exclude projects outside the active workspace");
  assert(!workspaceProjectList.output.includes("Client Two"), "-v proj should exclude other client workspaces");

  const selfWorkspaceProjectList = await executeCommand("-v proj", {
    objectiveState: { ...mockObjectiveState, projectId: "project-1" },
    producerSummary: null,
    activeWorkspace: { id: "self", type: "self", name: "Personal" },
    actions: {
      getProjects: () => [
        { id: "project-1", title: "Personal Release", status: "active", template: "audio", updatedAt: new Date().toISOString(), phases: [], type: "single" } as any,
        { id: "project-2", title: "Client One", status: "active", template: "audio", updatedAt: new Date().toISOString(), phases: [], type: "single", ownerId: "client-1", ownerType: "client" } as any,
      ],
    },
  });
  assert(selfWorkspaceProjectList.ok, "-v proj should execute for self workspace");
  assert(selfWorkspaceProjectList.output.includes("Personal Release"), "-v proj should treat missing ownerId as self workspace");
  assert(!selfWorkspaceProjectList.output.includes("Client One"), "-v proj should hide client-owned projects in self workspace");

  const switchProjectOutsideWorkspace = await executeCommand('-s proj "Client Two"', {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    activeWorkspace: { id: "client-1", type: "client", name: "Acme" },
    actions: {
      getProjects: () => [
        { id: "project-2", title: "Client One", status: "active", template: "audio", updatedAt: new Date().toISOString(), phases: [], type: "single", ownerId: "client-1", ownerType: "client" } as any,
        { id: "project-3", title: "Client Two", status: "active", template: "audio", updatedAt: new Date().toISOString(), phases: [], type: "single", ownerId: "client-2", ownerType: "client" } as any,
      ],
      selectProject: async () => {},
    },
  });
  assert(!switchProjectOutsideWorkspace.ok, "-s proj should not switch to a project outside the active workspace");
  assert(
    switchProjectOutsideWorkspace.output.startsWith("SYSTEM ERROR: PROJECT SWITCH"),
    "workspace-filtered -s proj should return canonical project switch error for hidden projects"
  );

  const status = await executeCommand("status", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {},
  });
  assert(status.ok, "known command should execute successfully");
  assert(status.output.startsWith("SYSTEM:"), "status output should use canonical system format");

  let createdSessionTitle = "";
  const createSession = await executeCommand('-a ses "Weekly Review"', {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      createSession: async (title) => {
        createdSessionTitle = title;
        return {
          id: "session-1",
          ownerId: "self",
          ownerType: "self",
          projectId: "project-1",
          title,
          createdAt: new Date().toISOString(),
        };
      },
    },
  });
  assert(createSession.ok, "-a ses should execute successfully");
  assert(createdSessionTitle === "weekly review", "-a ses should forward the normalized session title");

  const generatedReport = await executeCommand("-gen rep", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      getCurrentSession: () => ({
        id: "session-1",
        ownerId: "self",
        ownerType: "self",
        projectId: "project-1",
        title: "weekly review",
        createdAt: new Date().toISOString(),
      }),
      generateReportDraft: async () => ({
        id: "report-session-1",
        ownerId: "self",
        ownerType: "self",
        projectId: "project-1",
        projectTitle: "Test Project",
        sessionId: "session-1",
        sessionTitle: "weekly review",
        createdAt: new Date().toISOString(),
        systemState: "blocked",
        currentObjective: "Ship release package",
        tasksToComplete: ["Artwork review"],
        identified: "",
        changedThisSession: [],
        blockersToWatch: ["MISSING REQUIRED VAULT ASSET: cover-art"],
        nextSessionFocus: "",
        systemNote: "",
      }),
    },
  });
  assert(generatedReport.ok, "-gen rep should execute successfully");
  assert(generatedReport.output.includes("REPORT DRAFT GENERATED"), "-gen rep should use canonical success output");

  const generatedReportWithoutSession = await executeCommand("-gen rep", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      getCurrentSession: () => null,
      generateReportDraft: async () => {
        throw new Error("No active session. Create one with -a ses.");
      },
    },
  });
  assert(!generatedReportWithoutSession.ok, "-gen rep should fail without an active session");
  assert(
    generatedReportWithoutSession.output.startsWith("SYSTEM ERROR: NO ACTIVE SESSION"),
    "-gen rep without session should return canonical NO ACTIVE SESSION error"
  );

  const overwrittenDraft = await executeCommand("-gen rep", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      getCurrentSession: () => ({
        id: "session-1",
        ownerId: "self",
        ownerType: "self",
        projectId: "project-1",
        title: "weekly review",
        createdAt: new Date().toISOString(),
      }),
      getCurrentReportDraftState: () => "draft",
      generateReportDraft: async () => ({
        id: "report-session-1",
        ownerId: "self",
        ownerType: "self",
        projectId: "project-1",
        projectTitle: "Test Project",
        sessionId: "session-1",
        sessionTitle: "weekly review",
        createdAt: new Date().toISOString(),
        systemState: "partial",
        currentObjective: "Ship release package",
        tasksToComplete: ["Artwork review"],
        identified: "",
        changedThisSession: [],
        blockersToWatch: [],
        nextSessionFocus: "",
        systemNote: "",
      }),
    },
  });
  assert(overwrittenDraft.ok, "-gen rep should succeed when overwriting a draft");
  assert(overwrittenDraft.output.includes("WARNING: Existing draft overwritten."), "-gen rep should warn when overwriting an existing draft");

  const savedReport = await executeCommand("-save rep", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      getCurrentReportDraft: () => ({
        id: "report-session-1",
        ownerId: "self",
        ownerType: "self",
        projectId: "project-1",
        projectTitle: "Test Project",
        sessionId: "session-1",
        sessionTitle: "weekly review",
        createdAt: new Date().toISOString(),
        systemState: "partial",
        currentObjective: "Ship release package",
        tasksToComplete: ["Artwork review"],
        identified: "",
        changedThisSession: [],
        blockersToWatch: [],
        nextSessionFocus: "",
        systemNote: "",
      }),
      saveReport: async () => ({
        id: "report-session-1",
        ownerId: "self",
        ownerType: "self",
        projectId: "project-1",
        projectTitle: "Test Project",
        sessionId: "session-1",
        sessionTitle: "weekly review",
        createdAt: new Date().toISOString(),
        systemState: "partial",
        currentObjective: "Ship release package",
        tasksToComplete: ["Artwork review"],
        identified: "",
        changedThisSession: [],
        blockersToWatch: [],
        nextSessionFocus: "",
        systemNote: "",
      }),
    },
  });
  assert(savedReport.ok, "-save rep should execute successfully");
  assert(savedReport.output.includes("REPORT SAVED"), "-save rep should use canonical success output");

  const saveWithoutDraft = await executeCommand("-save rep", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      getCurrentReportDraft: () => null,
      saveReport: async () => {
        throw new Error("No active report draft to save");
      },
    },
  });
  assert(!saveWithoutDraft.ok, "-save rep should fail without a draft");
  assert(saveWithoutDraft.output.startsWith("SYSTEM ERROR: REPORT SAVE"), "-save rep without draft should use canonical report save error");

  const listedReports = await executeCommand("-v rep", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      getCurrentReportDraft: () => ({
        id: "report-session-1",
        ownerId: "self",
        ownerType: "self",
        projectId: "project-1",
        projectTitle: "Test Project",
        sessionId: "session-1",
        sessionTitle: "weekly review",
        createdAt: new Date().toISOString(),
        systemState: "partial",
        currentObjective: "Ship release package",
        tasksToComplete: ["Artwork review"],
        identified: "",
        changedThisSession: [],
        blockersToWatch: [],
        nextSessionFocus: "",
        systemNote: "",
      }),
      getCurrentReportDraftState: () => "draft",
      listReports: () => [
        {
          id: "report-session-1",
          ownerId: "self",
          ownerType: "self",
          projectId: "project-1",
          projectTitle: "Test Project",
          sessionId: "session-1",
          sessionTitle: "weekly review",
          createdAt: new Date().toISOString(),
          systemState: "partial" as const,
          currentObjective: "Ship release package",
          tasksToComplete: ["Artwork review"],
          identified: "",
          changedThisSession: [],
          blockersToWatch: [],
          nextSessionFocus: "",
          systemNote: "",
        },
      ],
    },
  });
  assert(listedReports.ok, "-v rep should execute successfully");
  assert(listedReports.output.includes("weekly review"), "-v rep should list report titles for the active context");
  assert(listedReports.output.includes("DRAFT"), "-v rep should show saved vs draft status");

  const exportedReport = await executeCommand("-e rep", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      getCurrentSavedReport: () => ({
        id: "report-session-1",
        ownerId: "self",
        ownerType: "self",
        projectId: "project-1",
        projectTitle: "Test Project",
        sessionId: "session-1",
        sessionTitle: "weekly review",
        createdAt: new Date().toISOString(),
        systemState: "partial",
        currentObjective: "Ship release package",
        tasksToComplete: ["Artwork review"],
        identified: "",
        changedThisSession: [],
        blockersToWatch: [],
        nextSessionFocus: "",
        systemNote: "",
      }),
      exportReport: async () => ({
        message: "Session report exported.",
        filename: "project-1-session-report-session-1.md",
      }),
    },
  });
  assert(exportedReport.ok, "-e rep should execute successfully");
  assert(exportedReport.output.includes("project-1-session-report-session-1.md"), "-e rep should surface the markdown filename");

  const exportWithoutSavedReport = await executeCommand("-e rep", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      getCurrentSavedReport: () => null,
      exportReport: async () => {
        throw new Error("No saved report available for export");
      },
    },
  });
  assert(!exportWithoutSavedReport.ok, "-e rep should fail without a saved report");
  assert(exportWithoutSavedReport.output.startsWith("SYSTEM ERROR: REPORT EXPORT"), "-e rep without saved report should use canonical report export error");

  const action = await executeCommand("action", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {},
  });
  assert(action.ok, "action should execute successfully");
  assert(action.output.includes("SYSTEM: NEXT ACTION"), "action should use resolver-backed next output");
  assert(action.output.includes("Command: -c tas task-1"), "action should expose the resolver command");

  const nextTaskIntent = resolveIntents(mockObjectiveState, null);
  assert(nextTaskIntent.primary.kind === "complete-task", "resolver should prioritize task intent when vault is clear");

  const suggestActive = await executeCommand("suggest", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {},
  });
  assert(suggestActive.ok, "suggest should execute for active state");
  assert(suggestActive.output.includes("SYSTEM: SUGGESTIONS"), "suggest should use canonical SYSTEM output");
  assert(
    suggestActive.output.includes("-c tas task-1"),
    "suggest should provide the resolver-ranked task action"
  );

  const multiProjectSummary = {
    active: [
      {
        projectId: "project-2",
        title: "Mid Priority Project",
        template: "audio",
        currentPhase: 2,
        phaseName: "Branding",
        completedTasks: 0,
        totalTasks: 2,
        blockers: [],
        nextAction: "Complete phase tasks",
        workflowStatus: "active" as const,
        updatedAt: new Date().toISOString(),
      },
      {
        projectId: "project-3",
        title: "Low Priority Project",
        template: "audio",
        currentPhase: 3,
        phaseName: "Release",
        completedTasks: 2,
        totalTasks: 2,
        blockers: [],
        nextAction: "Review status",
        workflowStatus: "active" as const,
        updatedAt: new Date().toISOString(),
      },
    ],
    blocked: [
      {
        projectId: "project-1",
        title: "High Priority Blocked",
        template: "audio",
        currentPhase: 1,
        phaseName: "Production",
        completedTasks: 0,
        totalTasks: 3,
        blockers: ["MISSING REQUIRED VAULT ASSET: cover-art", "MISSING REQUIRED VAULT ASSET: metadata"],
        nextAction: "Add required vault assets",
        workflowStatus: "blocked" as const,
        updatedAt: new Date().toISOString(),
      },
    ],
    next: [
      {
        projectId: "project-2",
        title: "Mid Priority Project",
        template: "audio",
        currentPhase: 2,
        phaseName: "Branding",
        completedTasks: 0,
        totalTasks: 2,
        blockers: [],
        nextAction: "Complete phase tasks",
        workflowStatus: "active" as const,
        updatedAt: new Date().toISOString(),
      },
    ],
    counts: { active: 2, blocked: 1, complete: 0 },
    objectiveProjectId: "project-2",
    generatedAt: new Date().toISOString(),
  };

  const priorityResolution = resolveProjectPriority(multiProjectSummary);
  assert(priorityResolution.rankedProjects.length === 3, "priority resolution should rank all discovered projects");
  assert(priorityResolution.focusProjectId === "project-1", "priority resolution should select blocked project as system focus");
  assert(priorityResolution.rankedProjects[0].projectId === "project-1", "blocked project should rank first");
  assert(priorityResolution.rankedProjects[1].projectId === "project-2", "project with incomplete tasks should rank above completed project");

  const suggestFocusSwitch = await executeCommand("suggest", {
    objectiveState: {
      ...mockObjectiveState,
      projectId: "project-2",
      projectTitle: "Mid Priority Project",
      currentPhase: 2,
      phaseName: "Branding",
      tasks: [
        {
          id: "task-7",
          label: "Finish copy",
          completed: false,
          required: true,
        },
      ],
      completedTasks: 0,
      totalTasks: 1,
      blockers: [],
      canProceed: false,
      nextAction: "Complete finish copy",
    },
    producerSummary: multiProjectSummary,
    actions: {
      getProjects: () => [
        {
          id: "project-1",
          userId: "u-1",
          title: "High Priority Blocked",
          type: "music",
          template: "audio",
          currentPhase: 1,
          phases: [
            {
              phaseNumber: 1,
              phaseName: "Production",
              tasks: [
                { id: "task-a", label: "Gather stems", completed: false },
                { id: "task-b", label: "Approve mix", completed: false },
              ],
            },
            { phaseNumber: 2, phaseName: "Branding", tasks: [] },
            { phaseNumber: 3, phaseName: "Release", tasks: [] },
          ],
          status: "active",
          folderPath: "/tmp/project-1",
          rootFolder: "project-1",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          ownerId: "self",
          ownerType: "self",
        },
      ],
    },
  });
  assert(suggestFocusSwitch.ok, "suggest should execute for multi-project focus state");
  assert(
    suggestFocusSwitch.output.includes("Focus Project: High Priority Blocked (project-1)"),
    "suggest should identify the resolver focus project"
  );
  assert(
    suggestFocusSwitch.output.includes("-s proj project-1 -> -o arc"),
    "suggest should prefix focus action with project switch when focus differs from active objective"
  );

  const blockedState: ObjectiveState = {
    ...mockObjectiveState,
    status: "blocked",
    blockers: ["Missing required vault asset: cover-art"],
    nextAction: "Add COVER ART to Vault",
  };

  const blockedProducerSummary = {
    active: [],
    blocked: [
      {
        projectId: "project-1",
        title: "Test Project",
        template: "audio",
        currentPhase: 2,
        phaseName: "Branding",
        completedTasks: 0,
        totalTasks: 1,
        blockers: ["Missing required vault asset: cover-art"],
        nextAction: "Add COVER ART to Vault",
        workflowStatus: "blocked" as const,
        updatedAt: new Date().toISOString(),
      },
    ],
    next: [],
    counts: { active: 0, blocked: 1, complete: 0 },
    objectiveProjectId: "project-1",
    generatedAt: new Date().toISOString(),
  };

  const blockedIntent = resolveIntents(blockedState, blockedProducerSummary);
  assert(blockedIntent.primary.kind === "missing-vault", "resolver should prioritize missing vault intent first");

  const blockedActionTarget = resolveProducerActionTarget(blockedState, blockedProducerSummary);
  assert(blockedActionTarget.kind === "blocked", "producer action target should prioritize blocked state first");
  assert(blockedActionTarget.command === "-o arc", "blocked producer action target should map to vault command");

  const nextBlocked = await executeCommand("next", {
    objectiveState: blockedState,
    producerSummary: blockedProducerSummary,
    actions: {},
  });
  assert(nextBlocked.ok, "next should execute for blocked state");
  assert(nextBlocked.output.includes("Command: -o arc"), "blocked next should resolve to the vault action first");

  const suggestBlocked = await executeCommand("suggest", {
    objectiveState: {
      ...blockedState,
    },
    producerSummary: blockedProducerSummary,
    actions: {},
  });
  assert(suggestBlocked.ok, "suggest should execute for blocked state");
  assert(
    suggestBlocked.output.includes("-o arc"),
    "blocked suggestions should include the resolver-ranked vault action"
  );
  assert(
    !suggestBlocked.output.includes("-c tas task-1"),
    "task intent should not appear before vault requirements are satisfied"
  );

  const unavailableCreateArtifact = await executeCommand("-c spl", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {},
  });
  assert(!unavailableCreateArtifact.ok, "create artifact should fail safely when flow is unavailable");
  assert(
    unavailableCreateArtifact.output.startsWith("SYSTEM ERROR:"),
    "artifact unavailability should use canonical SYSTEM ERROR prefix"
  );
  assert(
    unavailableCreateArtifact.output.includes("SYSTEM UNAVAILABLE"),
    "unavailable artifact flow should use canonical unavailable output"
  );

  const blockedExportArtifact = await executeCommand("-e spl", {
    objectiveState: {
      ...blockedState,
    },
    producerSummary: blockedProducerSummary,
    actions: {},
  });
  assert(!blockedExportArtifact.ok, "blocked export should refuse execution");
  assert(
    blockedExportArtifact.output.includes("EXPORT BLOCKED"),
    "blocked export should return canonical blocked reason"
  );

  let exportedTarget = "";
  const successfulExport = await executeCommand("-e reg", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      exportArtifact: async (target) => {
        exportedTarget = target;
        return { message: `Exported ${target}` };
      },
    },
  });
  assert(successfulExport.ok, "wired export flow should execute");
  assert(exportedTarget === "registration-file", "artifact target resolution should be correct");

  const missing = await executeCommand("what's missing", {
    objectiveState: {
      ...mockObjectiveState,
      blockers: ["Missing required vault asset: cover-art"],
    },
    producerSummary: {
      active: [
        {
          projectId: "project-1",
          title: "Test Project",
          template: "audio",
          currentPhase: 2,
          phaseName: "Branding",
          completedTasks: 0,
          totalTasks: 1,
          blockers: ["Missing required vault asset: cover-art"],
          nextAction: "Add COVER ART to Vault",
          workflowStatus: "blocked",
          updatedAt: new Date().toISOString(),
        },
      ],
      blocked: [],
      next: [],
      counts: { active: 1, blocked: 1, complete: 0 },
      objectiveProjectId: "project-1",
      generatedAt: new Date().toISOString(),
    },
    actions: {},
  });
  assert(missing.ok, "what's missing should execute");
  assert(missing.output.includes("TASK REQUIREMENTS:"), "missing should include task requirements section");
  assert(missing.output.includes("VAULT REQUIREMENTS:"), "missing should include vault requirements section");
  assert(
    missing.output.match(/MISSING REQUIRED VAULT ASSET: cover-art/g)?.length === 1,
    "what's missing should show each vault blocker exactly once"
  );

  const whyBlockedUnique = await executeCommand("why blocked", {
    objectiveState: {
      ...mockObjectiveState,
      blockers: ["Missing required vault asset: cover-art"],
    },
    producerSummary: {
      ...blockedProducerSummary,
      active: [
        {
          ...blockedProducerSummary.blocked[0],
          blockers: ["Missing cover-art"],
        },
      ],
      blocked: [],
    },
    actions: {},
  });
  assert(!whyBlockedUnique.ok, "why blocked should remain blocked when blockers exist");
  assert(
    whyBlockedUnique.output.match(/MISSING REQUIRED VAULT ASSET: cover-art/g)?.length === 1,
    "why blocked should list the canonical vault blocker only once"
  );

  const doIt = await executeCommand("do it", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      toggleTask: async () => {
        toggleInvoked = true;
      },
    },
  });
  assert(doIt.ok, "do it should execute safely when a task is available");
  assert(toggleInvoked, "do it should route mutation via context action");

  const phaseAdvanceState: ObjectiveState = {
    ...mockObjectiveState,
    currentPhase: 2,
    tasks: [
      {
        id: "task-1",
        label: "Artwork review",
        completed: true,
        required: true,
      },
    ],
    completedTasks: 1,
    totalTasks: 1,
    blockers: [],
    canProceed: true,
    nextAction: "Advance to Phase 3: Release",
  };
  const phaseIntent = resolveIntents(phaseAdvanceState, null);
  assert(phaseIntent.primary.kind === "advance-phase", "phase advance intent should appear only after tasks and requirements are complete");

  const taskActionTarget = resolveProducerActionTarget(mockObjectiveState, null);
  assert(taskActionTarget.kind === "task", "producer action target should prioritize incomplete task actions");
  assert(taskActionTarget.command === "-c tas task-1", "task action target should map to task completion command");

  const readyActionTarget = resolveProducerActionTarget(phaseAdvanceState, null);
  assert(readyActionTarget.kind === "advance", "producer action target should map ready state to advance action");
  assert(readyActionTarget.command === "do it", "ready producer action target should map to do it command");

  let advancedProjectId = "";
  const nextAdvance = await executeCommand("next", {
    objectiveState: phaseAdvanceState,
    producerSummary: null,
    actions: {},
  });
  assert(nextAdvance.ok, "next should execute for phase-advance state");
  assert(nextAdvance.output.includes("Command: do it"), "next should resolve to phase advancement when requirements are complete");

  const doAdvance = await executeCommand("do it", {
    objectiveState: phaseAdvanceState,
    producerSummary: null,
    actions: {
      advancePhase: async (projectId) => {
        advancedProjectId = projectId;
      },
    },
  });
  assert(doAdvance.ok, "do it should advance phase when that is the resolved intent");
  assert(advancedProjectId === "project-1", "do it should route phase advancement via context action");

  const focusedViews: string[] = [];
  const openOwn = await executeCommand("-o own", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      focusView: (target) => focusedViews.push(target),
    },
  });
  assert(openOwn.ok, "-o own should execute");
  assert(focusedViews[0] === "projects", "-o own should route to projects view");

  const openTerm = await executeCommand("-o term", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      focusView: (target) => focusedViews.push(target),
    },
  });
  assert(openTerm.ok, "-o term should execute");
  assert(focusedViews.includes("terminal"), "-o term should route to terminal view");

  const taskList = await executeCommand("-t", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {},
  });
  assert(taskList.ok, "-t should execute");
  assert(taskList.output.includes("task-1"), "-t should include task id");

  let completedTaskId = "";
  let createdTaskLabel = "";
  let deletedTaskId = "";
  const completeTask = await executeCommand("-c tas task-1", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      toggleTask: async (_projectId, request) => {
        completedTaskId = request.taskId;
      },
    },
  });
  assert(completeTask.ok, "-c tas should execute");
  assert(completedTaskId === "task-1", "-c tas should resolve by explicit task id");

  const addTask = await executeCommand('-a tas "New task"', {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      createTask: async (_projectId, request) => {
        createdTaskLabel = request.label;
      },
    },
  });
  assert(addTask.ok, "-a tas should execute when create action is available");
  assert(createdTaskLabel === "new task", "-a tas should forward parsed label");

  const deleteTask = await executeCommand("-d tas task-1", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      deleteTask: async (_projectId, request) => {
        deletedTaskId = request.taskId;
      },
    },
  });
  assert(deleteTask.ok, "-d tas should execute when delete action is available");
  assert(deletedTaskId === "task-1", "-d tas should resolve task-id and forward delete request");

  // ── Auto Mode Validation ──────────────────────────────────────────────────
  const autoSafeState = { ...mockObjectiveState, tasks: [{ id: "task-1", label: "Task", completed: false, required: true }] };
  const autoSafeDecision = resolveAutoExecutionDecision(autoSafeState, null);
  assert(
    autoSafeDecision.command === "-c tas task-1",
    "auto mode executes next safe action"
  );
  assert(!autoSafeDecision.shouldStop, "auto mode executes next safe action without stopping");

  const autoBlockedState = { ...mockObjectiveState, blockers: ["MISSING REQUIRED VAULT ASSET: cover-art"] };
  const autoBlockedDecision = resolveAutoExecutionDecision(autoBlockedState, null);
  assert(
    autoBlockedDecision.shouldStop,
    "auto mode stops on blocker"
  );
  assert(
    autoBlockedDecision.stopReason === "BLOCKER_REQUIRES_INPUT",
    "auto mode stops on blocker with correct reason"
  );

  assert(
    !isSafeAutoCommand("export bundle", false) && !isSafeAutoCommand("delete project", false),
    "auto mode does not execute invalid commands"
  );

  // ── Auto Observability Validation ─────────────────────────────────────────
  const mockAutoLog = [
    { command: "-c tas task-1", projectId: "project-1", timestamp: "2026-04-22T23:41:06Z", success: true }
  ];

  const autoLogCmd = await executeCommand("auto log", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      getAutoLog: () => mockAutoLog,
    },
  });
  assert(autoLogCmd.ok, "auto log command should execute");
  assert(autoLogCmd.output.includes("SYSTEM: AUTO LOG"), "auto log should include canonical header");
  assert(autoLogCmd.output.includes("-c tas task-1"), "auto log should contain log entries");

  const autoStatusCmd = await executeCommand("auto status", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      getAutoMode: () => true,
      getAutoLog: () => mockAutoLog,
      getAutoStopReason: () => "manual intervention required",
    },
  });
  assert(autoStatusCmd.ok, "auto status command should execute");
  assert(autoStatusCmd.output.includes("ACTIVE"), "auto status should show ON/OFF");
  assert(autoStatusCmd.output.includes("manual intervention required"), "auto status should include stop reason");
  assert(autoStatusCmd.output.includes("-c tas task-1"), "auto status should include last action");

  let stepExecuted = false;
  const autoStepCmd = await executeCommand("auto step", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      runAutoStep: async () => {
        stepExecuted = true;
        return {
          executed: true,
          command: "-o arc",
          projectId: "project-1",
          success: true,
          stopReason: null,
          message: "Action executed successfully.",
        };
      },
    },
  });
  assert(autoStepCmd.ok, "auto step command should execute");
  assert(stepExecuted, "auto step should trigger runAutoStep action");
  assert(autoStepCmd.output.includes("YES"), "auto step should report execution");
  assert(autoStepCmd.output.includes("-o arc"), "auto step should report command executed");

  // ── Approval Mode Validation ──────────────────────────────────────────────
  let approvalModeEnabled: boolean = false;
  const approvalOnCmd = await executeCommand("approval on", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      setApprovalMode: (enabled: boolean) => { approvalModeEnabled = enabled; },
    },
  });
  assert(approvalOnCmd.ok, "approval on command should execute");
  assert(approvalModeEnabled, "approval on should enable approval mode");

  let approveCalled: boolean = false;
  const approveCmd = await executeCommand("approve", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      getPendingAutoAction: () => ({ command: "-c tas task-1", projectId: "project-1", workspaceId: "self", timestamp: "now", reason: "test" }),
      approvePendingAction: async () => {
        approveCalled = true;
        return { executed: true, command: "-c tas task-1", projectId: "project-1", success: true, stopReason: null, message: "OK" };
      },
    },
  });
  assert(approveCmd.ok, "approve command should execute");
  assert(approveCalled, "approve should trigger approvePendingAction");

  let rejectCalled: boolean = false;
  const rejectCmd = await executeCommand("reject", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      getPendingAutoAction: () => ({ command: "-c tas task-1", projectId: "project-1", workspaceId: "self", timestamp: "now", reason: "test" }),
      rejectPendingAction: () => {
        rejectCalled = true;
        return { ok: true, output: "Rejected", effect: "none" };
      },
    },
  });
  assert(rejectCmd.ok, "reject command should execute");
  assert(rejectCalled, "reject should trigger rejectPendingAction");

  // ── Cross-Workspace Leakage Validation ────────────────────────────────────
  const mockProjects: Project[] = [
    { id: "p1", ownerId: "self", title: "Personal Project", status: "active", createdAt: "", updatedAt: "", phase: "1" } as any,
    { id: "p2", ownerId: "client-abc", title: "Client Project", status: "active", createdAt: "", updatedAt: "", phase: "1" } as any,
  ];
  
  const mockSummary: ProducerSummary = {
    counts: { active: 1, blocked: 1, complete: 0 },
    objectiveProjectId: null,
    generatedAt: "",
    active: [{ projectId: "p1", title: "Personal", taskCount: 0 } as any],
    blocked: [{ projectId: "p2", title: "Client", taskCount: 0 } as any],
    next: [],
  };

  const mockSessions: Session[] = [
    { id: "s1", ownerId: "self", projectId: "p1", title: "Personal Session", createdAt: "", events: [] } as any,
    { id: "s2", ownerId: "client-abc", projectId: "p2", title: "Client Session", createdAt: "", events: [] } as any,
  ];

  const mockReports: SessionReport[] = [
    { id: "r1", ownerId: "self", projectId: "p1", sessionId: "s1", sessionTitle: "Personal Session", createdAt: "", systemState: "ready", currentObjective: "", tasksToComplete: [], blockersToWatch: [], changedThisSession: [], identified: "", nextSessionFocus: "", systemNote: "" } as any,
    { id: "r2", ownerId: "client-abc", projectId: "p2", sessionId: "s2", sessionTitle: "Client Session", createdAt: "", systemState: "ready", currentObjective: "", tasksToComplete: [], blockersToWatch: [], changedThisSession: [], identified: "", nextSessionFocus: "", systemNote: "" } as any,
  ];

  // Test "self" workspace
  const selfProjects = getProjectsByWorkspace(mockProjects, "self");
  assert(selfProjects.length === 1 && selfProjects[0].id === "p1", "Self workspace should only return personal projects");

  const selfSummary = getProducerSummaryByWorkspace(mockSummary, mockProjects, "self");
  assert(selfSummary !== null, "Self summary should not be null");
  assert(selfSummary!.active.length === 1 && selfSummary!.active[0].projectId === "p1", "Self summary active should have p1");
  assert(selfSummary!.blocked.length === 0, "Self summary blocked should be empty (p2 is client-abc)");

  const selfSessions = getSessionsByWorkspace(mockSessions, "self");
  assert(selfSessions.length === 1 && selfSessions[0].id === "s1", "Self workspace should only return personal sessions");

  const selfReports = getReportsByWorkspace(mockReports, "self");
  assert(selfReports.length === 1 && selfReports[0].id === "r1", "Self workspace should only return personal reports");

  // Test "client-abc" workspace
  const clientProjects = getProjectsByWorkspace(mockProjects, "client-abc");
  assert(clientProjects.length === 1 && clientProjects[0].id === "p2", "Client workspace should only return client projects");

  const clientSummary = getProducerSummaryByWorkspace(mockSummary, mockProjects, "client-abc");
  assert(clientSummary !== null, "Client summary should not be null");
  assert(clientSummary!.active.length === 0, "Client summary active should be empty (p1 is self)");
  assert(clientSummary!.blocked.length === 1 && clientSummary!.blocked[0].projectId === "p2", "Client summary blocked should have p2");

  const clientSessions = getSessionsByWorkspace(mockSessions, "client-abc");
  assert(clientSessions.length === 1 && clientSessions[0].id === "s2", "Client workspace should only return client sessions");

  const clientReports = getReportsByWorkspace(mockReports, "client-abc");
  assert(clientReports.length === 1 && clientReports[0].id === "r2", "Client workspace should only return client reports");

  // ── Client Command Validation ──────────────────────────────────────────────
  let createdClient: any = null;
  const createClientCmd = await executeCommand("-a cli \"Warner Bros\"", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      createClient: async (name: string) => {
        createdClient = { id: "client-1", name, status: "active", createdAt: "now" } as any;
        return createdClient;
      },
    },
  });
  assert(createClientCmd.ok, "-a cli command should execute successfully");
  assert(createdClient?.name === "warner bros", "-a cli should pass the normalized (lowercase) client name");

  const listClientsCmd = await executeCommand("-v cli", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    clients: [
      { id: "client-1", name: "Warner Bros", status: "active", createdAt: "now", notes: "A note" },
    ],
    actions: {
      getActiveWorkspace: () => ({ id: "client-1", name: "Warner Bros", type: "client" }),
      getClients: () => [
        { id: "client-1", name: "Warner Bros", status: "active", createdAt: "now", notes: "A note" },
      ],
    },
  });
  assert(listClientsCmd.ok, "-v cli command should execute successfully");
  assert(listClientsCmd.output.includes("Warner Bros [active] - A note *"), "-v cli output should format client correctly with notes and marker");

  let selectedWorkspaceId = "";
  const selectClientCmd = await executeCommand("-s cli \"warner\"", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    clients: [
      { id: "client-1", name: "Warner Bros", status: "active", createdAt: "now" },
    ],
    actions: {
      getClients: () => [
        { id: "client-1", name: "Warner Bros", status: "active", createdAt: "now" },
      ],
      selectWorkspace: async (id: string) => {
        selectedWorkspaceId = id;
      },
    },
  });
  assert(selectClientCmd.ok, "-s cli command should execute successfully");
  assert(selectedWorkspaceId === "client-1", "-s cli should select matching client id");

  const whoCmd = await executeCommand("-who", {
    objectiveState: mockObjectiveState,
    producerSummary: null,
    actions: {
      getActiveWorkspace: () => ({ id: "client-1", name: "Warner Bros", type: "client" }),
    },
  });
  assert(whoCmd.ok, "-who command should execute successfully");
  assert(whoCmd.output.includes("Active Workspace: Warner Bros (client)"), "-who output should contain explicitly formatted type");
}
