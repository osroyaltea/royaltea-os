# DOSSIER OS

> Creative Operations Operating System  
> **Creator:** LUCTHELEO  
> **Version:** 0.1.0 MVP

A spatial desktop environment for managing creative projects with integrated intelligence, terminal interface, and producer workflow automation.

---

## Project Structure

```
dossier-os/
├── frontend/          # React + Vite UI (port 5173)
├── backend/           # Express API server (port 61234)
├── package.json       # Root workspace config
└── README.md          # This file
```

---

## Quick Start

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Start Development (Both Frontend + Backend)
```bash
npm run dev
```

Or start individually:
```bash
# Frontend only
npm run dev:frontend

# Backend only
npm run dev:backend
```

### 3. Access the App
- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:61234

---

## Environment Configuration

### Frontend (.env)
Located at: `frontend/.env`
```env
VITE_BACKEND_URL=http://localhost:61234
```

### Backend (.env)
Located at: `backend/.env`
```env
# Optional - comment out to run without database
# MONGODB_URI=mongodb://localhost:27017/dossier-dev

SESSION_SECRET=dev-dossier-session-secret-change-in-production
PORT=61234
NODE_ENV=development
```

---

## Development Status

### ✅ Phase 1: Frontend Stabilization
- Shell system operational
- DirectiveEngine, TerminalEngine, SessionManager, WindowEngine verified
- TypeScript compilation clean
- Production build successful

### ✅ Phase 2: Backend Connectivity
- Backend server running on port 61234
- Frontend configured with correct API base URL
- MongoDB connection made optional for MVP
- Bundle operations gracefully deferred

### 🚧 Phase 3: Core Data Models (Next)
- Project schema
- Phase system (3-phase checklist)
- Task tracking
- CRUD operations

---

## Tech Stack

### Frontend
- **Framework:** React 19.x
- **Build Tool:** Vite 8.0.8
- **Language:** TypeScript (strict mode)
- **Styling:** CSS with shell.css spatial system
- **Icons:** Lucide React
- **Animation:** Framer Motion
- **HTTP:** Axios

### Backend
- **Runtime:** Node.js 22.x
- **Framework:** Express 4.x
- **Language:** TypeScript
- **Database:** MongoDB (optional for MVP)
- **Auth:** Passport.js with Google OAuth
- **Session:** Express Session with Cookie Parser

---

## Architecture

### Engine System
- **DirectiveEngine:** System health, blocked reasons, next action computation
- **TerminalEngine:** 40+ command catalog, parser, autocomplete
- **SessionManager:** Project session state, localStorage persistence
- **WindowEngine:** Window lifecycle, z-order, drag/resize

### UI System
- **ShellLayout:** RVR-style spatial desktop wrapper
- **DossierPage:** Primary content surface
- **Components:** Admin, Desktop, Intelligence, Shell, Workspace modules

### API Routes
- `/api/projects` - Project CRUD operations
- `/api/daw-projects` - DAW integration
- `/api/calendar` - Event management
- `/api/creative/notes` - Creative notes
- `/api/auth` - Authentication

---

## Commands

```bash
# Development
npm run dev              # Start both frontend and backend
npm run dev:frontend     # Frontend only
npm run dev:backend      # Backend only

# Build
npm run build            # Build frontend for production

# Production
npm start                # Start backend in production mode
```

---

## Integration Plan

See root documentation:
- [INTEGRATION-PLAN-V2.md](../INTEGRATION-PLAN-V2.md) - Full architectural strategy
- [MVP-CHECKLIST.md](../MVP-CHECKLIST.md) - 10-day task breakdown
- [IMPLEMENTATION-DIRECTIVE.md](../IMPLEMENTATION-DIRECTIVE.md) - Implementation guide
- [PHASE-1-REPORT.md](../PHASE-1-REPORT.md) - Frontend stabilization report
- [PHASE-2-REPORT.md](../PHASE-2-REPORT.md) - Backend connectivity report

---

## Notes

- MongoDB is **optional** for MVP development (backend starts without it)
- Bundle operations are **deferred** for MVP (gracefully handled)
- Frontend runs independently without backend (returns "Unauthorized" for auth-protected routes)
- All configuration centralized in root-level .env files

---

**Status:** MVP Development In Progress  
**Next:** Phase 3 - Core Data Models
