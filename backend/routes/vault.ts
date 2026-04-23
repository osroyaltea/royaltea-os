import express from "express";
import { Project } from "../shared/models/mongoose/Project";
import { VaultItem } from "../shared/models/mongoose/VaultItem";
import { isValidCategorySubtype } from "../lib/vaultSchema";

const router = express.Router();

function toId(doc: any) {
  if (!doc) return doc;
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  if (obj._id) {
    obj.id = obj._id.toString();
  }
  return obj;
}

const optionalAuth = async (req: any, _res: any, next: any) => {
  if (req.user && req.user.claims && req.user.claims.sub) {
    return next();
  }

  req.user = { claims: { sub: "000000000000000000000001" } };
  return next();
};

router.use(optionalAuth);

router.post("/", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const { projectId, category, subtype, name, description, source, url, tags } = req.body;

    if (!projectId || !category || !subtype || !name) {
      return res.status(400).json({ message: "projectId, category, subtype, and name are required" });
    }

    if (!isValidCategorySubtype(category, subtype)) {
      return res.status(400).json({ message: "Invalid category/subtype combination" });
    }

    const project = await Project.findById(projectId);
    if (!project || project.userId.toString() !== userId) {
      return res.status(404).json({ message: "Project not found" });
    }

    const vaultItem = await VaultItem.create({
      projectId,
      category,
      subtype,
      name,
      description: description || "",
      source: source || "",
      url: url || "",
      tags: Array.isArray(tags) ? tags : [],
    });

    res.json({ item: toId(vaultItem) });
  } catch (error) {
    console.error("Failed to create vault item:", error);
    res.status(500).json({ message: "Failed to create vault item" });
  }
});

router.get("/:projectId", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const { projectId } = req.params;

    const project = await Project.findById(projectId);
    if (!project || project.userId.toString() !== userId) {
      return res.status(404).json({ message: "Project not found" });
    }

    const items = await VaultItem.find({ projectId }).sort({ updatedAt: -1, createdAt: -1 });
    res.json({ items: items.map(toId) });
  } catch (error) {
    console.error("Failed to fetch vault items:", error);
    res.status(500).json({ message: "Failed to fetch vault items" });
  }
});

router.patch("/:id", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const existing = await VaultItem.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: "Vault item not found" });
    }

    const project = await Project.findById(existing.projectId);
    if (!project || project.userId.toString() !== userId) {
      return res.status(404).json({ message: "Project not found" });
    }

    const { category, subtype, name, description, source, url, tags } = req.body;
    const nextCategory = category !== undefined ? category : existing.category;
    const nextSubtype = subtype !== undefined ? subtype : existing.subtype;

    if (!isValidCategorySubtype(nextCategory, nextSubtype)) {
      return res.status(400).json({ message: "Invalid category/subtype combination" });
    }

    const updated = await VaultItem.findByIdAndUpdate(
      req.params.id,
      {
        category: nextCategory,
        subtype: nextSubtype,
        name: name !== undefined ? name : existing.name,
        description: description !== undefined ? description : existing.description,
        source: source !== undefined ? source : existing.source,
        url: url !== undefined ? url : existing.url,
        tags: Array.isArray(tags) ? tags : existing.tags,
        updatedAt: new Date(),
      },
      { new: true, runValidators: true },
    );

    res.json({ item: toId(updated) });
  } catch (error) {
    console.error("Failed to update vault item:", error);
    res.status(500).json({ message: "Failed to update vault item" });
  }
});

router.delete("/:id", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const existing = await VaultItem.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: "Vault item not found" });
    }

    const project = await Project.findById(existing.projectId);
    if (!project || project.userId.toString() !== userId) {
      return res.status(404).json({ message: "Project not found" });
    }

    await VaultItem.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (error) {
    console.error("Failed to delete vault item:", error);
    res.status(500).json({ message: "Failed to delete vault item" });
  }
});

export default router;
