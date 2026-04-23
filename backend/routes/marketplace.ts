import express from "express";
import { Project } from "../shared/models/mongoose/Project";
import { User } from "../shared/models/mongoose/User";
import { isAuthenticated } from "../integrations/auth";

const router = express.Router();

function toId(doc: any) {
    if (!doc) return doc;
    const obj = doc.toObject ? doc.toObject() : { ...doc };
    if (obj._id) {
        obj.id = obj._id.toString();
    }
    return obj;
}

// PUBLIC: Get all marketplace listings
router.get("/", async (_req, res) => {
    try {
        const listings = await Project.find({ isListed: true }).sort({ updatedAt: -1 }).limit(100);

        const enriched = await Promise.all(
            listings.map(async (project) => {
                let ownerName = "Unknown Artist";
                try {
                    const owner = await User.findById(project.userId);
                    if (owner) {
                        ownerName = owner.displayName || owner.email || "Unknown Artist";
                    }
                } catch (_e) { /* skip */ }

                const obj = toId(project);
                return {
                    ...obj,
                    ownerName,
                };
            })
        );

        res.json({ listings: enriched });
    } catch (error) {
        console.error("Failed to fetch marketplace listings:", error);
        res.status(500).json({ message: "Failed to fetch listings" });
    }
});

// PUBLIC: Get a single listing detail
router.get("/:id", async (req, res) => {
    try {
        const project = await Project.findOne({ _id: req.params.id, isListed: true });
        if (!project) {
            return res.status(404).json({ message: "Listing not found" });
        }

        let ownerName = "Unknown Artist";
        try {
            const owner = await User.findById(project.userId);
            if (owner) {
                ownerName = owner.displayName || owner.email || "Unknown Artist";
            }
        } catch (_e) { /* skip */ }

        res.json({ listing: { ...toId(project), ownerName } });
    } catch (error) {
        console.error("Failed to fetch listing:", error);
        res.status(500).json({ message: "Failed to fetch listing" });
    }
});

// AUTHENTICATED: Toggle listing status and set preview URL
router.post("/:id/list", isAuthenticated, async (req: any, res) => {
    try {
        const userId = req.user.claims.sub;
        const project = await Project.findById(req.params.id);

        if (!project || project.userId.toString() !== userId) {
            return res.status(404).json({ message: "Project not found" });
        }

        const { isListed, previewUrl } = req.body;

        const updated = await Project.findByIdAndUpdate(
            req.params.id,
            {
                isListed: Boolean(isListed),
                previewUrl: previewUrl || null,
                updatedAt: new Date(),
            },
            { new: true }
        );

        res.json({ project: toId(updated) });
    } catch (error) {
        console.error("Failed to update listing status:", error);
        res.status(500).json({ message: "Failed to update listing" });
    }
});

export default router;
