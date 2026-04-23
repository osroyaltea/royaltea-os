/**
 * Objective Engine
 * Derives objective state from current project workflow
 */

import { Project, Phase, PhaseTask } from "../types/project";
import { ObjectiveState, ObjectiveTask } from "../types/objective";

type VaultItemRef = {
  subtype?: string;
};

export class ObjectiveEngine {
  /**
   * Derive objective state from current active project
   */
  static deriveObjective(projects: Project[]): ObjectiveState {
    // Find the active project (most recently updated)
    const activeProjects = projects.filter(p => p.status === "active");
    
    if (activeProjects.length === 0) {
      return this.getIdleState();
    }
    
    // Get most recently updated active project
    const currentProject = activeProjects.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    )[0];
    
    return this.deriveFromProject(currentProject);
  }
  
  /**
   * Derive objective from a specific project
   */
  static deriveFromProject(project: Project): ObjectiveState {
    return this.deriveFromProjectWithVault(project, [], []);
  }

  /**
   * Derive objective from project plus vault requirement context
   */
  static deriveFromProjectWithVault(
    project: Project,
    requiredSubtypes: string[],
    vaultItems: VaultItemRef[]
  ): ObjectiveState {
    const currentPhase = project.phases.find(p => p.phaseNumber === project.currentPhase);
    
    if (!currentPhase) {
      return this.getIdleState();
    }
    
    // Check if project is complete
    if (project.status === "complete") {
      return {
        objective: `Project Complete: ${project.title}`,
        description: "All phases and tasks completed",
        projectId: project.id,
        projectTitle: project.title,
        currentPhase: project.currentPhase,
        phaseName: currentPhase.phaseName,
        tasks: [],
        completedTasks: currentPhase.tasks.length,
        totalTasks: currentPhase.tasks.length,
        blockers: [],
        canProceed: true,
        nextAction: "Create a new project or review completed work",
        status: "complete",
      };
    }
    
    // Convert phase tasks to objective tasks
    const objectiveTasks: ObjectiveTask[] = currentPhase.tasks.map(task => ({
      id: task.id,
      label: task.label,
      completed: task.completed,
      required: true,
    }));

    // Vault requirement override: if any required subtype is missing, objective becomes "ADD [SUBTYPE]"
    const availableSubtypes = new Set(
      vaultItems
        .map(item => item.subtype)
        .filter((subtype): subtype is string => Boolean(subtype))
    );
    const missingRequiredSubtypes = requiredSubtypes.filter(
      subtype => !availableSubtypes.has(subtype)
    );

    if (missingRequiredSubtypes.length > 0) {
      const missingSubtype = missingRequiredSubtypes[0];
      const formattedSubtype = this.formatSubtypeForObjective(missingSubtype);

      return {
        objective: `ADD ${formattedSubtype}`,
        description: `Missing required vault asset for ${currentPhase.phaseName}`,
        projectId: project.id,
        projectTitle: project.title,
        currentPhase: project.currentPhase,
        phaseName: currentPhase.phaseName,
        tasks: objectiveTasks,
        completedTasks: objectiveTasks.filter(t => t.completed).length,
        totalTasks: objectiveTasks.length,
        blockers: missingRequiredSubtypes.map(
          subtype => `Missing required vault asset: ${subtype}`
        ),
        canProceed: false,
        nextAction: `Add ${formattedSubtype} to Vault`,
        status: "blocked",
      };
    }
    
    const completedTasks = objectiveTasks.filter(t => t.completed).length;
    const totalTasks = objectiveTasks.length;
    const incompleteTasks = objectiveTasks.filter(t => !t.completed);
    
    // Determine blockers
    const blockers: string[] = [];
    const canProceed = completedTasks === totalTasks;
    
    if (!canProceed) {
      blockers.push(`${incompleteTasks.length} incomplete task${incompleteTasks.length > 1 ? 's' : ''} in ${currentPhase.phaseName}`);
    }
    
    // Determine next action
    let nextAction: string;
    if (incompleteTasks.length > 0) {
      nextAction = incompleteTasks[0].label;
    } else {
      const nextPhase = project.currentPhase < 3 ? project.currentPhase + 1 : null;
      if (nextPhase) {
        const nextPhaseName = project.phases.find(p => p.phaseNumber === nextPhase)?.phaseName;
        nextAction = `Advance to Phase ${nextPhase}: ${nextPhaseName}`;
      } else {
        nextAction = "Mark project as complete";
      }
    }
    
    // Build objective description
    const objective = `Phase ${project.currentPhase}: ${currentPhase.phaseName}`;
    const description = `Complete ${totalTasks - completedTasks} remaining task${totalTasks - completedTasks !== 1 ? 's' : ''} to advance`;
    
    return {
      objective,
      description,
      projectId: project.id,
      projectTitle: project.title,
      currentPhase: project.currentPhase,
      phaseName: currentPhase.phaseName,
      tasks: objectiveTasks,
      completedTasks,
      totalTasks,
      blockers,
      canProceed,
      nextAction,
      status: canProceed ? "active" : "blocked",
    };
  }

  private static formatSubtypeForObjective(subtype: string): string {
    return subtype.replace(/-/g, " ").toUpperCase();
  }
  
  /**
   * Get idle state when no active projects
   */
  private static getIdleState(): ObjectiveState {
    return {
      objective: null,
      description: null,
      projectId: null,
      projectTitle: null,
      currentPhase: null,
      phaseName: null,
      tasks: [],
      completedTasks: 0,
      totalTasks: 0,
      blockers: ["No active project"],
      canProceed: false,
      nextAction: "Create a new project to begin",
      status: "idle",
    };
  }
  
  /**
   * Format objective state for terminal display
   */
  static formatStatus(state: ObjectiveState): string {
    if (state.status === "idle") {
      return [
        "═══════════════════════════════════════",
        "  NO ACTIVE OBJECTIVE",
        "═══════════════════════════════════════",
        "",
        `  Next: ${state.nextAction}`,
        "",
      ].join("\n");
    }
    
    const progress = `[${state.completedTasks}/${state.totalTasks}]`;
    const statusSymbol = state.status === "complete" ? "✓" : state.canProceed ? "→" : "⊗";
    
    return [
      "═══════════════════════════════════════",
      `  ${statusSymbol} ${state.objective}`,
      "═══════════════════════════════════════",
      "",
      `  Project: ${state.projectTitle}`,
      `  Progress: ${progress} ${state.description}`,
      "",
      state.blockers.length > 0 ? `  Blockers: ${state.blockers.join(", ")}` : "",
      `  Next: ${state.nextAction}`,
      "",
    ].filter(Boolean).join("\n");
  }
  
  /**
   * Format task list for terminal display
   */
  static formatTasks(state: ObjectiveState): string {
    if (state.tasks.length === 0) {
      return "No tasks in current objective.";
    }
    
    const lines = [
      `Tasks for ${state.objective}:`,
      "",
    ];
    
    state.tasks.forEach((task, index) => {
      const symbol = task.completed ? "✓" : "○";
      const status = task.completed ? "(done)" : "(todo)";
      lines.push(`  ${index + 1}. ${symbol} ${task.label} ${status}`);
    });
    
    return lines.join("\n");
  }
  
  /**
   * Format blockers for terminal display
   */
  static formatBlockers(state: ObjectiveState): string {
    if (state.blockers.length === 0) {
      return "No blockers. You can proceed.";
    }
    
    const lines = [
      "Current Blockers:",
      "",
    ];
    
    state.blockers.forEach((blocker, index) => {
      lines.push(`  ${index + 1}. ${blocker}`);
    });
    
    lines.push("");
    lines.push(`To unblock: ${state.nextAction}`);
    
    return lines.join("\n");
  }
  
  /**
   * Get next action instruction
   */
  static formatNext(state: ObjectiveState): string {
    if (state.status === "idle") {
      return `No active objective.\n\n${state.nextAction}`;
    }
    
    return [
      `Next Action: ${state.nextAction}`,
      "",
      state.canProceed ? "You can proceed to the next phase." : "Complete outstanding tasks first.",
    ].join("\n");
  }
}
