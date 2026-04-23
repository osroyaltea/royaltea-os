
import express from "express";
import { Project } from "../shared/models/mongoose/Project";
import { isAuthenticated } from "../integrations/auth";
import { getPhaseTemplate, type ProjectTemplate } from "../lib/phases";
import { getPhaseRequirements } from "../lib/phaseRequirements";

const router = express.Router();

function toId(doc: any) {
    if (!doc) return doc;
    const obj = doc.toObject ? doc.toObject() : { ...doc };
    if (obj._id) {
        obj.id = obj._id.toString();
    }
    return obj;
}

// Optional auth middleware for MVP - allows unauthenticated access with default userId
const optionalAuth = async (req: any, res: any, next: any) => {
    // If user is already authenticated, use their ID
    if (req.user && req.user.claims && req.user.claims.sub) {
        return next();
    }
    
    // For MVP: always allow access with default dev userId
    // This works without authentication or MongoDB
    console.warn("⚠ Using default dev user (no auth session)");
    req.user = { claims: { sub: "000000000000000000000001" } };
    return next();
};

router.use(optionalAuth);

router.get("/", async (req: any, res) => {
    try {
        const userId = req.user.claims.sub;
        const { folderId } = req.query;

        const query: any = { userId };
        if (folderId === 'root') {
            query.folderId = null;
        } else if (folderId) {
            query.folderId = folderId;
        }

        const userProjects = await Project.find(query).sort({ createdAt: -1 });
        res.json({ projects: userProjects.map(toId) });
    } catch (error) {
        console.error("Failed to fetch projects:", error);
        res.status(500).json({ message: "Failed to fetch projects" });
    }
});

// Create task in phase (defaults to current phase)
router.post("/:id/phase/task", async (req: any, res) => {
    try {
        const userId = req.user.claims.sub;
        const { label, phaseNumber } = req.body;

        if (!label || typeof label !== "string" || !label.trim()) {
            return res.status(400).json({ message: "label is required" });
        }

        const project = await Project.findById(req.params.id);
        if (!project || project.userId.toString() !== userId) {
            return res.status(404).json({ message: "Project not found" });
        }

        const resolvedPhaseNumber = (phaseNumber ?? project.currentPhase) as 1 | 2 | 3;
        if (![1, 2, 3].includes(resolvedPhaseNumber)) {
            return res.status(400).json({ message: "Invalid phaseNumber. Must be 1, 2, or 3" });
        }

        const phase = project.phases.find(p => p.phaseNumber === resolvedPhaseNumber);
        if (!phase) {
            return res.status(404).json({ message: "Phase not found" });
        }

        const taskIdBase = resolvedPhaseNumber === 1 ? "prod" : resolvedPhaseNumber === 2 ? "brand" : "release";
        const taskId = `${taskIdBase}-custom-${Date.now().toString(36)}`;

        phase.tasks.push({
            id: taskId,
            label: label.trim(),
            completed: false,
            completedAt: undefined,
        });

        // New task means phase cannot be considered complete.
        if (phase.completedAt) {
            phase.completedAt = undefined;
        }

        await project.save();
        res.json({ project: toId(project), taskId, phaseNumber: resolvedPhaseNumber });
    } catch (error) {
        console.error("Failed to create task:", error);
        res.status(500).json({ message: "Failed to create task" });
    }
});

