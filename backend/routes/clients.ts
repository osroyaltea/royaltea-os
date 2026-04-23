/**
 * Client Management Routes
 * Handles client intake, history log, appointments, and product purchases.
 */
import express from "express";
import { Client } from "../shared/models/mongoose/Client";

const router = express.Router();

// Optional auth — mirrors projects route pattern for MVP dev compatibility
const optionalAuth = async (req: any, res: any, next: any) => {
  if (req.user && req.user.claims && req.user.claims.sub) return next();
  req.user = { claims: { sub: "000000000000000000000001" } };
  return next();
};

router.use(optionalAuth);

function toId(doc: any) {
  if (!doc) return doc;
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  if (obj._id) obj.id = obj._id.toString();
  return obj;
}

// ── List all clients ──────────────────────────────────────────────
router.get("/", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const clients = await Client.find({ userId }).sort({ createdAt: -1 });
    res.json({ clients: clients.map(toId) });
  } catch (err) {
    console.error("[clients] list error:", err);
    res.status(500).json({ message: "Failed to list clients" });
  }
});

// ── Create client (intake form) ───────────────────────────────────
router.post("/", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const { name, email, phone, address, notes, status } = req.body;
    if (!name?.trim()) return res.status(400).json({ message: "Client name is required" });

    const client = await Client.create({
      userId,
      name: name.trim(),
      email: email || null,
      phone: phone || null,
      address: address || null,
      notes: notes || null,
      status: status || "active",
    });
    res.status(201).json({ client: toId(client) });
  } catch (err) {
    console.error("[clients] create error:", err);
    res.status(500).json({ message: "Failed to create client" });
  }
});

// ── Get single client ─────────────────────────────────────────────
router.get("/:id", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const client = await Client.findOne({ _id: req.params.id, userId });
    if (!client) return res.status(404).json({ message: "Client not found" });
    res.json({ client: toId(client) });
  } catch (err) {
    console.error("[clients] get error:", err);
    res.status(500).json({ message: "Failed to get client" });
  }
});

// ── Update client ─────────────────────────────────────────────────
router.put("/:id", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const { name, email, phone, address, notes, status } = req.body;
    const client = await Client.findOneAndUpdate(
      { _id: req.params.id, userId },
      { name, email, phone, address, notes, status },
      { new: true, runValidators: true }
    );
    if (!client) return res.status(404).json({ message: "Client not found" });
    res.json({ client: toId(client) });
  } catch (err) {
    console.error("[clients] update error:", err);
    res.status(500).json({ message: "Failed to update client" });
  }
});

// ── Delete client ─────────────────────────────────────────────────
router.delete("/:id", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const client = await Client.findOneAndDelete({ _id: req.params.id, userId });
    if (!client) return res.status(404).json({ message: "Client not found" });
    res.json({ success: true });
  } catch (err) {
    console.error("[clients] delete error:", err);
    res.status(500).json({ message: "Failed to delete client" });
  }
});

// ── Add appointment ───────────────────────────────────────────────
router.post("/:id/appointments", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const { date, serviceType, notes, status } = req.body;
    if (!date || !serviceType) return res.status(400).json({ message: "date and serviceType are required" });

    const client = await Client.findOne({ _id: req.params.id, userId });
    if (!client) return res.status(404).json({ message: "Client not found" });

    client.appointments.push({ date: new Date(date), serviceType, notes, status: status || "scheduled" });
    await client.save();
    res.json({ client: toId(client) });
  } catch (err) {
    console.error("[clients] add appointment error:", err);
    res.status(500).json({ message: "Failed to add appointment" });
  }
});

// ── Update appointment ────────────────────────────────────────────
router.put("/:id/appointments/:apptId", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const client = await Client.findOne({ _id: req.params.id, userId });
    if (!client) return res.status(404).json({ message: "Client not found" });

    const appt = client.appointments.id(req.params.apptId);
    if (!appt) return res.status(404).json({ message: "Appointment not found" });

    const { date, serviceType, notes, status } = req.body;
    if (date) appt.date = new Date(date);
    if (serviceType) appt.serviceType = serviceType;
    if (notes !== undefined) appt.notes = notes;
    if (status) appt.status = status;

    await client.save();
    res.json({ client: toId(client) });
  } catch (err) {
    console.error("[clients] update appointment error:", err);
    res.status(500).json({ message: "Failed to update appointment" });
  }
});

// ── Add product purchase ──────────────────────────────────────────
router.post("/:id/products", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const { productName, quantity, unitCost, purchasedAt } = req.body;
    if (!productName || !quantity || unitCost === undefined) {
      return res.status(400).json({ message: "productName, quantity, and unitCost are required" });
    }

    const client = await Client.findOne({ _id: req.params.id, userId });
    if (!client) return res.status(404).json({ message: "Client not found" });

    client.productsPurchased.push({
      productName,
      quantity: Number(quantity),
      unitCost: Number(unitCost),
      purchasedAt: purchasedAt ? new Date(purchasedAt) : new Date(),
    });
    await client.save();
    res.json({ client: toId(client) });
  } catch (err) {
    console.error("[clients] add product error:", err);
    res.status(500).json({ message: "Failed to add product purchase" });
  }
});

export default router;
