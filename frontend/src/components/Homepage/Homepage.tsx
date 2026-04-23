/**
 * RoyalTea — Launch Page v2
 * Sections: Nav · Hero · Brand Difference · Offerings · How It Works
 *           · Essentials · New Guest · CTA · Footer
 */
import React from "react";
import { PRODUCTS } from "../Booking/bookingConfig";
import "./Homepage.css";

const OFFERINGS = [
  {
    id: "braids",
    number: "01",
    name: "Braids",
    desc: "Box braids, knotless braids, cornrows, and more. Protective, precise, and built to last.",
    duration: "2–4 hrs",
    price: "From $80",
  },
  {
    id: "treatment",
    number: "02",
    name: "Treatments",
    desc: "Deep conditioning, scalp care, and restorative treatments that bring your hair back to life.",
    duration: "1–2 hrs",
    price: "From $55",
  },
  {
    id: "maintenance",
    number: "03",
    name: "Maintenance",
    desc: "Retwists, touch-ups, and upkeep sessions to keep your style fresh and your hair healthy.",
    duration: "1–3 hrs",
    price: "From $45",
  },
  {
    id: "consultation",
    number: "04",
    name: "Consultation",
    desc: "Not sure where to start? Let's talk through your hair goals, history, and vision together.",
    duration: "30 min",
    price: "Free",
  },
];

const HOW_IT_WORKS = [
  {
    number: "01",
    title: "Start your intake",
    body: "Answer a few guided questions about your hair, goals, and preferences.",
  },
  {
    number: "02",
    title: "Reserve your session",
    body: "Choose your offering, date, and time. We'll hold your spot.",
  },
  {
    number: "03",
    title: "Prepare your essentials",
    body: "We'll let you know what to bring — or recommend what you need.",
  },
  {
    number: "04",
    title: "Arrive ready",
    body: "Come as you are. We handle the rest with care and intention.",
  },
];

const PRODUCT_ICONS: Record<string, string> = {
  "shea-butter": "🫙",
  "edge-control": "✨",
  "braid-spray": "💧",
  "loc-oil": "🌿",
};