// Delete task from phase (defaults to current phase)
router.delete("/:id/phase/task/:taskId", async (req: any, res) => {
    try {
        const userId = req.user.claims.sub;
        const taskId = req.params.taskId;
        const phaseNumber = req.query.phaseNumber ? Number(req.query.phaseNumber) : undefined;

        if (!taskId) {
            return res.status(400).json({ message: "taskId is required" });
        }

        const project = await Project.findById(req.params.id);
        if (!project || project.userId.toString() !== userId) {
            return res.status(404).json({ message: "Project not found" });
        }

        const resolvedPhaseNumber = (phaseNumber ?? project.currentPhase) as 1 | 2 | 3;
        if (![1, 2, 3].includes(resolvedPhaseNumber)) {
            return res.status(400).json({ message: "Invalid phaseNumber. Must be 1, 2, or 3" });
        }

        const phase = project.phases.find(p => p.phaseNumber === resolvedPhaseNumber);
        if (!phase) {
            return res.status(404).json({ message: "Phase not found" });
        }

        const beforeCount = phase.tasks.length;
        phase.tasks = phase.tasks.filter(t => t.id !== taskId);

        if (phase.tasks.length === beforeCount) {
            return res.status(404).json({ message: "Task not found" });
        }

        const allTasksComplete = phase.tasks.every(t => t.completed);
        if (allTasksComplete && phase.tasks.length > 0 && !phase.completedAt) {
            phase.completedAt = new Date();
        } else if (!allTasksComplete && phase.completedAt) {
            phase.completedAt = undefined;
        }

        await project.save();
        res.json({ project: toId(project), deletedTaskId: taskId, phaseNumber: resolvedPhaseNumber });
    } catch (error) {
        console.error("Failed to delete task:", error);
        res.status(500).json({ message: "Failed to delete task" });
    }
});
router.post("/", async (req: any, res) => {
    try {
        const userId = req.user.claims.sub;
        const { title, template, type, description, metadata, folderId } = req.body;

        if (!title) {
            return res.status(400).json({ message: "Title is required" });
        }

        // Get phases from template (defaults to 'service')
        const projectTemplate = (template as ProjectTemplate) || "service";
        const phases = getPhaseTemplate(projectTemplate);

        // Generate folder structure
        const currentYear = new Date().getFullYear();
        const rootFolder = `${currentYear}`;
        const sanitizedTitle = title.replace(/[^a-zA-Z0-9\s]/g, '').trim().replace(/\s+/g, '_');
        const folderPath = `${rootFolder}/${sanitizedTitle}`;

        const project = await Project.create({
            userId,
            title,
            template: projectTemplate,
            currentPhase: 1,
            phases,
            status: "active",
            type: type || "single",
            description,
            metadata: metadata || {},
            folderPath,
            rootFolder,
            folderId: folderId || null,
        });
        res.json({ project: toId(project) });
    } catch (error) {
        console.error("Failed to create project:", error);
        res.status(500).json({ message: "Failed to create project" });
    }
});

router.get("/:id", async (req: any, res) => {
    try {
        const userId = req.user.claims.sub;
        const project = await Project.findById(req.params.id);
        if (!project || project.userId.toString() !== userId) {
            return res.status(404).json({ message: "Project not found" });
        }
        res.json({ project: toId(project) });
    } catch (error) {
        console.error("Failed to fetch project:", error);
        res.status(500).json({ message: "Failed to fetch project" });
    }
});

router.put("/:id", async (req: any, res) => {
    try {
        const userId = req.user.claims.sub;
        const existing = await Project.findById(req.params.id);
        if (!existing || existing.userId.toString() !== userId) {
            return res.status(404).json({ message: "Project not found" });
        }
        const { title, type, status, description, metadata, monetization, isListed, previewUrl } = req.body;

        const update: any = {
            title: title || existing.title,
            type: type || existing.type,
            status: status || existing.status,
            description: description !== undefined ? description : existing.description,
            metadata: metadata !== undefined ? metadata : existing.metadata,
            updatedAt: new Date(),
        };

        if (monetization !== undefined) update.monetization = monetization;
        if (isListed !== undefined) update.isListed = isListed;
        if (previewUrl !== undefined) update.previewUrl = previewUrl;

        const project = await Project.findByIdAndUpdate(req.params.id, update, { new: true });
        res.json({ project: toId(project) });
    } catch (error) {
        console.error("Failed to update project:", error);
        res.status(500).json({ message: "Failed to update project" });
    }
});

router.delete("/:id", async (req: any, res) => {
    try {
        const userId = req.user.claims.sub;
        const existing = await Project.findById(req.params.id);
        if (!existing || existing.userId.toString() !== userId) {
            return res.status(404).json({ message: "Project not found" });
        }
        await Project.findByIdAndDelete(req.params.id);
        res.json({ success: true });
    } catch (error) {
        console.error("Failed to delete project:", error);
        res.status(500).json({ message: "Failed to delete project" });
    }
});

