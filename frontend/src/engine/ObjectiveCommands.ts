/**
 * Objective Command Handler
 * Executes terminal commands that interact with ObjectiveState
 */

import { ObjectiveEngine } from "./ObjectiveEngine";
import type { ObjectiveState } from "../types/objective";

export class ObjectiveCommands {
  /**
   * Execute a terminal command and return response
   */
  static execute(command: string, objectiveState: ObjectiveState): string {
    const cmd = command.trim().toLowerCase();
    
    switch (cmd) {
      case "next":
        return this.handleNext(objectiveState);
      
      case "do it":
      case "do":
        return this.handleDoIt(objectiveState);
      
      case "status":
        return this.handleStatus(objectiveState);
      
      case "show objective":
      case "objective":
        return this.handleShowObjective(objectiveState);
      
      case "what's missing":
      case "whats missing":
      case "missing":
        return this.handleMissing(objectiveState);
      
      case "why blocked":
      case "blocked":
        return this.handleBlocked(objectiveState);
      
      default:
        return `Unknown command: ${command}\n\nAvailable commands:\n  next, do it, status, show objective, what's missing, why blocked`;
    }
  }
  
  /**
   * Handle "next" command - show next action
   */
  private static handleNext(state: ObjectiveState): string {
    return ObjectiveEngine.formatNext(state);
  }
  
  /**
   * Handle "do it" command - execute next action hint
   */
  private static handleDoIt(state: ObjectiveState): string {
    if (state.status === "idle") {
      return "No active objective. Create a new project to begin.";
    }
    
    if (state.status === "complete") {
      return "Current objective is complete. Create a new project or review your work.";
    }
    
    if (state.status === "blocked") {
      return [
        "Cannot proceed - objective is blocked.",
        "",
        "Blockers:",
        ...state.blockers.map(b => `  • ${b}`),
        "",
        `To unblock: ${state.nextAction}`,
        "",
        "Complete the outstanding tasks in the Objective panel, then try again.",
      ].join("\n");
    }
    
    return [
      `✓ Ready to proceed`,
      "",
      `Next action: ${state.nextAction}`,
      "",
      "Switch to the Projects view to advance to the next phase.",
    ].join("\n");
  }
  
  /**
   * Handle "status" command - show full status
   */
  private static handleStatus(state: ObjectiveState): string {
    return ObjectiveEngine.formatStatus(state);
  }
  
  /**
   * Handle "show objective" command - show current objective details
   */
  private static handleShowObjective(state: ObjectiveState): string {
    if (state.status === "idle") {
      return "No active objective.";
    }
    
    const lines = [
      "═══════════════════════════════════════",
      `  CURRENT OBJECTIVE`,
      "═══════════════════════════════════════",
      "",
      `  ${state.objective}`,
      `  ${state.description}`,
      "",
      `  Project: ${state.projectTitle}`,
      `  Phase: ${state.currentPhase} - ${state.phaseName}`,
      `  Status: ${state.status.toUpperCase()}`,
      "",
    ];
    
    if (state.tasks.length > 0) {
      lines.push("  Tasks:");
      state.tasks.forEach((task, index) => {
        const symbol = task.completed ? "✓" : "○";
        lines.push(`    ${index + 1}. ${symbol} ${task.label}`);
      });
      lines.push("");
    }
    
    if (state.blockers.length > 0) {
      lines.push("  Blockers:");
      state.blockers.forEach(b => lines.push(`    • ${b}`));
      lines.push("");
    }
    
    lines.push(`  Next: ${state.nextAction}`);
    lines.push("");
    
    return lines.join("\n");
  }
  
  /**
   * Handle "what's missing" command - show incomplete tasks
   */
  private static handleMissing(state: ObjectiveState): string {
    if (state.status === "idle") {
      return "No active objective. Create a new project to begin.";
    }
    
    const incompleteTasks = state.tasks.filter(t => !t.completed);
    
    if (incompleteTasks.length === 0) {
      return "Nothing is missing. All tasks are complete.";
    }
    
    const lines = [
      `Missing (${incompleteTasks.length} task${incompleteTasks.length > 1 ? 's' : ''}):`,
      "",
    ];
    
    incompleteTasks.forEach((task, index) => {
      lines.push(`  ${index + 1}. ${task.label}`);
    });
    
    lines.push("");
    lines.push(`Complete these tasks in the Objective panel to proceed.`);
    
    return lines.join("\n");
  }
  
  /**
   * Handle "why blocked" command - explain blockers
   */
  private static handleBlocked(state: ObjectiveState): string {
    return ObjectiveEngine.formatBlockers(state);
  }
  
  /**
   * Get list of available commands
   */
  static getAvailableCommands(): string[] {
    return [
      "next",
      "do it",
      "status",
      "show objective",
      "what's missing",
      "why blocked",
    ];
  }
}
