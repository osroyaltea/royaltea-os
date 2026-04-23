/**
 * Terminal Component
 * Command-line interface for interacting with ObjectiveState
 */

import React, { useState, useContext, useRef, useEffect } from "react";
import { ProjectContext } from "../../context/ProjectContext";
import { executeCommand } from "../../engine/executeCommand";
import { commandDefinitions } from "../../engine/commandRegistry";
import { getAutocompleteSuggestions } from "../../engine/autocomplete";
import type { AutocompleteSuggestion } from "../../engine/autocomplete";
import type { CommandFocusTarget } from "../../engine/commandTypes";
import "./Terminal.css";

interface TerminalLine {
  type: "command" | "output";
  content: string;
}

const TERMINAL_HISTORY_STORAGE_KEY = "dossier-os.terminal.history";
const TERMINAL_COMMAND_HISTORY_STORAGE_KEY = "dossier-os.terminal.command-history";
const DEFAULT_TERMINAL_HISTORY: TerminalLine[] = [
  {
    type: "output",
    content: "DOSSIER OS Terminal v1.0\nType 'help' for available commands.\n",
  },
];

function readStoredTerminalLines(): TerminalLine[] {
  if (typeof window === "undefined") {
    return DEFAULT_TERMINAL_HISTORY;
  }

  try {
    const raw = window.localStorage.getItem(TERMINAL_HISTORY_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_TERMINAL_HISTORY;
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return DEFAULT_TERMINAL_HISTORY;
    }

    const lines = parsed.filter(
      (item): item is TerminalLine =>
        Boolean(item) &&
        (item.type === "command" || item.type === "output") &&
        typeof item.content === "string"
    );

    return lines.length > 0 ? lines : DEFAULT_TERMINAL_HISTORY;
  } catch {
    return DEFAULT_TERMINAL_HISTORY;
  }
}