export const Homepage: React.FC = () => (
  <div className="rt-page">

    {/* ── Nav ── */}
    <nav className="rt-nav">
      <a href="/" className="rt-nav-logo">RoyalTea</a>
      <ul className="rt-nav-links">
        <li><a href="#offerings">Offerings</a></li>
        <li><a href="#how-it-works">Process</a></li>
        <li><a href="#essentials">Essentials</a></li>
        <li><a href="#new-guest">New Guest</a></li>
        <li><a href="/intake" className="rt-nav-cta">Start Intake</a></li>
      </ul>
    </nav>

    {/* ── 1. Hero ── */}
    <section className="rt-hero">
      <div className="rt-hero-left">
        <span className="rt-eyebrow">RoyalTea · Hair Studio</span>
        <h1 className="rt-h1">
          Your crown<br />
          deserves <em>intention.</em>
        </h1>
        <div className="rt-divider" />
        <p className="rt-body" style={{ maxWidth: 420 }}>
          Precision care, elevated styling, and a space where beauty,
          culture, and confidence meet. Every session is crafted
          around you — unhurried, intentional, and deeply personal.
        </p>
        <div className="rt-hero-actions">
          <a href="/intake" className="rt-btn-primary">Start Your Intake</a>
          <a href="#offerings" className="rt-btn-outline">Explore Offerings</a>
        </div>
        <div className="rt-hero-scroll">Scroll to explore</div>
      </div>
      <div className="rt-hero-right">
        <div className="rt-hero-image-placeholder">
          <span className="rt-hero-image-icon">✦</span>
          <span>Studio Photography</span>
        </div>
      </div>
    </section>

    {/* ── 2. Brand Difference ── */}
    <section className="rt-difference">
      <div className="rt-difference-inner">
        <div className="rt-difference-left">
          <span className="rt-eyebrow">The RoyalTea Way</span>
          <h2 className="rt-h2">
            More than a service.<br />
            <em>A guided experience.</em>
          </h2>
        </div>
        <div className="rt-difference-right">
          <div className="rt-divider" />
          <p className="rt-body">
            Every session at RoyalTea begins before you walk through the door.
            Our intake process ensures your stylist understands your hair history,
            your goals, and your vision — so nothing is left to chance.
          </p>
          <p className="rt-body" style={{ marginTop: 16 }}>
            We believe clarity is care. When you arrive, we're already prepared.
            That's the difference between a service and an experience.
          </p>
        </div>
      </div>
    </section>

    {/* ── 3. Offerings ── */}
    <section className="rt-offerings" id="offerings">
      <div className="rt-offerings-inner">
        <div className="rt-offerings-header">
          <div>
            <span className="rt-eyebrow">What We Do</span>
            <h2 className="rt-h2">Our Offerings</h2>
          </div>
          <a href="/intake" className="rt-btn-outline">Start Your Intake</a>
        </div>
        <div className="rt-offerings-grid">
          {OFFERINGS.map(svc => (
            <div className="rt-offering-card" key={svc.id}>
              <span className="rt-offering-number">{svc.number}</span>
              <h3 className="rt-h3">{svc.name}</h3>
              <span className="rt-offering-duration">{svc.duration}</span>
              <p className="rt-body" style={{ fontSize: "0.84rem", marginTop: 10 }}>{svc.desc}</p>
              <span className="rt-offering-price">{svc.price}</span>
            </div>
          ))}
        </div>
      </div>
    </section>

    {/* ── 4. How It Works ── */}
    <section id="how-it-works">
      <div className="rt-section">
        <span className="rt-eyebrow">How It Works</span>
        <h2 className="rt-h2">Four steps to your session</h2>
        <div className="rt-process-grid">
          {HOW_IT_WORKS.map(step => (
            <div className="rt-process-step" key={step.number}>
              <span className="rt-step-number">{step.number}</span>
              <div className="rt-step-title">{step.title}</div>
              <p className="rt-step-body">{step.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>

    {/* ── 5. Featured Essentials ── */}
    <section className="rt-products" id="essentials">
      <div className="rt-products-inner">
        <div className="rt-products-header">
          <div>
            <span className="rt-eyebrow">Take It Home</span>
            <h2 className="rt-h2">Featured Essentials</h2>
          </div>
          <a href="/intake" className="rt-btn-outline">Add to Your Session</a>
        </div>
        <div className="rt-products-scroll">
          {PRODUCTS.map(product => (
            <div className="rt-product-card" key={product.id}>
              <span className="rt-product-icon">{PRODUCT_ICONS[product.id] ?? "✦"}</span>
              <div className="rt-product-name">{product.name}</div>
              <div className="rt-product-price">${product.price.toFixed(2)}</div>
            </div>
          ))}
        </div>
      </div>
    </section>

    {/* ── 6. New Guest ── */}
    <section className="rt-new-guest" id="new-guest">
      <div className="rt-new-guest-inner">
        <div className="rt-new-guest-left">
          <div className="rt-new-guest-image-placeholder">
            <span className="rt-hero-image-icon">✦</span>
            <span style={{ fontSize: "0.65rem", letterSpacing: "0.16em", textTransform: "uppercase", color: "rgba(234,230,223,0.22)" }}>
              Studio Photography
            </span>
          </div>
        </div>
        <div className="rt-new-guest-right">
          <span className="rt-eyebrow">First Time Here?</span>
          <h2 className="rt-h2">
            Every great session<br />starts with a conversation.
          </h2>
          <div className="rt-divider" />
          <p className="rt-body">
            New guests begin with our intake process — a short, guided
            consultation that helps us understand your hair, your goals,
            and what you're looking for. No pressure, no commitment.
            Just clarity.
          </p>
          <ul className="rt-experience-list" style={{ marginTop: 24 }}>
            <li>Takes about 3 minutes</li>
            <li>No account required</li>
            <li>Helps us prepare before you arrive</li>
            <li>Leads directly into booking when you're ready</li>
          </ul>
          <div style={{ marginTop: 32 }}>
            <a href="/intake" className="rt-btn-primary">Begin Your Intake</a>
          </div>
        </div>
      </div>
    </section>

    {/* ── 7. Final CTA ── */}
    <section className="rt-cta">
      <div className="rt-cta-inner">
        <span className="rt-eyebrow">Ready?</span>
        <h2 className="rt-h2">
          Your session starts<br />with your story.
        </h2>
        <div className="rt-divider" style={{ margin: "20px auto" }} />
        <p className="rt-body">
          Tell us about your hair. We'll take it from there.
        </p>
        <div className="rt-cta-actions">
          <a href="/intake" className="rt-btn-primary">Start Your Intake</a>
          <a href="#offerings" className="rt-btn-outline">Explore Offerings</a>
        </div>
      </div>
    </section>

    {/* ── 8. Footer ── */}
    <footer className="rt-footer">
      <div className="rt-footer-inner">
        <div>
          <span className="rt-footer-brand">RoyalTea</span>
          <p className="rt-footer-tagline">
            A private hair studio specializing in natural and protective
            styles. Every session is crafted around you.
          </p>
          <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 6 }}>
            <a href="mailto:hello@royaltea.studio" style={{ fontSize: "0.78rem", color: "rgba(234,230,223,0.40)", textDecoration: "none" }}>
              hello@royaltea.studio
            </a>
            <a href="https://instagram.com/royaltea" target="_blank" rel="noreferrer" style={{ fontSize: "0.78rem", color: "rgba(234,230,223,0.40)", textDecoration: "none" }}>
              @royaltea
            </a>
          </div>
        </div>
        <div>
          <span className="rt-footer-col-title">Explore</span>
          <ul className="rt-footer-links">
            <li><a href="#offerings">Offerings</a></li>
            <li><a href="#how-it-works">How It Works</a></li>
            <li><a href="#essentials">Essentials</a></li>
            <li><a href="#new-guest">New Guests</a></li>
          </ul>
        </div>
        <div>
          <span className="rt-footer-col-title">Book</span>
          <ul className="rt-footer-links">
            <li><a href="/intake">Start Intake</a></li>
            <li><a href="/book">Reserve a Session</a></li>
            <li><a href="/intake">Free Consultation</a></li>
          </ul>
        </div>
      </div>
      <div className="rt-footer-bottom">
        <span className="rt-footer-copy">© {new Date().getFullYear()} RoyalTea. All rights reserved.</span>
        <span className="rt-footer-copy">Crafted with intention.</span>
      </div>
    </footer>

  </div>
);
