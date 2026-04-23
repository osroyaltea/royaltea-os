import express from "express";
import { Project } from "../shared/models/mongoose/Project";
import { deriveProducerSummary } from "../lib/producer";

const router = express.Router();

const optionalAuth = async (req: any, res: any, next: any) => {
  if (req.user && req.user.claims && req.user.claims.sub) {
    return next();
  }

  console.warn("⚠ Using default dev user (no auth session)");
  req.user = { claims: { sub: "000000000000000000000001" } };
  return next();
};

router.use(optionalAuth);

router.get("/summary", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const projects = await Project.find({ userId }).sort({ updatedAt: -1 });
    const summary = deriveProducerSummary(projects);
    res.json({ summary });
  } catch (error) {
    console.error("Failed to build producer summary:", error);
    res.status(500).json({ message: "Failed to build producer summary" });
  }
});

export default router;