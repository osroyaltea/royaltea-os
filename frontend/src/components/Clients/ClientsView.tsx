/**
 * Clients View — Service Business Edition
 * Client intake form, history log (appointments + products), and management.
 */
import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import type { Client, CreateClientRequest, AddAppointmentRequest, AddProductRequest } from "../../types/client";
import "./ClientsView.css";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:61234";
const API = `${BACKEND_URL}/api/clients`;

type DetailTab = "info" | "appointments" | "products";

export const ClientsView: React.FC = () => {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showIntakeForm, setShowIntakeForm] = useState(false);
  const [activeTab, setActiveTab] = useState<DetailTab>("info");

  // Intake form state
  const [intake, setIntake] = useState<CreateClientRequest>({ name: "", email: "", phone: "", address: "", notes: "", status: "active" });

  // Appointment form state
  const [showApptForm, setShowApptForm] = useState(false);
  const [appt, setAppt] = useState<AddAppointmentRequest>({ date: "", serviceType: "", notes: "", status: "scheduled" });

  // Product form state
  const [showProductForm, setShowProductForm] = useState(false);
  const [product, setProduct] = useState<AddProductRequest>({ productName: "", quantity: 1, unitCost: 0 });

  const fetchClients = useCallback(async () => {
    try {
      const res = await axios.get(API);
      setClients(res.data.clients || []);
    } catch (err) {
      console.error("[ClientsView] fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchClients(); }, [fetchClients]);

  const selectedClient = clients.find(c => c.id === selectedId) || null;

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!intake.name.trim()) return;
    try {
      const res = await axios.post(API, intake);
      setClients(prev => [res.data.client, ...prev]);
      setIntake({ name: "", email: "", phone: "", address: "", notes: "", status: "active" });
      setShowIntakeForm(false);
      setSelectedId(res.data.client.id);
    } catch (err) {
      console.error("[ClientsView] create error:", err);
    }
  };

  const handleUpdateAppointmentStatus = async (apptId: string, status: string) => {
    if (!selectedId) return;
    try {
      const res = await axios.put(`${API}/${selectedId}/appointments/${apptId}`, { status });
      setClients(prev => prev.map(c => c.id === selectedId ? res.data.client : c));
    } catch (err) {
      console.error("[ClientsView] update appointment status error:", err);
    }
  };

  const handleAddAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !appt.date || !appt.serviceType) return;
    try {
      const res = await axios.post(`${API}/${selectedId}/appointments`, appt);
      setClients(prev => prev.map(c => c.id === selectedId ? res.data.client : c));
      setAppt({ date: "", serviceType: "", notes: "", status: "scheduled" });
      setShowApptForm(false);
    } catch (err) {
      console.error("[ClientsView] add appointment error:", err);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !product.productName) return;
    try {
      const res = await axios.post(`${API}/${selectedId}/products`, product);
      setClients(prev => prev.map(c => c.id === selectedId ? res.data.client : c));
      setProduct({ productName: "", quantity: 1, unitCost: 0 });
      setShowProductForm(false);
    } catch (err) {
      console.error("[ClientsView] add product error:", err);
    }
  };

  const formatDate = (d: string) => new Date(d).toLocaleDateString();
  const formatCurrency = (n: number) => `$${n.toFixed(2)}`;

  if (loading) return <div className="clients-view"><div className="empty-state">Loading clients...</div></div>;

  return (
    <div className="clients-view">
      <div className="clients-header">
        <h1 className="clients-title">Guests</h1>
        <button className="clients-add-btn" onClick={() => setShowIntakeForm(v => !v)}>
          {showIntakeForm ? "Cancel" : "+ New Guest"}
        </button>
      </div>

      {/* Intake Form */}
      {showIntakeForm && (
        <form className="client-intake-form" onSubmit={handleCreateClient}>
          <h3>Guest Intake</h3>
          <div className="form-grid">
            <div className="form-field">
              <label>Name *</label>
              <input value={intake.name} onChange={e => setIntake(p => ({ ...p, name: e.target.value }))} required />
            </div>
            <div className="form-field">
              <label>Status</label>
              <select value={intake.status} onChange={e => setIntake(p => ({ ...p, status: e.target.value as any }))}>
                <option value="lead">Lead</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div className="form-field">
              <label>Email</label>
              <input type="email" value={intake.email} onChange={e => setIntake(p => ({ ...p, email: e.target.value }))} />
            </div>
            <div className="form-field">
              <label>Phone</label>
              <input value={intake.phone} onChange={e => setIntake(p => ({ ...p, phone: e.target.value }))} />
            </div>
            <div className="form-field full-width">
              <label>Address</label>
              <input value={intake.address} onChange={e => setIntake(p => ({ ...p, address: e.target.value }))} />
            </div>
            <div className="form-field full-width">
              <label>Notes</label>
              <textarea value={intake.notes} onChange={e => setIntake(p => ({ ...p, notes: e.target.value }))} />
            </div>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn-primary">Save Client</button>
            <button type="button" className="btn-secondary" onClick={() => setShowIntakeForm(false)}>Cancel</button>
          </div>
        </form>
      )}

      {/* Client List */}
      <div className="clients-list">
        {clients.length === 0 && <div className="empty-state">No clients yet. Add your first client above.</div>}
        {clients.map(client => (
          <div
            key={client.id}
            className={`client-card ${selectedId === client.id ? "selected" : ""}`}
            onClick={() => { setSelectedId(client.id); setActiveTab("info"); }}
          >
            <div className="client-card-header">
              <span className="client-name">{client.name}</span>
              <span className={`client-status-badge ${client.status}`}>{client.status}</span>
            </div>
            {client.email && <div className="client-meta">{client.email}</div>}
            {client.phone && <div className="client-meta">{client.phone}</div>}
              <span className="client-stats">
              <span><strong>{client.appointments.length}</strong> sessions</span>
              <span><strong>{client.productsPurchased.length}</strong> essentials</span>
            </span>
          </div>
        ))}
      </div>

      {/* Client Detail Panel */}
      {selectedClient && (
        <div className="client-detail">
          <div className="client-detail-header">
            <span className="client-detail-title">{selectedClient.name}</span>
            <button className="btn-secondary" onClick={() => setSelectedId(null)}>Close</button>
          </div>

          <div className="detail-tabs">
            {(["info", "appointments", "products"] as DetailTab[]).map(tab => (
              <button key={tab} className={`detail-tab ${activeTab === tab ? "active" : ""}`} onClick={() => setActiveTab(tab)}>
                {tab === "info" ? "Info" : tab === "appointments" ? `Sessions (${selectedClient.appointments.length})` : `Essentials (${selectedClient.productsPurchased.length})`}
              </button>
            ))}
          </div>

          {/* Info Tab */}
          {activeTab === "info" && (
            <div>
              <table className="history-table">
                <tbody>
                  {selectedClient.email && <tr><td><strong>Email</strong></td><td>{selectedClient.email}</td></tr>}
                  {selectedClient.phone && <tr><td><strong>Phone</strong></td><td>{selectedClient.phone}</td></tr>}
                  {selectedClient.address && <tr><td><strong>Address</strong></td><td>{selectedClient.address}</td></tr>}
                  {selectedClient.notes && <tr><td><strong>Notes</strong></td><td>{selectedClient.notes}</td></tr>}
                  <tr><td><strong>Client Since</strong></td><td>{formatDate(selectedClient.createdAt)}</td></tr>
                  <tr><td><strong>Status</strong></td><td><span className={`client-status-badge ${selectedClient.status}`}>{selectedClient.status}</span></td></tr>
                </tbody>
              </table>
            </div>
          )}

          {/* Appointments Tab */}
          {activeTab === "appointments" && (
            <div>
              {selectedClient.appointments.length === 0
                ? <div className="empty-state">No appointments yet.</div>
                : (
                  <table className="history-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Service</th>
                        <th>Status</th>
                        <th>Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...selectedClient.appointments].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map(appt => (
                        <tr key={appt._id}>
                          <td>{formatDate(appt.date)}</td>
                          <td>{appt.serviceType}</td>
                          <td>
                            <select
                              className={`status-pill ${appt.status}`}
                              value={appt.status}
                              onChange={e => handleUpdateAppointmentStatus(appt._id, e.target.value)}
                              style={{ cursor: "pointer", fontFamily: "inherit", border: "none" }}
                            >
                              <option value="scheduled">Scheduled</option>
                              <option value="completed">Completed</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                          </td>
                          <td>{appt.notes || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              }

              <button className="btn-primary" style={{ marginTop: 12 }} onClick={() => setShowApptForm(v => !v)}>
                {showApptForm ? "Cancel" : "+ Add Session"}
              </button>

              {showApptForm && (
                <form className="add-record-form" onSubmit={handleAddAppointment}>
                  <h4>New Session</h4>
                  <div className="form-grid">
                    <div className="form-field">
                      <label>Date *</label>
                      <input type="datetime-local" value={appt.date} onChange={e => setAppt(p => ({ ...p, date: e.target.value }))} required />
                    </div>
                    <div className="form-field">
                      <label>Service Type *</label>
                      <input value={appt.serviceType} onChange={e => setAppt(p => ({ ...p, serviceType: e.target.value }))} required />
                    </div>
                    <div className="form-field">
                      <label>Status</label>
                      <select value={appt.status} onChange={e => setAppt(p => ({ ...p, status: e.target.value as any }))}>
                        <option value="scheduled">Scheduled</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                    <div className="form-field">
                      <label>Notes</label>
                      <input value={appt.notes} onChange={e => setAppt(p => ({ ...p, notes: e.target.value }))} />
                    </div>
                  </div>
                  <div className="form-actions">
                    <button type="submit" className="btn-primary">Save</button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Products Tab */}
          {activeTab === "products" && (
            <div>
              {selectedClient.productsPurchased.length === 0
                ? <div className="empty-state">No products purchased yet.</div>
                : (
                  <table className="history-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Qty</th>
                        <th>Unit Cost</th>
                        <th>Total</th>
                        <th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...selectedClient.productsPurchased].sort((a, b) => new Date(b.purchasedAt).getTime() - new Date(a.purchasedAt).getTime()).map(p => (
                        <tr key={p._id}>
                          <td>{p.productName}</td>
                          <td>{p.quantity}</td>
                          <td>{formatCurrency(p.unitCost)}</td>
                          <td>{formatCurrency(p.quantity * p.unitCost)}</td>
                          <td>{formatDate(p.purchasedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              }

              <button className="btn-primary" style={{ marginTop: 12 }} onClick={() => setShowProductForm(v => !v)}>
                {showProductForm ? "Cancel" : "+ Add Essential"}
              </button>

              {showProductForm && (
                <form className="add-record-form" onSubmit={handleAddProduct}>
                  <h4>Essential Purchased</h4>
                  <div className="form-grid">
                    <div className="form-field">
                      <label>Product Name *</label>
                      <input value={product.productName} onChange={e => setProduct(p => ({ ...p, productName: e.target.value }))} required />
                    </div>
                    <div className="form-field">
                      <label>Quantity</label>
                      <input type="number" min={1} value={product.quantity} onChange={e => setProduct(p => ({ ...p, quantity: Number(e.target.value) }))} />
                    </div>
                    <div className="form-field">
                      <label>Unit Cost ($)</label>
                      <input type="number" min={0} step="0.01" value={product.unitCost} onChange={e => setProduct(p => ({ ...p, unitCost: Number(e.target.value) }))} />
                    </div>
                  </div>
                  <div className="form-actions">
                    <button type="submit" className="btn-primary">Save</button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
