/**
 * Supplier Management Routes
 * Tracks supplier orders, costs, and profit calculations.
 */
import express from "express";
import { Supplier } from "../shared/models/mongoose/Supplier";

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

function calcOrderTotals(items: { quantity: number; unitCost: number; sellingPrice: number }[]) {
  const totalCost = items.reduce((sum, i) => sum + i.quantity * i.unitCost, 0);
  const totalRevenue = items.reduce((sum, i) => sum + i.quantity * i.sellingPrice, 0);
  return { totalCost, totalRevenue, profit: totalRevenue - totalCost };
}

// ── List suppliers ────────────────────────────────────────────────
router.get("/", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const suppliers = await Supplier.find({ userId }).sort({ createdAt: -1 });
    res.json({ suppliers: suppliers.map(toId) });
  } catch (err) {
    console.error("[suppliers] list error:", err);
    res.status(500).json({ message: "Failed to list suppliers" });
  }
});

// ── Create supplier ───────────────────────────────────────────────
router.post("/", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const { name, contactName, email, phone, website, notes } = req.body;
    if (!name?.trim()) return res.status(400).json({ message: "Supplier name is required" });

    const supplier = await Supplier.create({
      userId,
      name: name.trim(),
      contactName: contactName || null,
      email: email || null,
      phone: phone || null,
      website: website || null,
      notes: notes || null,
    });
    res.status(201).json({ supplier: toId(supplier) });
  } catch (err) {
    console.error("[suppliers] create error:", err);
    res.status(500).json({ message: "Failed to create supplier" });
  }
});

// ── Get single supplier ───────────────────────────────────────────
router.get("/:id", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const supplier = await Supplier.findOne({ _id: req.params.id, userId });
    if (!supplier) return res.status(404).json({ message: "Supplier not found" });
    res.json({ supplier: toId(supplier) });
  } catch (err) {
    console.error("[suppliers] get error:", err);
    res.status(500).json({ message: "Failed to get supplier" });
  }
});

// ── Update supplier ───────────────────────────────────────────────
router.put("/:id", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const { name, contactName, email, phone, website, notes } = req.body;
    const supplier = await Supplier.findOneAndUpdate(
      { _id: req.params.id, userId },
      { name, contactName, email, phone, website, notes },
      { new: true, runValidators: true }
    );
    if (!supplier) return res.status(404).json({ message: "Supplier not found" });
    res.json({ supplier: toId(supplier) });
  } catch (err) {
    console.error("[suppliers] update error:", err);
    res.status(500).json({ message: "Failed to update supplier" });
  }
});

// ── Delete supplier ───────────────────────────────────────────────
router.delete("/:id", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const supplier = await Supplier.findOneAndDelete({ _id: req.params.id, userId });
    if (!supplier) return res.status(404).json({ message: "Supplier not found" });
    res.json({ success: true });
  } catch (err) {
    console.error("[suppliers] delete error:", err);
    res.status(500).json({ message: "Failed to delete supplier" });
  }
});

// ── Add order to supplier ─────────────────────────────────────────
router.post("/:id/orders", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const { items, notes, orderedAt } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "items array is required" });
    }

    const supplier = await Supplier.findOne({ _id: req.params.id, userId });
    if (!supplier) return res.status(404).json({ message: "Supplier not found" });

    const { totalCost, totalRevenue, profit } = calcOrderTotals(items);
    supplier.orders.push({
      orderedAt: orderedAt ? new Date(orderedAt) : new Date(),
      status: "pending",
      items,
      totalCost,
      totalRevenue,
      profit,
      notes: notes || "",
    });
    await supplier.save();
    res.json({ supplier: toId(supplier) });
  } catch (err) {
    console.error("[suppliers] add order error:", err);
    res.status(500).json({ message: "Failed to add order" });
  }
});

// ── Update order status ───────────────────────────────────────────
router.put("/:id/orders/:orderId", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const supplier = await Supplier.findOne({ _id: req.params.id, userId });
    if (!supplier) return res.status(404).json({ message: "Supplier not found" });

    const order = supplier.orders.id(req.params.orderId);
    if (!order) return res.status(404).json({ message: "Order not found" });

    const { status, deliveredAt, notes, items } = req.body;
    if (status) order.status = status;
    if (deliveredAt) order.deliveredAt = new Date(deliveredAt);
    if (notes !== undefined) order.notes = notes;
    if (Array.isArray(items) && items.length > 0) {
      order.items = items;
      const totals = calcOrderTotals(items);
      order.totalCost = totals.totalCost;
      order.totalRevenue = totals.totalRevenue;
      order.profit = totals.profit;
    }

    await supplier.save();
    res.json({ supplier: toId(supplier) });
  } catch (err) {
    console.error("[suppliers] update order error:", err);
    res.status(500).json({ message: "Failed to update order" });
  }
});

// ── Profit summary across all suppliers ──────────────────────────
router.get("/summary/profit", async (req: any, res) => {
  try {
    const userId = req.user.claims.sub;
    const suppliers = await Supplier.find({ userId });

    let totalCost = 0;
    let totalRevenue = 0;
    let totalProfit = 0;
    let totalOrders = 0;

    for (const s of suppliers) {
      for (const o of s.orders) {
        if (o.status !== "cancelled") {
          totalCost += o.totalCost;
          totalRevenue += o.totalRevenue;
          totalProfit += o.profit;
          totalOrders++;
        }
      }
    }

    res.json({ totalCost, totalRevenue, totalProfit, totalOrders, supplierCount: suppliers.length });
  } catch (err) {
    console.error("[suppliers] profit summary error:", err);
    res.status(500).json({ message: "Failed to get profit summary" });
  }
});

export default router;
