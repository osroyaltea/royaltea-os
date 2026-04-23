/**
 * RoyalTea — Client-Facing Booking Flow
 * Steps: Intake → Service → Date/Time → Products → Confirmation
 * Uses existing /api/clients endpoints. No backend changes.
 */
import React, { useState } from "react";
import axios from "axios";
import {
  SERVICES,
  PRODUCTS,
  BRAND_NAME,
  BRAND_TAGLINE,
  TIME_SLOTS,
} from "./bookingConfig";
import "./BookingFlow.css";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:61234";

type Step = "intake" | "service" | "datetime" | "products" | "confirm" | "done";

interface BookingState {
  // Intake
  name: string;
  email: string;
  phone: string;
  serviceInterest: string;
  notes: string;
  // Service
  serviceId: string;
  // Date/time
  date: string;
  time: string;
  // Products
  selectedProducts: string[];
  // Result
  clientId: string;
}

const STEPS: Step[] = ["intake", "service", "datetime", "products", "confirm", "done"];
const STEP_LABELS = ["Info", "Service", "Date", "Products", "Confirm"];

function ProgressDots({ current }: { current: Step }) {
  const idx = STEPS.indexOf(current);
  return (
    <div className="booking-progress">
      {STEP_LABELS.map((_, i) => (
        <div
          key={i}
          className={`booking-dot ${i < idx ? "done" : i === idx ? "active" : ""}`}
        />
      ))}
    </div>
  );
}

