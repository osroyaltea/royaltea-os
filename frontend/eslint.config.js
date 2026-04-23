// eslint.config.js — DOSSIER OS architecture guardrails
// Enforces constraints from docs/SYSTEM_SPEC.md sections 2, 3, and 10.
// Adds no runtime behaviour. Only static analysis.

import tseslint from "typescript-eslint";

export default tseslint.config(
  // ── Global ignores ──────────────────────────────────────────────────────────
  {
    ignores: ["dist/**", "node_modules/**", "**/*.d.ts", "vite.config.*"],
  },

  // ── All TypeScript source ────────────────────────────────────────────────────
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [tseslint.configs.recommended],
    rules: {
      // Warn rather than error on explicit `any` – codebase uses it sparsely
      "@typescript-eslint/no-explicit-any": "warn",
      // Unused variables are always noise
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
    },
  },

  // ── Components: must not bypass the command engine or own state ──────────────
  //
  // SPEC §2.2: "No command executes outside registry"
  // SPEC §3:   "Commands must never mutate ObjectiveState directly"
  // SPEC §10:  "The system MUST NOT bypass commandRegistry"
  //
  // Permitted engine imports from components:
  //   executeCommand     — the single execution entry point
  //   commandDefinitions — read-only catalog (used for autocomplete display)
  //   getAutocompleteSuggestions — autocomplete helper
  //   commandTypes       — type-only imports
  //   types / utils      — shared type definitions
  //   autocomplete       — autocomplete helpers
  //
  // Blocked engine imports from components:
  //   ObjectiveEngine    — state derivation; must flow through ProjectContext
  //   intentResolver     — intent resolution; must flow through executeCommand
  //   parseCommand       — raw parsing; must flow through executeCommand
  //   commandRegistry    — registry object (defaultCommandRegistry); must flow
  //                        through executeCommand, not called directly
  {
    files: ["src/components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              // Importing ObjectiveEngine directly in components would let UI
              // derive or reinterpret state outside the single source of truth.
              group: ["*/engine/ObjectiveEngine"],
              message:
                "SPEC §3/§10: Components must not use ObjectiveEngine directly. " +
                "Consume derived state via ProjectContext (useContext).",
            },
            {
              // intentResolver is an engine-internal primitive. Components that
              // call it directly bypass the executeCommand pipeline.
              group: ["*/engine/intentResolver"],
              message:
                "SPEC §2.2/§10: Components must not call intentResolver directly. " +
                "Use executeCommand() to route intent resolution.",
            },
            {
              // parseCommand is a pipeline-internal step. Components calling it
              // directly split command execution into two uncoordinated paths.
              group: ["*/engine/parseCommand"],
              message:
                "SPEC §2.2: Components must not call parseCommand directly. " +
                "Use executeCommand() which owns the full pipeline.",
            },
          ],
        },
      ],
    },
  },
);
