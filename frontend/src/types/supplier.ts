/**
 * Frontend types for Supplier Management
 */

export interface OrderItem {
  productName: string;
  quantity: number;
  unitCost: number;
  sellingPrice: number;
}

export interface SupplierOrder {
  _id: string;
  orderedAt: string;
  deliveredAt?: string | null;
  status: "pending" | "ordered" | "received" | "cancelled";
  items: OrderItem[];
  totalCost: number;
  totalRevenue: number;
  profit: number;
  notes?: string;
}

export interface Supplier {
  id: string;
  userId: string;
  name: string;
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  notes?: string | null;
  orders: SupplierOrder[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateSupplierRequest {
  name: string;
  contactName?: string;
  email?: string;
  phone?: string;
  website?: string;
  notes?: string;
}

export interface AddOrderRequest {
  items: OrderItem[];
  notes?: string;
  orderedAt?: string;
}

export interface ProfitSummary {
  totalCost: number;
  totalRevenue: number;
  totalProfit: number;
  totalOrders: number;
  supplierCount: number;
}