export const BookingFlow: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pre-fill from intake flow URL params
  const urlParams = new URLSearchParams(window.location.search);
  const prefill = {
    name: urlParams.get("name") || "",
    email: urlParams.get("email") || "",
    phone: urlParams.get("phone") || "",
    serviceId: urlParams.get("service") || "",
    clientId: urlParams.get("clientId") || "",
  };

  const [state, setState] = useState<BookingState>({
    name: prefill.name,
    email: prefill.email,
    phone: prefill.phone,
    serviceInterest: prefill.serviceId,
    notes: "",
    serviceId: prefill.serviceId,
    date: "", time: "",
    selectedProducts: [],
    clientId: prefill.clientId,
  });

  // If arriving from intake with data, skip the intake step
  const initialStep: Step = prefill.name && prefill.email ? "service" : "intake";
  const [currentStep, setCurrentStep] = useState<Step>(initialStep);

  const set = (updates: Partial<BookingState>) =>
    setState(prev => ({ ...prev, ...updates }));

  const selectedService = SERVICES.find(s => s.id === state.serviceId);
  const selectedProductObjs = PRODUCTS.filter(p => state.selectedProducts.includes(p.id));
  const productTotal = selectedProductObjs.reduce((sum, p) => sum + p.price, 0);

  const toggleProduct = (id: string) => {
    set({
      selectedProducts: state.selectedProducts.includes(id)
        ? state.selectedProducts.filter(p => p !== id)
        : [...state.selectedProducts, id],
    });
  };

  // Step 1 → create client, then move to service
  const handleIntakeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!state.name.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await axios.post(`${BACKEND_URL}/api/clients`, {
        name: state.name.trim(),
        email: state.email.trim() || undefined,
        phone: state.phone.trim() || undefined,
        notes: state.notes.trim() || undefined,
        status: "lead",
      });
      set({ clientId: res.data.client.id });
      setStep("service");
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to save. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Final submit → create appointment + product purchases
  const handleConfirm = async () => {
    if (!state.clientId || !state.serviceId || !state.date || !state.time) return;
    setLoading(true);
    setError(null);
    try {
      const appointmentDate = new Date(`${state.date}T${to24h(state.time)}`);

      // Create appointment
      await axios.post(`${BACKEND_URL}/api/clients/${state.clientId}/appointments`, {
        date: appointmentDate.toISOString(),
        serviceType: selectedService?.name || state.serviceId,
        notes: state.notes || undefined,
        status: "scheduled",
      });

      // Add any selected products
      for (const product of selectedProductObjs) {
        await axios.post(`${BACKEND_URL}/api/clients/${state.clientId}/products`, {
          productName: product.name,
          quantity: 1,
          unitCost: product.price,
        });
      }

      // Update client status to active
      await axios.put(`${BACKEND_URL}/api/clients/${state.clientId}`, {
        status: "active",
      });

      setStep("done");
    } catch (err: any) {
      setError(err.response?.data?.message || "Booking failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="booking-root">
      <div className="booking-brand">{BRAND_NAME}</div>
      <div className="booking-tagline">{BRAND_TAGLINE}</div>

      <div className="booking-card">
        {step !== "done" && <ProgressDots current={step} />}

        {/* ── Step 1: Intake ── */}
        {step === "intake" && (
          <form onSubmit={handleIntakeSubmit}>
            <div className="booking-step-title">Your Info</div>
            <div className="booking-step-sub">Tell us a little about yourself</div>

            <div className="bf-field">
              <label>Full Name *</label>
              <input
                value={state.name}
                onChange={e => set({ name: e.target.value })}
                placeholder="Jane Smith"
                required
              />
            </div>
            <div className="bf-field">
              <label>Email</label>
              <input
                type="email"
                value={state.email}
                onChange={e => set({ email: e.target.value })}
                placeholder="jane@email.com"
              />
            </div>
            <div className="bf-field">
              <label>Phone</label>
              <input
                value={state.phone}
                onChange={e => set({ phone: e.target.value })}
                placeholder="(555) 000-0000"
              />
            </div>
            <div className="bf-field">
              <label>What brings you in?</label>
              <textarea
                value={state.notes}
                onChange={e => set({ notes: e.target.value })}
                placeholder="Any details, hair goals, references..."
              />
            </div>

            {error && <div className="error-msg">{error}</div>}
            <button type="submit" className="bf-btn bf-btn-primary" disabled={loading}>
              {loading ? "Saving..." : "Continue →"}
            </button>
          </form>
        )}

        {/* ── Step 2: Service Selection ── */}
        {step === "service" && (
          <div>
            <div className="booking-step-title">Choose an Offering</div>
            <div className="booking-step-sub">Select what you'd like done</div>

            <div className="service-grid">
              {SERVICES.map(svc => (
                <button
                  key={svc.id}
                  type="button"
                  className={`service-option ${state.serviceId === svc.id ? "selected" : ""}`}
                  onClick={() => set({ serviceId: svc.id })}
                >
                  <span className="service-option-name">{svc.name}</span>
                  <span className="service-option-price">{svc.price} · {svc.duration}</span>
                </button>
              ))}
            </div>

            {error && <div className="error-msg">{error}</div>}
            <button
              className="bf-btn bf-btn-primary"
              disabled={!state.serviceId}
              onClick={() => setStep("datetime")}
            >
              Continue →
            </button>
            <button className="bf-btn bf-btn-ghost" onClick={() => setStep("intake")}>
              ← Back
            </button>
          </div>
        )}

        {/* ── Step 3: Date & Time ── */}
        {step === "datetime" && (
          <div>
            <div className="booking-step-title">Pick a Date & Time</div>
            <div className="booking-step-sub">Choose when you'd like to come in</div>

            <div className="bf-field">
              <label>Date *</label>
              <input
                type="date"
                value={state.date}
                min={todayStr()}
                onChange={e => set({ date: e.target.value })}
              />
            </div>

            <div className="bf-field">
              <label>Time *</label>
              <select value={state.time} onChange={e => set({ time: e.target.value })}>
                <option value="">Select a time...</option>
                {TIME_SLOTS.map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            {error && <div className="error-msg">{error}</div>}
            <button
              className="bf-btn bf-btn-primary"
              disabled={!state.date || !state.time}
              onClick={() => setStep("products")}
            >
              Continue →
            </button>
            <button className="bf-btn bf-btn-ghost" onClick={() => setStep("service")}>
              ← Back
            </button>
          </div>
        )}

        {/* ── Step 4: Products ── */}
        {step === "products" && (
          <div>
            <div className="booking-step-title">Add Essentials</div>
            <div className="booking-step-sub">Optional — add essentials to your visit</div>

            <div className="product-grid">
              {PRODUCTS.map(p => {
                const selected = state.selectedProducts.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`product-option ${selected ? "selected" : ""}`}
                    onClick={() => toggleProduct(p.id)}
                  >
                    <div>
                      <div className="product-option-name">{p.name}</div>
                      <div className="product-option-price">${p.price.toFixed(2)}</div>
                    </div>
                    {selected && <div className="product-check">✓</div>}
                  </button>
                );
              })}
            </div>

            {productTotal > 0 && (
              <div style={{ fontSize: "0.82rem", color: "#8a8f9e", marginBottom: 12 }}>
                Essentials total: <strong style={{ color: "#C6A56B" }}>${productTotal.toFixed(2)}</strong>
              </div>
            )}

            <button className="bf-btn bf-btn-primary" onClick={() => setStep("confirm")}>
              {state.selectedProducts.length > 0 ? "Continue →" : "Skip →"}
            </button>
            <button className="bf-btn bf-btn-ghost" onClick={() => setStep("datetime")}>
              ← Back
            </button>
          </div>
        )}

        {/* ── Step 5: Confirm ── */}
        {step === "confirm" && (
          <div>
            <div className="booking-step-title">Confirm Reservation</div>
            <div className="booking-step-sub">Review your session details</div>

            <div style={{ marginBottom: 24 }}>
              <div className="confirm-row">
                <span className="confirm-label">Name</span>
                <span className="confirm-value">{state.name}</span>
              </div>
              {state.email && (
                <div className="confirm-row">
                  <span className="confirm-label">Email</span>
                  <span className="confirm-value">{state.email}</span>
                </div>
              )}
              <div className="confirm-row">
                <span className="confirm-label">Offering</span>
                <span className="confirm-value">{selectedService?.name}</span>
              </div>
              <div className="confirm-row">
                <span className="confirm-label">Date</span>
                <span className="confirm-value">{formatDisplayDate(state.date)}</span>
              </div>
              <div className="confirm-row">
                <span className="confirm-label">Time</span>
                <span className="confirm-value">{state.time}</span>
              </div>
              {selectedProductObjs.length > 0 && (
                <div className="confirm-row">
                  <span className="confirm-label">Essentials</span>
                  <span className="confirm-value">
                    {selectedProductObjs.map(p => p.name).join(", ")}
                  </span>
                </div>
              )}
              {state.notes && (
                <div className="confirm-row">
                  <span className="confirm-label">Notes</span>
                  <span className="confirm-value">{state.notes}</span>
                </div>
              )}
            </div>

            {error && <div className="error-msg">{error}</div>}
            <button
              className="bf-btn bf-btn-primary"
              onClick={handleConfirm}
              disabled={loading}
            >
              {loading ? "Reserving..." : "Confirm Reservation"}
            </button>
            <button className="bf-btn bf-btn-ghost" onClick={() => setStep("products")}>
              ← Back
            </button>
          </div>
        )}

        {/* ── Done ── */}
        {step === "done" && (
          <div className="confirm-success">
            <div className="confirm-success-icon">✅</div>
            <div className="confirm-success-title">You're Reserved!</div>
            <div className="confirm-success-sub">
              {state.name}, your {selectedService?.name} session is confirmed for{" "}
              {formatDisplayDate(state.date)} at {state.time}.
            </div>
            {state.email && (
              <div className="confirm-success-sub" style={{ marginTop: 8 }}>
                We'll be in touch at {state.email}.
              </div>
            )}
            <button
              className="bf-btn bf-btn-ghost"
              style={{ marginTop: 28 }}
              onClick={() => {
                setState({
                  name: "", email: "", phone: "", serviceInterest: "", notes: "",
                  serviceId: "", date: "", time: "", selectedProducts: [], clientId: "",
                });
                setStep("intake");
              }}
            >
              Reserve Another
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// ── Helpers ───────────────────────────────────────────────────────

function todayStr() {
  return new Date().toISOString().split("T")[0];
}

function formatDisplayDate(dateStr: string) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-");
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return `${months[parseInt(m) - 1]} ${parseInt(d)}, ${y}`;
}

function to24h(time12: string): string {
  const [time, period] = time12.split(" ");
  let [hours, minutes] = time.split(":").map(Number);
  if (period === "PM" && hours !== 12) hours += 12;
  if (period === "AM" && hours === 12) hours = 0;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:00`;
}
