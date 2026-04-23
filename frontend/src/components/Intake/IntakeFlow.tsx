/**
 * RoyalTea — Chat-Style Intake Flow
 * One question per screen, guided consultation experience.
 */
import React, { useState } from "react";
import axios from "axios";
import "./IntakeFlow.css";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:61234";

// ── Types ─────────────────────────────────────────────────────────

interface IntakeData {
  fullName: string;
  email: string;
  phone: string;
  clientType: "new" | "returning" | "";
  serviceInterest: string;
  hairGoals: string;
  hairCondition: string;
  currentProducts: string;
  references: string[];
  productPreference: "bring-own" | "show-essentials" | "recommend-first" | "";
  bookingIntent: "reserve-now" | "consultation-first" | "";
}

type StepId =
  | "welcome"
  | "name" | "email" | "phone"
  | "client-type" | "service-interest"
  | "hair-goals" | "hair-condition" | "current-products"
  | "references" | "product-preference" | "booking-intent"
  | "review" | "done";

const STEP_ORDER: StepId[] = [
  "welcome",
  "name", "email", "phone",
  "client-type", "service-interest",
  "hair-goals", "hair-condition", "current-products",
  "references", "product-preference", "booking-intent",
  "review", "done",
];

const TOTAL_STEPS = STEP_ORDER.length - 2; // exclude welcome + done from count

// ── Helpers ───────────────────────────────────────────────────────

function stepIndex(id: StepId) { return STEP_ORDER.indexOf(id); }
function progressPct(id: StepId) {
  const idx = stepIndex(id);
  if (idx <= 0) return 0;
  return Math.round((idx / TOTAL_STEPS) * 100);
}

function stepLabel(id: StepId, idx: number): string {
  if (id === "welcome") return "";
  if (id === "review") return "Review";
  if (id === "done") return "";
  return `Step ${idx} of ${TOTAL_STEPS}`;
}

// ── Choice component ──────────────────────────────────────────────

interface ChoiceProps {
  label: string;
  sub?: string;
  selected: boolean;
  onClick: () => void;
}

const Choice: React.FC<ChoiceProps> = ({ label, sub, selected, onClick }) => (
  <button type="button" className={`intake-choice ${selected ? "selected" : ""}`} onClick={onClick}>
    <span className="intake-choice-dot" />
    <span className="intake-choice-label">
      {label}
      {sub && <span className="intake-choice-sub">{sub}</span>}
    </span>
  </button>
);

// ── Main component ────────────────────────────────────────────────

