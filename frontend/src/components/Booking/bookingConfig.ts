/**
 * RoyalTea Booking Configuration
 * Edit services and products here — no code changes needed elsewhere.
 */

export interface ServiceOption {
  id: string;
  name: string;
  duration: string;
  price: string;
}

export interface ProductOption {
  id: string;
  name: string;
  price: number;
}

export const SERVICES: ServiceOption[] = [
  { id: "braids", name: "Braids", duration: "2–4 hrs", price: "From $80" },
  { id: "locs", name: "Locs", duration: "2–3 hrs", price: "From $100" },
  { id: "natural-style", name: "Natural Style", duration: "1–2 hrs", price: "From $60" },
  { id: "consultation", name: "Consultation", duration: "30 min", price: "Free" },
];

export const PRODUCTS: ProductOption[] = [
  { id: "shea-butter", name: "Shea Butter Moisturizer", price: 12 },
  { id: "edge-control", name: "Edge Control", price: 8 },
  { id: "braid-spray", name: "Braid Sheen Spray", price: 10 },
  { id: "loc-oil", name: "Loc Oil Treatment", price: 15 },
];

export const BRAND_NAME = "RoyalTea";
export const BRAND_TAGLINE = "Reserve Your Session";

// Available time slots
export const TIME_SLOTS = [
  "9:00 AM", "10:00 AM", "11:00 AM",
  "12:00 PM", "1:00 PM", "2:00 PM",
  "3:00 PM", "4:00 PM", "5:00 PM",
];
