import mongoose, { Schema, Document } from "mongoose";

export interface IAppointment {
  date: Date;
  serviceType: string;
  notes?: string;
  status: "scheduled" | "completed" | "cancelled";
}

export interface IProductPurchased {
  productName: string;
  quantity: number;
  unitCost: number;
  purchasedAt: Date;
}

export interface IClient extends Document {
  userId: mongoose.Types.ObjectId;
  name: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
  status: "active" | "inactive" | "lead";
  appointments: IAppointment[];
  productsPurchased: IProductPurchased[];
  createdAt: Date;
  updatedAt: Date;
}

const appointmentSchema = new Schema<IAppointment>(
  {
    date: { type: Date, required: true },
    serviceType: { type: String, required: true, maxlength: 200 },
    notes: { type: String, default: "", maxlength: 2000 },
    status: { type: String, enum: ["scheduled", "completed", "cancelled"], default: "scheduled" },
  },
  { _id: true, timestamps: false }
);

const productPurchasedSchema = new Schema<IProductPurchased>(
  {
    productName: { type: String, required: true, maxlength: 200 },
    quantity: { type: Number, required: true, min: 1 },
    unitCost: { type: Number, required: true, min: 0 },
    purchasedAt: { type: Date, default: Date.now },
  },
  { _id: true, timestamps: false }
);

const clientSchema = new Schema<IClient>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 255 },
    email: { type: String, default: null, trim: true, maxlength: 255 },
    phone: { type: String, default: null, trim: true, maxlength: 50 },
    address: { type: String, default: null, trim: true, maxlength: 500 },
    notes: { type: String, default: null, trim: true, maxlength: 5000 },
    status: { type: String, enum: ["active", "inactive", "lead"], default: "active" },
    appointments: { type: [appointmentSchema], default: [] },
    productsPurchased: { type: [productPurchasedSchema], default: [] },
  },
  { timestamps: true }
);

export const Client = mongoose.model<IClient>("Client", clientSchema);