export const IntakeFlow: React.FC = () => {
  const [step, setStep] = useState<StepId>("welcome");
  const [data, setData] = useState<IntakeData>({
    fullName: "", email: "", phone: "",
    clientType: "", serviceInterest: "",
    hairGoals: "", hairCondition: "", currentProducts: "",
    references: [""], productPreference: "", bookingIntent: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [intakeId, setIntakeId] = useState<string | null>(null);
  const [clientId, setClientId] = useState<string | null>(null);

  const set = (updates: Partial<IntakeData>) =>
    setData(prev => ({ ...prev, ...updates }));

  const currentIdx = stepIndex(step);

  const goNext = () => {
    setError(null);
    const next = STEP_ORDER[currentIdx + 1];
    if (next) setStep(next);
  };

  const goBack = () => {
    setError(null);
    const prev = STEP_ORDER[currentIdx - 1];
    if (prev && prev !== "welcome") setStep(prev);
    else setStep("welcome");
  };

  // Validation per step
  const validate = (): boolean => {
    switch (step) {
      case "name":
        if (!data.fullName.trim()) { setError("Please enter your name."); return false; }
        break;
      case "email":
        if (!data.email.trim() || !/\S+@\S+\.\S+/.test(data.email)) {
          setError("Please enter a valid email address."); return false;
        }
        break;
      case "client-type":
        if (!data.clientType) { setError("Please make a selection."); return false; }
        break;
      case "service-interest":
        if (!data.serviceInterest) { setError("Please select a service."); return false; }
        break;
      case "hair-goals":
        if (!data.hairGoals.trim()) { setError("Please describe your hair goals."); return false; }
        break;
      case "hair-condition":
        if (!data.hairCondition.trim()) { setError("Please describe your current hair condition."); return false; }
        break;
      case "product-preference":
        if (!data.productPreference) { setError("Please make a selection."); return false; }
        break;
      case "booking-intent":
        if (!data.bookingIntent) { setError("Please make a selection."); return false; }
        break;
    }
    return true;
  };

  const handleContinue = async () => {
    if (!validate()) return;
    if (step === "review") {
      await handleSubmit();
      return;
    }
    goNext();
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        ...data,
        references: data.references.filter(r => r.trim()),
      };
      const res = await axios.post(`${BACKEND_URL}/api/intake`, payload);
      setIntakeId(res.data.intake?.id || null);
      setClientId(res.data.client?.id || null);
      setStep("done");
    } catch (err: any) {
      setError(err.response?.data?.message || "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleBooking = () => {
    const params = new URLSearchParams();
    if (data.fullName) params.set("name", data.fullName);
    if (data.email) params.set("email", data.email);
    if (data.phone) params.set("phone", data.phone);
    if (data.serviceInterest) params.set("service", data.serviceInterest);
    if (clientId) params.set("clientId", clientId);
    window.location.href = `/book?${params.toString()}`;
  };

  const addRef = () => set({ references: [...data.references, ""] });
  const updateRef = (i: number, val: string) => {
    const refs = [...data.references];
    refs[i] = val;
    set({ references: refs });
  };
  const removeRef = (i: number) =>
    set({ references: data.references.filter((_, idx) => idx !== i) });

  const showBack = step !== "welcome" && step !== "done";
  const showNav = step !== "welcome" && step !== "done";

  return (
    <div className="intake-root">

      {/* Top bar */}
      <div className="intake-topbar">
        <a href="/" className="intake-topbar-logo">RoyalTea</a>
        <span className="intake-topbar-step">
          {stepLabel(step, currentIdx)}
        </span>
      </div>

      {/* Progress bar */}
      <div className="intake-progress-bar">
        <div
          className="intake-progress-fill"
          style={{ width: `${progressPct(step)}%` }}
        />
      </div>

      {/* Stage */}
      <div className="intake-stage">
        <div className="intake-card">

          {/* ── Welcome ── */}
          {step === "welcome" && (
            <div>
              <span className="intake-welcome-eyebrow">New Guest Intake</span>
              <h1 className="intake-welcome-title">
                Your crown<br />deserves <em>intention.</em>
              </h1>
              <div className="intake-welcome-divider" />
              <p className="intake-welcome-body">
                Before your first session, we'd love to understand your hair,
                your goals, and what you're looking for. This takes about
                3 minutes and helps us prepare something truly tailored to you.
              </p>
              <button className="intake-btn-continue" style={{ width: "100%" }} onClick={goNext}>
                Start Your Intake
              </button>
              <p className="intake-welcome-note">
                Already a guest? <a href="/book" style={{ color: "#C6A56B", textDecoration: "none" }}>Reserve directly →</a>
              </p>
            </div>
          )}

          {/* ── Name ── */}
          {step === "name" && (
            <div>
              <span className="intake-question-label">Step 1</span>
              <h2 className="intake-question-title">What's your name?</h2>
              <p className="intake-question-sub">We'll use this to personalize your experience.</p>
              <input
                className="intake-input"
                placeholder="Your full name"
                value={data.fullName}
                onChange={e => set({ fullName: e.target.value })}
                onKeyDown={e => e.key === "Enter" && handleContinue()}
                autoFocus
              />
              {error && <div className="intake-error">{error}</div>}
            </div>
          )}

          {/* ── Email ── */}
          {step === "email" && (
            <div>
              <span className="intake-question-label">Step 2</span>
              <h2 className="intake-question-title">Your email address?</h2>
              <p className="intake-question-sub">We'll send your session confirmation here.</p>
              <input
                className="intake-input"
                type="email"
                placeholder="you@email.com"
                value={data.email}
                onChange={e => set({ email: e.target.value })}
                onKeyDown={e => e.key === "Enter" && handleContinue()}
                autoFocus
              />
              {error && <div className="intake-error">{error}</div>}
            </div>
          )}

          {/* ── Phone ── */}
          {step === "phone" && (
            <div>
              <span className="intake-question-label">Step 3</span>
              <h2 className="intake-question-title">Best phone number?</h2>
              <p className="intake-question-sub">Optional — for appointment reminders only.</p>
              <input
                className="intake-input"
                type="tel"
                placeholder="(555) 000-0000"
                value={data.phone}
                onChange={e => set({ phone: e.target.value })}
                onKeyDown={e => e.key === "Enter" && handleContinue()}
                autoFocus
              />
              {error && <div className="intake-error">{error}</div>}
            </div>
          )}

          {/* ── Client type ── */}
          {step === "client-type" && (
            <div>
              <span className="intake-question-label">Step 4</span>
              <h2 className="intake-question-title">Have you visited us before?</h2>
              <p className="intake-question-sub">So we know how to welcome you.</p>
              <div className="intake-choices">
                <Choice
                  label="New guest"
                  sub="First time at RoyalTea"
                  selected={data.clientType === "new"}
                  onClick={() => set({ clientType: "new" })}
                />
                <Choice
                  label="Returning guest"
                  sub="I've been here before"
                  selected={data.clientType === "returning"}
                  onClick={() => set({ clientType: "returning" })}
                />
              </div>
              {error && <div className="intake-error">{error}</div>}
            </div>
          )}

          {/* ── Service interest ── */}
          {step === "service-interest" && (
            <div>
              <span className="intake-question-label">Step 5</span>
              <h2 className="intake-question-title">What brings you in?</h2>
              <p className="intake-question-sub">Select the offering that interests you most.</p>
              <div className="intake-choices">
                {[
                  { id: "braids", label: "Braids", sub: "Box braids, knotless, cornrows" },
                  { id: "treatment", label: "Treatment", sub: "Deep conditioning, scalp care" },
                  { id: "maintenance", label: "Maintenance", sub: "Retwists, touch-ups, upkeep" },
                  { id: "styling", label: "Styling", sub: "Natural sets, wash-and-go, twist-outs" },
                  { id: "consultation", label: "Consultation", sub: "Let's talk through your goals first" },
                  { id: "not-sure", label: "Not sure yet", sub: "I'd love a recommendation" },
                ].map(opt => (
                  <Choice
                    key={opt.id}
                    label={opt.label}
                    sub={opt.sub}
                    selected={data.serviceInterest === opt.id}
                    onClick={() => set({ serviceInterest: opt.id })}
                  />
                ))}
              </div>
              {error && <div className="intake-error">{error}</div>}
            </div>
          )}

          {/* ── Hair goals ── */}
          {step === "hair-goals" && (
            <div>
              <span className="intake-question-label">Step 6</span>
              <h2 className="intake-question-title">What are your hair goals?</h2>
              <p className="intake-question-sub">
                Length, health, style, protective — tell us what you're working toward.
              </p>
              <textarea
                className="intake-textarea"
                placeholder="e.g. I want to grow my hair out while keeping it protected. I love a clean, defined look..."
                value={data.hairGoals}
                onChange={e => set({ hairGoals: e.target.value })}
                autoFocus
              />
              {error && <div className="intake-error">{error}</div>}
            </div>
          )}

          {/* ── Hair condition ── */}
          {step === "hair-condition" && (
            <div>
              <span className="intake-question-label">Step 7</span>
              <h2 className="intake-question-title">How is your hair right now?</h2>
              <p className="intake-question-sub">
                Describe your current texture, length, any damage, dryness, or concerns.
              </p>
              <textarea
                className="intake-textarea"
                placeholder="e.g. 4C natural, shoulder length, a bit dry at the ends. No heat damage but some breakage..."
                value={data.hairCondition}
                onChange={e => set({ hairCondition: e.target.value })}
                autoFocus
              />
              {error && <div className="intake-error">{error}</div>}
            </div>
          )}

          {/* ── Current products ── */}
          {step === "current-products" && (
            <div>
              <span className="intake-question-label">Step 8</span>
              <h2 className="intake-question-title">What products do you currently use?</h2>
              <p className="intake-question-sub">
                Optional — helps us understand your routine and avoid conflicts.
              </p>
              <textarea
                className="intake-textarea"
                placeholder="e.g. Shea Moisture curl cream, Jamaican Black Castor Oil, leave-in conditioner..."
                value={data.currentProducts}
                onChange={e => set({ currentProducts: e.target.value })}
                autoFocus
              />
              {error && <div className="intake-error">{error}</div>}
            </div>
          )}

          {/* ── References ── */}
          {step === "references" && (
            <div>
              <span className="intake-question-label">Step 9</span>
              <h2 className="intake-question-title">Any reference images?</h2>
              <p className="intake-question-sub">
                Optional — paste image URLs or Pinterest/Instagram links for styles you love.
              </p>
              <div className="intake-ref-list">
                {data.references.map((ref, i) => (
                  <div className="intake-ref-row" key={i}>
                    <input
                      className="intake-input"
                      placeholder="https://..."
                      value={ref}
                      onChange={e => updateRef(i, e.target.value)}
                    />
                    {data.references.length > 1 && (
                      <button className="intake-ref-remove" type="button" onClick={() => removeRef(i)}>✕</button>
                    )}
                  </div>
                ))}
              </div>
              <button className="intake-add-ref" type="button" onClick={addRef}>
                + Add another reference
              </button>
              {error && <div className="intake-error">{error}</div>}
            </div>
          )}

          {/* ── Product preference ── */}
          {step === "product-preference" && (
            <div>
              <span className="intake-question-label">Step 10</span>
              <h2 className="intake-question-title">How do you feel about products?</h2>
              <p className="intake-question-sub">We want to respect your preferences.</p>
              <div className="intake-choices">
                <Choice
                  label="I'll bring my own"
                  sub="I have a routine I trust"
                  selected={data.productPreference === "bring-own"}
                  onClick={() => set({ productPreference: "bring-own" })}
                />
                <Choice
                  label="Show me RoyalTea essentials"
                  sub="I'm open to trying your products"
                  selected={data.productPreference === "show-essentials"}
                  onClick={() => set({ productPreference: "show-essentials" })}
                />
                <Choice
                  label="Recommend what's best for me"
                  sub="I trust your expertise"
                  selected={data.productPreference === "recommend-first"}
                  onClick={() => set({ productPreference: "recommend-first" })}
                />
              </div>
              {error && <div className="intake-error">{error}</div>}
            </div>
          )}

          {/* ── Booking intent ── */}
          {step === "booking-intent" && (
            <div>
              <span className="intake-question-label">Step 11</span>
              <h2 className="intake-question-title">Ready to reserve your session?</h2>
              <p className="intake-question-sub">No pressure — we can start with a consultation if you prefer.</p>
              <div className="intake-choices">
                <Choice
                  label="Yes, I'm ready to reserve"
                  sub="Take me to booking after this"
                  selected={data.bookingIntent === "reserve-now"}
                  onClick={() => set({ bookingIntent: "reserve-now" })}
                />
                <Choice
                  label="Consultation first"
                  sub="I'd like to talk through my options"
                  selected={data.bookingIntent === "consultation-first"}
                  onClick={() => set({ bookingIntent: "consultation-first" })}
                />
              </div>
              {error && <div className="intake-error">{error}</div>}
            </div>
          )}

          {/* ── Review ── */}
          {step === "review" && (
            <div>
              <div className="intake-review-title">Review your intake</div>
              <div className="intake-review-sub">
                Everything look right? You can go back to edit anything.
              </div>
              <table className="intake-review-table">
                <tbody>
                  <tr><td>Name</td><td>{data.fullName}</td></tr>
                  <tr><td>Email</td><td>{data.email}</td></tr>
                  {data.phone && <tr><td>Phone</td><td>{data.phone}</td></tr>}
                  <tr><td>Guest type</td><td style={{ textTransform: "capitalize" }}>{data.clientType}</td></tr>
                  <tr><td>Service interest</td><td style={{ textTransform: "capitalize" }}>{data.serviceInterest.replace(/-/g, " ")}</td></tr>
                  <tr><td>Hair goals</td><td>{data.hairGoals}</td></tr>
                  <tr><td>Hair condition</td><td>{data.hairCondition}</td></tr>
                  {data.currentProducts && <tr><td>Current products</td><td>{data.currentProducts}</td></tr>}
                  {data.references.some(r => r.trim()) && (
                    <tr>
                      <td>References</td>
                      <td>{data.references.filter(r => r.trim()).map((r, i) => (
                        <div key={i} style={{ wordBreak: "break-all", marginBottom: 4 }}>{r}</div>
                      ))}</td>
                    </tr>
                  )}
                  <tr><td>Products</td><td style={{ textTransform: "capitalize" }}>{data.productPreference.replace(/-/g, " ")}</td></tr>
                  <tr><td>Next step</td><td style={{ textTransform: "capitalize" }}>{data.bookingIntent.replace(/-/g, " ")}</td></tr>
                </tbody>
              </table>
              {error && <div className="intake-error">{error}</div>}
            </div>
          )}

          {/* ── Done ── */}
          {step === "done" && (
            <div className="intake-done">
              <span className="intake-done-icon">✦</span>
              <div className="intake-done-title">You're all set.</div>
              <p className="intake-done-body">
                Thank you, {data.fullName.split(" ")[0]}. Your intake has been received.
                {data.bookingIntent === "reserve-now"
                  ? " Let's get your session on the calendar."
                  : " We'll reach out to schedule your consultation."}
              </p>
              {data.bookingIntent === "reserve-now" ? (
                <button className="intake-btn-continue" style={{ maxWidth: 320, margin: "0 auto" }} onClick={handleBooking}>
                  Continue to Booking →
                </button>
              ) : (
                <button className="intake-btn-continue" style={{ maxWidth: 320, margin: "0 auto" }} onClick={() => window.location.href = "/"}>
                  Return to RoyalTea
                </button>
              )}
            </div>
          )}

          {/* ── Navigation ── */}
          {showNav && (
            <div className="intake-nav">
              {showBack && (
                <button className="intake-btn-back" onClick={goBack}>← Back</button>
              )}
              <button
                className="intake-btn-continue"
                onClick={handleContinue}
                disabled={submitting}
              >
                {step === "review"
                  ? (submitting ? "Submitting..." : "Submit Intake")
                  : step === "phone" || step === "current-products" || step === "references"
                    ? "Continue →"
                    : "Continue →"}
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};
