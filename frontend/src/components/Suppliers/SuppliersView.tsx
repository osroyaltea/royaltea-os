/**
 * Suppliers View — Service Business Edition
 * Tracks supplier orders, costs, and profit calculations.
 */
import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import type { Supplier, CreateSupplierRequest, AddOrderRequest, OrderItem, ProfitSummary } from "../../types/supplier";
import "./SuppliersView.css";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:61234";
const API = `${BACKEND_URL}/api/suppliers`;

const emptyItem = (): OrderItem => ({ productName: "", quantity: 1, unitCost: 0, sellingPrice: 0 });

export const SuppliersView: React.FC = () => {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [profitSummary, setProfitSummary] = useState<ProfitSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showOrderForm, setShowOrderForm] = useState(false);

  const [form, setForm] = useState<CreateSupplierRequest>({ name: "", contactName: "", email: "", phone: "", website: "", notes: "" });
  const [orderItems, setOrderItems] = useState<OrderItem[]>([emptyItem()]);
  const [orderNotes, setOrderNotes] = useState("");

  const fetchAll = useCallback(async () => {
    try {
      const [suppRes, profitRes] = await Promise.all([
        axios.get(API),
        axios.get(`${API}/summary/profit`),
      ]);
      setSuppliers(suppRes.data.suppliers || []);
      setProfitSummary(profitRes.data);
    } catch (err) {
      console.error("[SuppliersView] fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const selectedSupplier = suppliers.find(s => s.id === selectedId) || null;

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    try {
      const res = await axios.post(API, form);
      setSuppliers(prev => [res.data.supplier, ...prev]);
      setForm({ name: "", contactName: "", email: "", phone: "", website: "", notes: "" });
      setShowForm(false);
      setSelectedId(res.data.supplier.id);
    } catch (err) {
      console.error("[SuppliersView] create error:", err);
    }
  };

  const handleAddOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    const validItems = orderItems.filter(i => i.productName.trim());
    if (validItems.length === 0) return;
    try {
      const payload: AddOrderRequest = { items: validItems, notes: orderNotes };
      const res = await axios.post(`${API}/${selectedId}/orders`, payload);
      setSuppliers(prev => prev.map(s => s.id === selectedId ? res.data.supplier : s));
      setOrderItems([emptyItem()]);
      setOrderNotes("");
      setShowOrderForm(false);
      await fetchAll(); // refresh profit summary
    } catch (err) {
      console.error("[SuppliersView] add order error:", err);
    }
  };

  const updateOrderStatus = async (orderId: string, status: string) => {
    if (!selectedId) return;
    try {
      const res = await axios.put(`${API}/${selectedId}/orders/${orderId}`, { status });
      setSuppliers(prev => prev.map(s => s.id === selectedId ? res.data.supplier : s));
      await fetchAll();
    } catch (err) {
      console.error("[SuppliersView] update order error:", err);
    }
  };

  const updateItem = (index: number, field: keyof OrderItem, value: string | number) => {
    setOrderItems(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  };

  const formatCurrency = (n: number) => `$${n.toFixed(2)}`;
  const formatDate = (d: string) => new Date(d).toLocaleDateString();

  const calcOrderProfit = (items: OrderItem[]) => {
    const cost = items.reduce((s, i) => s + i.quantity * i.unitCost, 0);
    const rev = items.reduce((s, i) => s + i.quantity * i.sellingPrice, 0);
    return { cost, rev, profit: rev - cost };
  };

  const previewTotals = calcOrderProfit(orderItems.filter(i => i.productName.trim()));

  if (loading) return <div className="suppliers-view"><div className="empty-state">Loading suppliers...</div></div>;

  return (
    <div className="suppliers-view">
      <div className="suppliers-header">
        <h1 className="suppliers-title">Suppliers</h1>
        <button className="suppliers-add-btn" onClick={() => setShowForm(v => !v)}>
          {showForm ? "Cancel" : "+ New Supplier"}
        </button>
      </div>

      {/* Profit Summary Bar */}
      {profitSummary && (
        <div className="profit-summary">
          <div className="profit-stat">
            <span className="profit-stat-label">Suppliers</span>
            <span className="profit-stat-value">{profitSummary.supplierCount}</span>
          </div>
          <div className="profit-stat">
            <span className="profit-stat-label">Total Orders</span>
            <span className="profit-stat-value">{profitSummary.totalOrders}</span>
          </div>
          <div className="profit-stat">
            <span className="profit-stat-label">Total Cost</span>
            <span className="profit-stat-value">{formatCurrency(profitSummary.totalCost)}</span>
          </div>
          <div className="profit-stat">
            <span className="profit-stat-label">Total Revenue</span>
            <span className="profit-stat-value">{formatCurrency(profitSummary.totalRevenue)}</span>
          </div>
          <div className="profit-stat">
            <span className="profit-stat-label">Net Profit</span>
            <span className={`profit-stat-value ${profitSummary.totalProfit >= 0 ? "positive" : "negative"}`}>
              {formatCurrency(profitSummary.totalProfit)}
            </span>
          </div>
        </div>
      )}

      {/* Supplier Form */}
      {showForm && (
        <form className="supplier-form" onSubmit={handleCreateSupplier}>
          <h3>New Supplier</h3>
          <div className="form-grid">
            <div className="form-field">
              <label>Supplier Name *</label>
              <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required />
            </div>
            <div className="form-field">
              <label>Contact Name</label>
              <input value={form.contactName} onChange={e => setForm(p => ({ ...p, contactName: e.target.value }))} />
            </div>
            <div className="form-field">
              <label>Email</label>
              <input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
            </div>
            <div className="form-field">
              <label>Phone</label>
              <input value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} />
            </div>
            <div className="form-field">
              <label>Website</label>
              <input value={form.website} onChange={e => setForm(p => ({ ...p, website: e.target.value }))} />
            </div>
            <div className="form-field">
              <label>Notes</label>
              <input value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} />
            </div>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn-primary">Save Supplier</button>
            <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      )}

      {/* Supplier List */}
      <div className="suppliers-list">
        {suppliers.length === 0 && <div className="empty-state">No suppliers yet. Add your first supplier above.</div>}
        {suppliers.map(supplier => {
          const totalProfit = supplier.orders.filter(o => o.status !== "cancelled").reduce((s, o) => s + o.profit, 0);
          return (
            <div
              key={supplier.id}
              className={`supplier-card ${selectedId === supplier.id ? "selected" : ""}`}
              onClick={() => setSelectedId(supplier.id)}
            >
              <div className="supplier-card-name">{supplier.name}</div>
              {supplier.contactName && <div className="supplier-card-meta">{supplier.contactName}</div>}
              {supplier.email && <div className="supplier-card-meta">{supplier.email}</div>}
              <div className="supplier-card-stats">
                <span><strong>{supplier.orders.length}</strong> orders</span>
                <span className={totalProfit >= 0 ? "profit-positive" : "profit-negative"}>
                  {formatCurrency(totalProfit)} profit
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Supplier Detail */}
      {selectedSupplier && (
        <div className="supplier-detail">
          <div className="supplier-detail-header">
            <span className="supplier-detail-title">{selectedSupplier.name}</span>
            <button className="btn-secondary" onClick={() => setSelectedId(null)}>Close</button>
          </div>

          {/* Orders Table */}
          <h4 style={{ margin: "0 0 12px", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--text-secondary, #8a8f9e)" }}>
            Order History
          </h4>

          {selectedSupplier.orders.length === 0
            ? <div className="empty-state">No orders yet.</div>
            : (
              <table className="orders-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Items</th>
                    <th>Cost</th>
                    <th>Revenue</th>
                    <th>Profit</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {[...selectedSupplier.orders].sort((a, b) => new Date(b.orderedAt).getTime() - new Date(a.orderedAt).getTime()).map(order => (
                    <tr key={order._id}>
                      <td>{formatDate(order.orderedAt)}</td>
                      <td>
                        <ul className="order-items-list">
                          {order.items.map((item, i) => (
                            <li key={i}>{item.productName} × {item.quantity}</li>
                          ))}
                        </ul>
                      </td>
                      <td>{formatCurrency(order.totalCost)}</td>
                      <td>{formatCurrency(order.totalRevenue)}</td>
                      <td className={order.profit >= 0 ? "profit-positive" : "profit-negative"}>
                        {formatCurrency(order.profit)}
                      </td>
                      <td>
                        <select
                          className={`order-status-pill ${order.status}`}
                          value={order.status}
                          onChange={e => updateOrderStatus(order._id, e.target.value)}
                          onClick={e => e.stopPropagation()}
                          style={{ cursor: "pointer", fontFamily: "inherit" }}
                        >
                          <option value="pending">Pending</option>
                          <option value="ordered">Ordered</option>
                          <option value="received">Received</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          }

          <button className="btn-primary" style={{ marginTop: 16 }} onClick={() => setShowOrderForm(v => !v)}>
            {showOrderForm ? "Cancel" : "+ New Order"}
          </button>

          {showOrderForm && (
            <form className="order-form" onSubmit={handleAddOrder}>
              <h4>New Order</h4>

              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr auto", gap: "6px", marginBottom: "6px" }}>
                <span style={{ fontSize: "0.72rem", textTransform: "uppercase", color: "var(--text-secondary, #8a8f9e)" }}>Product</span>
                <span style={{ fontSize: "0.72rem", textTransform: "uppercase", color: "var(--text-secondary, #8a8f9e)" }}>Qty</span>
                <span style={{ fontSize: "0.72rem", textTransform: "uppercase", color: "var(--text-secondary, #8a8f9e)" }}>Cost $</span>
                <span style={{ fontSize: "0.72rem", textTransform: "uppercase", color: "var(--text-secondary, #8a8f9e)" }}>Sell $</span>
                <span />
              </div>

              {orderItems.map((item, i) => (
                <div key={i} className="order-item-row">
                  <input placeholder="Product name" value={item.productName} onChange={e => updateItem(i, "productName", e.target.value)} />
                  <input type="number" min={1} value={item.quantity} onChange={e => updateItem(i, "quantity", Number(e.target.value))} />
                  <input type="number" min={0} step="0.01" value={item.unitCost} onChange={e => updateItem(i, "unitCost", Number(e.target.value))} />
                  <input type="number" min={0} step="0.01" value={item.sellingPrice} onChange={e => updateItem(i, "sellingPrice", Number(e.target.value))} />
                  <button type="button" className="remove-item-btn" onClick={() => setOrderItems(prev => prev.filter((_, idx) => idx !== i))}>✕</button>
                </div>
              ))}

              <button type="button" className="add-item-btn" onClick={() => setOrderItems(prev => [...prev, emptyItem()])}>+ Add Item</button>

              <div className="form-field" style={{ marginBottom: 12 }}>
                <label>Notes</label>
                <input value={orderNotes} onChange={e => setOrderNotes(e.target.value)} />
              </div>

              {orderItems.some(i => i.productName.trim()) && (
                <div style={{ fontSize: "0.82rem", color: "var(--text-secondary, #8a8f9e)", marginBottom: 12 }}>
                  Preview — Cost: <strong>{formatCurrency(previewTotals.cost)}</strong> | Revenue: <strong>{formatCurrency(previewTotals.rev)}</strong> | Profit: <strong className={previewTotals.profit >= 0 ? "profit-positive" : "profit-negative"}>{formatCurrency(previewTotals.profit)}</strong>
                </div>
              )}

              <div className="form-actions">
                <button type="submit" className="btn-primary">Place Order</button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
