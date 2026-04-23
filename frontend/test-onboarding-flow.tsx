import fs from "node:fs";
import type { Project } from "./src/types/project";
import { ObjectiveEngine } from "./src/engine/ObjectiveEngine";
import { ProducerEngine } from "./src/engine/ProducerEngine";

function pass(message: string) {
  console.log(`  ✅ ${message}`);
}

function fail(message: string, actual?: unknown) {
  console.error(`  ❌ ${message}`, actual !== undefined ? `— got: ${JSON.stringify(actual)}` : "");
  process.exitCode = 1;
}

function makeProject(): Project {
  return {
    id: "project-1",
    userId: "user-1",
    title: "First Project",
    type: "single",
    template: "visual-album",
    currentPhase: 1,
    phases: [
      {
        phaseNumber: 1,
        phaseName: "Production",
        tasks: [
          { id: "va-prod-1", label: "Record and finalize audio", completed: false },
          { id: "va-prod-2", label: "Write lyrics", completed: false },
          { id: "va-prod-3", label: "Define visual concept", completed: false },
          { id: "va-prod-4", label: "Save session/project file", completed: false },
        ],
      },
      {
        phaseNumber: 2,
        phaseName: "Branding",
        tasks: [
          { id: "va-brand-1", label: "Create cover art", completed: false },
          { id: "va-brand-2", label: "Write track description", completed: false },
          { id: "va-brand-3", label: "Prepare metadata", completed: false },
          { id: "va-brand-4", label: "Create thumbnails", completed: false },
        ],
      },
      {
        phaseNumber: 3,
        phaseName: "Release",
        tasks: [
          { id: "va-release-1", label: "Export final video", completed: false },
          { id: "va-release-2", label: "Prepare platform copy", completed: false },
          { id: "va-release-3", label: "Generate rollout clips", completed: false },
          { id: "va-release-4", label: "Submit for release", completed: false },
        ],
      },
    ],
    status: "active",
    description: undefined,
    metadata: {},
    folderPath: "2026/First_Project",
    rootFolder: "2026",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

const projectListPageSource = fs.readFileSync(
  new URL("./src/components/ProjectListPage.tsx", import.meta.url),
  "utf8"
);

const onboardingFlowSource = fs.readFileSync(
  new URL("./src/components/Onboarding/OnboardingFlow.tsx", import.meta.url),
  "utf8"
);

const shellLayoutSource = fs.readFileSync(
  new URL("./src/components/Shell/ShellLayout.tsx", import.meta.url),
  "utf8"
);

console.log("\nTest 1: new user sees onboarding instead of empty project list");
{
  if (projectListPageSource.includes("<OnboardingFlow onCreate={handleCreateProject} />")) {
    pass("ProjectListPage mounts OnboardingFlow when projects are empty");
  } else {
    fail("ProjectListPage does not mount OnboardingFlow in empty branch");
  }

  if (onboardingFlowSource.includes("Initialize System")) pass("renders onboarding title");
  else fail("missing onboarding title");

  if (onboardingFlowSource.includes("Create your first project")) pass("renders onboarding subtitle");
  else fail("missing onboarding subtitle");

  if (!projectListPageSource.includes("No projects yet")) pass("legacy empty-state copy removed from ProjectListPage");
  else fail("legacy empty-state copy still present");
}

console.log("\nTest 2: selecting template creates project correctly");
{
  if (onboardingFlowSource.includes("await onCreate({")) pass("submit calls existing createProject path");
  else fail("submit does not call onCreate");

  if (onboardingFlowSource.includes("template,")) pass("selected template is sent to createProject");
  else fail("template is not forwarded to createProject");

  if (onboardingFlowSource.includes("title: trimmedTitle")) pass("project name is sent to createProject");
  else fail("project name is not forwarded to createProject");
}

console.log("\nTest 3: user lands in project view immediately");
{
  if (shellLayoutSource.includes("projectContext.projects.length === 0 && activeView !== \"projects\"")) {
    pass("ShellLayout redirects first-time users into Projects view");
  } else {
    fail("ShellLayout does not redirect first-time users to Projects view");
  }

  if (
    projectListPageSource.includes("projects.length === 0 ? (") &&
    projectListPageSource.includes("project-list ${isEnteringProjectView ? \"project-list--entering\" : \"\"}")
  ) {
    pass("ProjectListPage swaps onboarding out for project cards with a transition-aware project list");
  } else {
    fail("ProjectListPage does not switch from onboarding to project list");
  }
}

console.log("\nTest 4: objective and producer are immediately non-idle after creation state");
{
  const project = makeProject();
  const objectiveState = ObjectiveEngine.deriveObjective([project]);
  if (objectiveState.status !== "idle") pass(`objective status is ${objectiveState.status}`);
  else fail("objective remained idle after project creation");

  const producerSummary = ProducerEngine.enrichWithVault(
    {
      active: [
        {
          projectId: project.id,
          title: project.title,
          template: project.template,
          currentPhase: project.currentPhase,
          phaseName: project.phases[0].phaseName,
          completedTasks: 0,
          totalTasks: project.phases[0].tasks.length,
          blockers: [],
          nextAction: project.phases[0].tasks[0].label,
          workflowStatus: "active",
          updatedAt: project.updatedAt,
        },
      ],
      blocked: [],
      next: [],
      counts: { active: 1, blocked: 0, complete: 0 },
      objectiveProjectId: project.id,
      generatedAt: new Date().toISOString(),
    },
    {}
  );

  if (producerSummary.active.length === 1) pass("producer summary contains created project immediately");
  else fail("producer summary missing created project", producerSummary);
}

console.log("\n");
