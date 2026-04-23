import { ObjectiveEngine } from "./src/engine/ObjectiveEngine";
import { Project } from "./src/types/project";

const project: Project = {
  id: "test-id",
  userId: "user-id",
  title: "Test Project",
  type: "Audio",
  template: "audio",
  currentPhase: 1,
  phases: [
    {
      phaseNumber: 1,
      phaseName: "Production",
      tasks: [
        { id: "task-1", label: "Task 1", completed: false },
        { id: "task-2", label: "Task 2", completed: true }
      ]
    }
  ],
  status: "active",
  folderPath: "/tmp",
  rootFolder: "/tmp",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

console.log("--- STARTING TESTS ---");

// Test Case A
console.log("\nCase a) requiredSubtypes = ['final-audio', 'lyrics-doc'], vaultItems = [{ subtype: 'lyrics-doc' }]");
const resultA = ObjectiveEngine.deriveFromProjectWithVault(project, ["final-audio", "lyrics-doc"], [{ subtype: "lyrics-doc" }]);
console.log("Objective:", resultA.objective);
console.log("Nextconsole.log("Nextconsole.log);console.log("Nextconsole.log("Nextconsole.log);console.logonsoleconsole.log("Nextconsole.log("Nextconsole.logdioconsole.log("Nextconsole.emconsole.log(pe: 'console.log("Nextcobtconsole.log("Nextcons");
console.log(" = Oconsole.log(" = Ocoveconsole.log(" = Oulconsoject, ["finalconsole.log(" = -doc"]console.log(" = Oconsole.log, { subtype: "final-audio" }]);
console.log("Objective:", resultB.objective);
console.log("NextAction:", resultB.nextAction);
console.log("Status:", resultB.status);

// Test Case C
console.log("\nCase c) requiredSubtypes = ['cover-art'], vaultItems = []");
const resultC = ObjectiveEngine.deriveFromProjectWithVault(project, ["cover-art"], []);
console.log("Objective:", resultC.objective);
console.log("NextAction:", resultC.nextAction);
console.log("Status:", resultC.status);

console.log("\n--- TESTS FINISHED ---");
