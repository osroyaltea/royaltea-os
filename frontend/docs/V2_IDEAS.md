# DOSSIER OS — Ideas for v2+

**Status:** Exploratory only. Nothing here is committed, designed, or prioritized.

---

## 1. UX & Terminal Polish

### Terminal Enhancements
- **Command preview** — show what will execute before Enter
- **Interactive confirmation** for destructive commands (delete project, delete task, etc.)
- **Inline help tooltips** in autocomplete dropdown
- **Command shortcuts** — bind F-keys to common actions (F1=help, F2=next, etc.)
- **Dark/light theme toggle** in terminal settings
- **Syntax highlighting** in command help and catalog output
- **Search/filter history** — arrow-key search through command history

### Better Error Recovery
- **Retry commands** after transient failures (network timeout)
- **Suggestion engine** on unknown commands (e.g., "Did you mean...?")
- **Error context** — show what state triggered the error
- **Rollback proposals** on blocking errors (e.g., "Add [vault item] to unblock")

### Project Workspace Improvements
- **Favorite/pin projects** separately from active
- **Recently used projects** quick-access list
- **Project templates** — pre-populate with common metadata
- **Bulk project operations** (archive, delete multiple)
- **Project cloning** — duplicate with all metadata

---

## 2. Desktop Environment Evolution

### Standalone App
- **Electron wrapper** around React frontend
- **System tray icon** with quick-launch menu
- **Native window chrome** (menu bar, minimize, etc.)
- **Keyboard shortcuts** across OS (global hotkeys)
- **Drag-and-drop** support for files

### File System Integration
- **Watch project folders** on disk
- **Sync metadata** from local files to DOSSIER backend
- **Export to local paths** (not browser download)
- **Open files in external editor** from terminal

### System Notifications
- **Desktop notifications** for long-running operations (export complete, phase advanced)
- **Sound alerts** for blocking events (vault requirement added, export ready)
- **Status badge** with project count / active status

---

## 3. Smarter Automation

### AI-Assisted Workflows
- **Smart next-action** — analyze project history and suggest sequence
- **Auto-metadata fill** — extract ISRC, UPC, etc. from release notes
- **Metadata validation** — flag missing or malformed fields before export
- **Blocker diagnostics** — suggest how to resolve vault requirements faster

### Batch Operations
- **Batch create tasks** from structured input (CSV, paste-delimited)
- **Batch export artifacts** across multiple projects
- **Scheduled exports** — cron-like rules for periodic exports
- **Template workflows** — apply multi-step sequences to new projects

### Learning & Adaptation
- **Command frequency tracking** — rank suggestions by usage
- **Project templates** learned from successful past workflows
- **Phase duration estimation** — predict next phase start time
- **Blocker patterns** — identify common blocking scenarios

---

## 4. Collaboration & Multi-User

### Shared Projects
- **Project sharing** — read/write permissions by user/team
- **Concurrent editing** — multiple users in same project (with conflict resolution)
- **Activity log** — audit trail of who changed what
- **Comments & notes** — annotate tasks, blockers, metadata

### Team Workspaces
- **Team folders** — organize projects by team
- **Role-based access** (admin, editor, viewer)
- **Team notifications** — broadcast blocker alerts, export readiness
- **Delegation** — assign tasks to team members

### Sync Across Sessions
- **Real-time changes** — push updates to all connected clients
- **Offline sync** — queue mutations locally, replay when online
- **Conflict resolution** — merge/rebase strategies for concurrent edits
- **Session history** — replay past states for debugging

---

## 5. Advanced Vault Features

### Vault Asset Management
- **Upload UI** — drag-and-drop files into vault
- **Asset versioning** — track multiple versions of artwork, metadata
- **Asset validation** — check format, size, metadata completeness
- **Auto-tagging** — label assets (artwork, metadata, stems, etc.)
- **Search vault** — find assets by tag, upload date, format

### Smart Requirements
- **Custom requirements** per project/template
- **Soft vs hard blockers** — distinguish optional from mandatory
- **Alternative requirements** — accept any of X options
- **Dynamic requirements** — show/hide based on project state

---

## 6. Reporting & Analytics

### Project Dashboard
- **Project summary** — timeline, phase progress, blockers over time
- **Velocity** — tasks/phase completed per time period
- **Blocker trends** — which blockers recur most often
- **Team metrics** — project count, active projects, completion rate

### Export Readiness Reports
- **Multi-project view** — which projects are export-ready
- **Blocker rollup** — aggregate blockers across team
- **Export forecast** — predict when projects will be ready
- **Risk dashboard** — projects at risk of missing deadlines

---

## 7. Integration Points

### Backend Webhooks
- **Listen to external events** (webhook triggers)
- **React to third-party changes** (e.g., Spotify release published)
- **Push DOSSIER changes** to external systems (CMS, DAM)

### API for Third-Party Tools
- **REST API** to query projects, tasks, objectives
- **Mutation API** to create/update via external tools
- **Real-time WebSocket** for live updates

### Marketplace
- **Plugin system** for extensions
- **Third-party command providers**
- **Template library** shared by community
- **Artifact post-processor plugins** (add watermarks, sign, etc.)

---

## 8. Version Management

### Project Snapshots
- **Checkpoint projects** at phase boundaries
- **Compare snapshots** (what changed between phases?)
- **Rollback capability** to prior snapshot
- **Version tagging** (e.g., "Pre-Release v1.0")

### Artifact Versioning
- **Track artifact versions** per export
- **Compare artifacts** (split-sheet v1 vs v2)
- **Artifact approval flow** (draft → review → approved)

---

## Notes

- No feature here is scheduled or prioritized.
- All are speculative and may never ship.
- Vault asset upload, real-time sync, and multi-user are highest conceptual priority if/when tackled.
- Desktop app would be a major undertaking; prioritize API-first integration instead.
- Keep command pipeline frozen; add features via new commands or metadata fields, not pipeline changes.