// Toggle task completion
router.patch("/:id/phase/task", async (req: any, res) => {
    try {
        const userId = req.user.claims.sub;
        const { phaseNumber, taskId, completed } = req.body;

        if (!phaseNumber || !taskId || completed === undefined) {
            return res.status(400).json({ message: "phaseNumber, taskId, and completed are required" });
        }

        const project = await Project.findById(req.params.id);
        if (!project || project.userId.toString() !== userId) {
            return res.status(404).json({ message: "Project not found" });
        }

        // Find the phase and task
        const phase = project.phases.find(p => p.phaseNumber === phaseNumber);
        if (!phase) {
            return res.status(404).json({ message: "Phase not found" });
        }

        const task = phase.tasks.find(t => t.id === taskId);
        if (!task) {
            return res.status(404).json({ message: "Task not found" });
        }

        // Update task
        task.completed = completed;
        task.completedAt = completed ? new Date() : undefined;

        // Check if all tasks in phase are complete
        const allTasksComplete = phase.tasks.every(t => t.completed);
        if (allTasksComplete && !phase.completedAt) {
            phase.completedAt = new Date();
        } else if (!allTasksComplete && phase.completedAt) {
            phase.completedAt = undefined;
        }

        await project.save();
        res.json({ project: toId(project) });
    } catch (error) {
        console.error("Failed to toggle task:", error);
        res.status(500).json({ message: "Failed to toggle task" });
    }
});


// Advance to next phase
router.patch("/:id/phase/advance", async (req: any, res) => {
    try {
        const userId = req.user.claims.sub;

        const project = await Project.findById(req.params.id);
        if (!project || project.userId.toString() !== userId) {
            return res.status(404).json({ message: "Project not found" });
        }

        // Check current phase is complete
        const currentPhase = project.phases.find(p => p.phaseNumber === project.currentPhase);
        if (!currentPhase) {
            return res.status(400).json({ message: "Current phase not found" });
        }

        const allTasksComplete = currentPhase.tasks.every(t => t.completed);
        if (!allTasksComplete) {
            return res.status(400).json({ message: "Cannot advance: current phase tasks are not all complete" });
        }

        if (project.currentPhase < 3) {
            project.currentPhase += 1;
        } else {
            // All phases complete
            project.status = "complete";
        }

        await project.save();
        res.json({ project: toId(project) });
    } catch (error) {
        console.error("Failed to advance phase:", error);
        res.status(500).json({ message: "Failed to advance phase" });
    }
});

// Get phase requirements
router.get("/:id/phase/:phaseNumber/requirements", async (req: any, res) => {
    try {
        const userId = req.user.claims.sub;
        const phaseNumber = parseInt(req.params.phaseNumber, 10) as 1 | 2 | 3;

        // Validate phase number
        if (![1, 2, 3].includes(phaseNumber)) {
            return res.status(400).json({ message: "Invalid phase number. Must be 1, 2, or 3" });
        }

        const project = await Project.findById(req.params.id);
        if (!project || project.userId.toString() !== userId) {
            return res.status(404).json({ message: "Project not found" });
        }

        const requirements = getPhaseRequirements(phaseNumber);
        if (!requirements) {
            return res.status(404).json({ message: "Phase requirements not found" });
        }

        res.json({ requirements });
    } catch (error) {
        console.error("Failed to fetch phase requirements:", error);
        res.status(500).json({ message: "Failed to fetch phase requirements" });
    }
});

// Get requirements for current project phase
router.get("/:id/phase/requirements/current", async (req: any, res) => {
    try {
        const userId = req.user.claims.sub;
        
        const project = await Project.findById(req.params.id);
        if (!project || project.userId.toString() !== userId) {
            return res.status(404).json({ message: "Project not found" });
        }

        const requirements = getPhaseRequirements(project.currentPhase);
        if (!requirements) {
            return res.status(404).json({ message: "Phase requirements not found" });
        }

        res.json({ 
            requirements,
            currentPhase: project.currentPhase,
            phaseName: project.phaseName
        });
    } catch (error) {
        console.error("Failed to fetch current phase requirements:", error);
        res.status(500).json({ message: "Failed to fetch current phase requirements" });
    }
});

export default router;