function readStoredCommandHistory(): string[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(TERMINAL_COMMAND_HISTORY_STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

interface TerminalProps {
  onFocusCommand?: (target: CommandFocusTarget) => void;
}

export const Terminal: React.FC<TerminalProps> = ({ onFocusCommand }) => {
  const context = useContext(ProjectContext);
  const [input, setInput] = useState("");
  const [commandHistory, setCommandHistory] = useState<string[]>(() => readStoredCommandHistory());
  const [historyCursor, setHistoryCursor] = useState<number | null>(null);
  const [historyDraft, setHistoryDraft] = useState("");
  const [suggestions, setSuggestions] = useState<AutocompleteSuggestion[]>([]);
  const [suggestionCursor, setSuggestionCursor] = useState<number | null>(null);
  const [history, setHistory] = useState<TerminalLine[]>(() => readStoredTerminalLines());
  const inputRef = useRef<HTMLInputElement>(null);
  const historyEndRef = useRef<HTMLDivElement>(null);
  const objectiveStateRef = useRef(context?.objectiveState);
  const producerSummaryRef = useRef(context?.producerSummary ?? null);
  
  useEffect(() => {
    historyEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(TERMINAL_HISTORY_STORAGE_KEY, JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(
      TERMINAL_COMMAND_HISTORY_STORAGE_KEY,
      JSON.stringify(commandHistory)
    );
  }, [commandHistory]);
  
  if (!context) {
    return null;
  }
  
  const {
    objectiveState,
    producerSummary,
    projects,
    activeWorkspace,
    clients,
    currentSession,
    currentReportDraft,
    currentSavedReport,
    currentReportDraftState,
    createSession,
    generateReportDraft,
    updateReportDraft: _updateReportDraft,
    saveReport,
    listReports,
    exportReport,
    autoMode,
    setAutoMode,
    registerTerminalLogger,
    refreshObjectiveState,
    refreshProducerSummary,
    createArtifact,
    exportArtifact,
    createProject,
    selectProject,
    createClient,
    selectWorkspace,
    toggleTask,
    createTask,
    deleteTask,
    advancePhase,
  } = context;

  useEffect(() => {
    objectiveStateRef.current = objectiveState;
  }, [objectiveState]);

  useEffect(() => {
    producerSummaryRef.current = producerSummary;
  }, [producerSummary]);

  useEffect(() => {
    registerTerminalLogger((line) => {
      setHistory((previous) => [...previous, line]);
    });

    return () => {
      registerTerminalLogger(null);
    };
  }, [registerTerminalLogger]);

  const closeSuggestions = () => {
    setSuggestions([]);
    setSuggestionCursor(null);
  };

  const acceptSuggestion = (suggestion: AutocompleteSuggestion) => {
    setInput(suggestion.fillValue);
    closeSuggestions();
    inputRef.current?.focus();
  };

  const handleInputChange = (value: string) => {
    setInput(value);
    if (historyCursor !== null) {
      setHistoryCursor(null);
    }
    const next = getAutocompleteSuggestions(value, commandDefinitions, objectiveState);
    setSuggestions(next);
    setSuggestionCursor(null);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // ── Suggestion navigation (takes priority when list is open) ──
    if (suggestions.length > 0) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeSuggestions();
        return;
      }

      if (event.key === "Tab") {
        event.preventDefault();
        const target = suggestionCursor !== null ? suggestions[suggestionCursor] : suggestions[0];
        if (target) {
          acceptSuggestion(target);
        }
        return;
      }

      if (event.key === "ArrowDown") {
        event.preventDefault();
        setSuggestionCursor((prev) =>
          prev === null ? 0 : (prev + 1) % suggestions.length
        );
        return;
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
        setSuggestionCursor((prev) =>
          prev === null
            ? suggestions.length - 1
            : (prev - 1 + suggestions.length) % suggestions.length
        );
        return;
      }

      if (event.key === "Enter" && suggestionCursor !== null) {
        event.preventDefault();
        acceptSuggestion(suggestions[suggestionCursor]);
        return;
      }
    }

    // ── History navigation (when no suggestion list is open) ──
    if (event.key === "ArrowUp") {
      if (commandHistory.length === 0) return;
      event.preventDefault();

      const nextCursor =
        historyCursor === null
          ? commandHistory.length - 1
          : Math.max(0, historyCursor - 1);

      if (historyCursor === null) {
        setHistoryDraft(input);
      }

      setHistoryCursor(nextCursor);
      setInput(commandHistory[nextCursor]);
      closeSuggestions();
      return;
    }

    if (event.key === "ArrowDown") {
      if (historyCursor === null || commandHistory.length === 0) return;
      event.preventDefault();

      if (historyCursor >= commandHistory.length - 1) {
        setHistoryCursor(null);
        setInput(historyDraft);
        closeSuggestions();
        return;
      }

      const nextCursor = historyCursor + 1;
      setHistoryCursor(nextCursor);
      setInput(commandHistory[nextCursor]);
      closeSuggestions();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const submittedInput = input;
    const cmd = submittedInput.trim();
    if (!cmd) return;

    setCommandHistory((prev) => [...prev, cmd]);
    setHistoryCursor(null);
    setHistoryDraft("");
    closeSuggestions();
    
    // Add command to history
    const newHistory: TerminalLine[] = [
      ...history,
      { type: "command", content: `$ ${cmd}` },
    ];

    const result = await executeCommand(cmd, {
      objectiveState,
      producerSummary,
      activeWorkspace,
      clients,
      actions: {
        refreshObjectiveState,
        refreshProducerSummary,
        getObjectiveState: () => objectiveStateRef.current ?? objectiveState,
        getProducerSummary: () => producerSummaryRef.current ?? producerSummary,
        createArtifact,
        exportArtifact,
        getProjects: () => projects,
        selectProject,
        createProject,
        toggleTask,
        createTask,
        deleteTask,
        advancePhase,
        getActiveWorkspace: () => activeWorkspace,
        getClients: () => clients,
        createClient,
        selectWorkspace,
        createSession,
        generateReportDraft,
        saveReport,
        listReports,
        exportReport,
        getCurrentSession: () => currentSession,
        getCurrentReportDraft: () => currentReportDraft,
        getCurrentSavedReport: () => currentSavedReport,
        getCurrentReportDraftState: () => currentReportDraftState,
        setAutoMode,
        getAutoMode: () => autoMode,
        focusView: onFocusCommand,
      },
    });

    if (result.effect === "clear-history") {
      setHistory([]);
      setInput("");
      setHistoryCursor(null);
      setHistoryDraft("");
      closeSuggestions();
      return;
    }

    const normalizedOutput = result.output.replace(/\s+$/g, "");
    newHistory.push({ type: "output", content: normalizedOutput });
    setHistory(newHistory);

    const shouldPreserveInput = !result.ok;
    if (shouldPreserveInput) {
      setInput(submittedInput);
    } else {
      setInput("");
      closeSuggestions();
    }
  };
  
  return (
    <div className="terminal" onClick={() => inputRef.current?.focus()}>
      <div className="terminal-header">
        <span className="terminal-title">Terminal</span>
        <span className="terminal-status">
          {objectiveState.status.toUpperCase()}
        </span>
      </div>
      <div className="terminal-content">
        {history.map((line, index) => (
          <div
            key={index}
            className={`terminal-line terminal-${line.type}`}
          >
            <pre>{line.content}</pre>
          </div>
        ))}
        <div ref={historyEndRef} />
      </div>
      <form className="terminal-input-form" onSubmit={handleSubmit}>
        <span className="terminal-prompt">$</span>
        <div className="terminal-input-wrap">
          {suggestions.length > 0 && (
            <ul className="terminal-suggestions" role="listbox">
              {suggestions.map((s, index) => (
                <li
                  key={s.alias}
                  role="option"
                  aria-selected={index === suggestionCursor}
                  className={`terminal-suggestion-item${index === suggestionCursor ? " terminal-suggestion-item--active" : ""}`}
                  onMouseDown={(e) => {
                    // Prevent input blur before click registers
                    e.preventDefault();
                    acceptSuggestion(s);
                  }}
                >
                  <span className="terminal-suggestion-alias">{s.alias}</span>
                  <span className="terminal-suggestion-desc">{s.description}</span>
                </li>
              ))}
            </ul>
          )}
          <input
            ref={inputRef}
            type="text"
            className="terminal-input"
            value={input}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Enter command..."
            autoComplete="off"
            autoFocus
          />
        </div>
      </form>
    </div>
  );
};
