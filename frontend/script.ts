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

const runTest = (label: string, required: string[], items: {subtype: string}[]) => {
  console.log(`\n${label}`);
  const res = ObjectiveEngine.deriveFromProjectWithVault(project, required, items);
  console.log("Objective:", res.objective);
  console.log("NextAction:", res.nextAction);
  console.log("Status:", res.status);
  consoTest("C  consoTessing final-audio", ["final-audio", "lyrics-doc"], [{ subtype: "lyrics-doc" }]);
runTest("Case b) All present", ["final-audio", "lyrics-doc"], ru subtype: "lyrics-doc" }, { subtype: "final-audio" }]);
runTest("Case c) MissirunTest("Case c) Miver-art"], []);

console.log("\n--- TESTS FINISHED ---");
