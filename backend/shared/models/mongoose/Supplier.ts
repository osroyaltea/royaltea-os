import mongoose, { Schema, Document } from "mongoose";

export interface IOrderItem {
  productName: string;
  quantity: number;
  unitCost: number;
  sellingPrice: number;
}

export interface ISupplierOrder {
  _id?: mongoose.Types.ObjectId;
  orderedAt: Date;
  deliveredAt?: Date | null;
  status: "pending" | "ordered" | "received" | "cancelled";
  items: IOrderItem[];
  totalCost: number;
  totalRevenue: number;
  profit: number;
  notes?: string;
}

export interface ISupplier extends Document {
  userId: mongoose.Types.ObjectId;
  name: string;
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  notes?: string | null;
  orders: ISupplierOrder[];
  createdAt: Date;
  updatedAt: Date;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    productName: { type: String, required: true, maxlength: 200 },
    quantity: { type: Number, required: true, min: 1 },
    unitCost: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const supplierOrderSchema = new Schema<ISupplierOrder>(
  {
    orderedAt: { type: Date, default: Date.now },
    deliveredAt: { type: Date, default: null },
    status: { type: String, enum: ["pending", "ordered", "received", "cancelled"], default: "pending" },
    items: { type: [orderItemSchema], default: [] },
    totalCost: { type: Number, default: 0 },
    totalRevenue: { type: Number, default: 0 },
    profit: { type: Number, default: 0 },
    notes: { type: String, default: "", maxlength: 2000 },
  },
  { _id: true, timestamps: false }
);

const supplierSchema = new Schema<ISupplier>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 255 },
    contactName: { type: String, default: null, trim: true, maxlength: 255 },
    email: { type: String, default: null, trim: true, maxlength: 255 },
    phone: { type: String, default: null, trim: true, maxlength: 50 },
    website: { type: String, default: null, trim: true, maxlength: 500 },
    notes: { type: String, default: null, trim: true, maxlength: 5000 },
    orders: { type: [supplierOrderSchema], default: [] },
  },
  { timestamps: true }
);

export const Supplier = mongoose.model<ISupplier>("Supplier", supplierSchema);
