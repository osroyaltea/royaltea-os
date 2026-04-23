/**
 * Intake Submission Routes — public, no auth required.
 * Creates an intake record and optionally a linked client record.
 */
import express from "express";
import { IntakeSubmission } from "../shared/models/mongoose/IntakeSubmission";
import { Client } from "../shared/models/mongoose/Client";

const router = express.Router();

function toId(doc: any) {
  if (!doc) return doc;
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  if (obj._id) obj.id = obj._id.toString();
  return obj;
}

// POST /api/intake — submit intake form, auto-create client record
router.post("/", async (req: any, res) => {
  try {
    const {
      fullName, email, phone, clientType,
      serviceInterest, hairGoals, hairCondition,
      currentProducts, references, productPreference,
      bookingIntent, notes,
    } = req.body;

    if (!fullName?.trim() || !email?.trim() || !serviceInterest || !hairGoals || !hairCondition) {
      return res.status(400).json({ message: "fullName, email, serviceInterest, hairGoals, and hairCondition are required" });
    }

    // Use a fixed dev userId so records are queryable from the dashboard
    const devUserId = "000000000000000000000001";

    // Create or find existing client by email
    let client = await Client.findOne({ email: email.trim() });
    if (!client) {
      client = await Client.create({
        userId: devUserId,
        name: fullName.trim(),
        email: email.trim(),
        phone: phone || null,
        notes: notes || null,
        status: clientType === "returning" ? "active" : "lead",
      });
    }

    const intake = await IntakeSubmission.create({
      clientId: client._id,
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone || null,
      clientType: clientType || "new",
      serviceInterest,
      hairGoals,
      hairCondition,
      currentProducts: currentProducts || null,
      references: Array.isArray(references) ? references : [],
      productPreference: productPreference || "recommend-first",
      bookingIntent: bookingIntent || "reserve-now",
      notes: notes || null,
    });

    res.status(201).json({
      intake: toId(intake),
      client: toId(client),
    });
  } catch (err) {
    console.error("[intake] submit error:", err);
    res.status(500).json({ message: "Failed to submit intake" });
  }
});

// GET /api/intake — list all (internal use)
router.get("/", async (req: any, res) => {
  try {
    const submissions = await IntakeSubmission.find().sort({ createdAt: -1 }).limit(100);
    res.json({ submissions: submissions.map(toId) });
  } catch (err) {
    res.status(500).json({ message: "Failed to list intake submissions" });
  }
});

export default router;
