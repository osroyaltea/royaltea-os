/**
 * TerminalWindow
 *
 * Floating portal window that wraps the existing Terminal component.
 * State lives inside Terminal itself (uses ProjectContext) — no prop threading needed.
 * Only one <Terminal /> is ever mounted: either inline in ShellLayout or inside this window.
 */

import React from "react";
import ReactDOM from "react-dom";
import { Terminal } from "./Terminal";
import type { CommandFocusTarget } from "../../engine/commandTypes";
import "./TerminalWindow.css";

export interface TerminalWindowProps {
  onClose: () => void;
  onFocusCommand?: (target: CommandFocusTarget) => void;
}

export const TerminalWindow: React.FC<TerminalWindowProps> = ({ onClose, onFocusCommand }) => {
  return ReactDOM.createPortal(
    <div className="terminal-window" role="dialog" aria-label="Terminal Window">
      <div className="terminal-window-chrome">
        <div className="terminal-window-title-bar">
          <div className="terminal-window-dots" aria-hidden="true">
            <span className="terminal-dot terminal-dot--close" onClick={onClose} title="Close terminal window" />
            <span className="terminal-dot terminal-dot--min" />
            <span className="terminal-dot terminal-dot--max" />
          </div>
          <span className="terminal-window-label">DOSSIER OS — Terminal</span>
          <button
            type="button"
            className="terminal-window-close-btn"
            onClick={onClose}
            aria-label="Close terminal window"
          >
            ✕
          </button>
        </div>
        <div className="terminal-window-body">
          <Terminal onFocusCommand={onFocusCommand} />
        </div>
      </div>
    </div>,
    document.body
  );
};
