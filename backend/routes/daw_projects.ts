import express from 'express';
import { DawProject } from '../shared/models/mongoose/DawProject';
import { isAuthenticated } from '../integrations/auth';

const router = express.Router();
router.use(isAuthenticated);

function toId(doc: any) {
    if (!doc) return doc;
    const obj = doc.toObject ? doc.toObject() : { ...doc };
    if (obj._id) obj.id = obj._id.toString();
    return obj;
}

// ── GET /api/daw-projects — list all user's DAW projects (meta only, no state) ──
router.get('/', async (req: any, res) => {
    try {
        const userId = req.user.claims.sub;
        const projects = await DawProject.find({ userId })
            .select('-state') // omit the large state blob in list view
            .sort({ updatedAt: -1 });
        res.json({ projects: projects.map(toId) });
    } catch (err) {
        console.error('[daw-projects] list error:', err);
        res.status(500).json({ message: 'Failed to list projects' });
    }
});

// ── GET /api/daw-projects/:id — get full project with state ──────────────────
router.get('/:id', async (req: any, res) => {
    try {
        const userId = req.user.claims.sub;
        const project = await DawProject.findById(req.params.id);
        if (!project || project.userId !== userId) {
            return res.status(404).json({ message: 'Project not found' });
        }
        const obj = toId(project);
        res.json({ meta: obj, state: obj.state || {} });
    } catch (err) {
        console.error('[daw-projects] get error:', err);
        res.status(500).json({ message: 'Failed to get project' });
    }
});

// ── POST /api/daw-projects — create new cloud project ───────────────────────
router.post('/', async (req: any, res) => {
    try {
        const userId = req.user.claims.sub;
        const { name, bpm, instruments, color, state } = req.body;
        const project = await DawProject.create({
            userId,
            name: name || 'UNTITLED',
            bpm: bpm || 120,
            instruments: instruments || [],
            color: color || '#e8d5b7',
            state: state || {},
        });
        res.json({ project: toId(project) });
    } catch (err) {
        console.error('[daw-projects] create error:', err);
        res.status(500).json({ message: 'Failed to create project' });
    }
});

// ── PUT /api/daw-projects/:id — overwrite project state ─────────────────────
router.put('/:id', async (req: any, res) => {
    try {
        const userId = req.user.claims.sub;
        const existing = await DawProject.findById(req.params.id);
        if (!existing || existing.userId !== userId) {
            return res.status(404).json({ message: 'Project not found' });
        }
        const { name, bpm, instruments, color, state } = req.body;
        const updated = await DawProject.findByIdAndUpdate(
            req.params.id,
            {
                name: name ?? existing.name,
                bpm: bpm ?? existing.bpm,
                instruments: instruments ?? existing.instruments,
                color: color ?? existing.color,
                state: state ?? existing.state,
            },
            { new: true }
        );
        res.json({ project: toId(updated) });
    } catch (err) {
        console.error('[daw-projects] update error:', err);
        res.status(500).json({ message: 'Failed to update project' });
    }
});

// ── PATCH /api/daw-projects/:id/rename ──────────────────────────────────────
router.patch('/:id/rename', async (req: any, res) => {
    try {
        const userId = req.user.claims.sub;
        const existing = await DawProject.findById(req.params.id);
        if (!existing || existing.userId !== userId) {
            return res.status(404).json({ message: 'Project not found' });
        }
        await DawProject.findByIdAndUpdate(req.params.id, { name: req.body.name });
        res.json({ success: true });
    } catch (err) {
        console.error('[daw-projects] rename error:', err);
        res.status(500).json({ message: 'Failed to rename project' });
    }
});

// ── DELETE /api/daw-projects/all ─────────────────────────────────────────────
router.delete('/all', async (req: any, res) => {
    try {
        const userId = req.user.claims.sub;
        await DawProject.deleteMany({ userId });
        res.json({ success: true });
    } catch (err) {
        console.error('[daw-projects] delete all error:', err);
        res.status(500).json({ message: 'Failed to delete all projects' });
    }
});

// ── DELETE /api/daw-projects/:id ─────────────────────────────────────────────
router.delete('/:id', async (req: any, res) => {
    try {
        const userId = req.user.claims.sub;
        const existing = await DawProject.findById(req.params.id);
        if (!existing || existing.userId !== userId) {
            return res.status(404).json({ message: 'Project not found' });
        }
        await DawProject.findByIdAndDelete(req.params.id);
        res.json({ success: true });
    } catch (err) {
        console.error('[daw-projects] delete error:', err);
        res.status(500).json({ message: 'Failed to delete project' });
    }
});

export default router;
