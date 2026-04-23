/**
 * Frontend types for Client Management
 */

export interface Appointment {
  _id: string;
  date: string;
  serviceType: string;
  notes?: string;
  status: "scheduled" | "completed" | "cancelled";
}

export interface ProductPurchased {
  _id: string;
  productName: string;
  quantity: number;
  unitCost: number;
  purchasedAt: string;
}

export interface Client {
  id: string;
  userId: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
  status: "active" | "inactive" | "lead";
  appointments: Appointment[];
  productsPurchased: ProductPurchased[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateClientRequest {
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  notes?: string;
  status?: "active" | "inactive" | "lead";
}

export interface AddAppointmentRequest {
  date: string;
  serviceType: string;
  notes?: string;
  status?: "scheduled" | "completed" | "cancelled";
}

export interface AddProductRequest {
  productName: string;
  quantity: number;
  unitCost: number;
  purchasedAt?: string;
}
