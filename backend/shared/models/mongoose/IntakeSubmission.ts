import mongoose, { Schema, Document } from "mongoose";

export interface IIntakeSubmission extends Document {
  userId?: mongoose.Types.ObjectId;
  clientId?: mongoose.Types.ObjectId;
  fullName: string;
  email: string;
  phone?: string | null;
  clientType: "new" | "returning";
  serviceInterest: string;
  hairGoals: string;
  hairCondition: string;
  currentProducts?: string | null;
  references?: string[] | null;
  productPreference: "bring-own" | "show-essentials" | "recommend-first";
  bookingIntent: "reserve-now" | "consultation-first";
  notes?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const intakeSchema = new Schema<IIntakeSubmission>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    clientId: { type: Schema.Types.ObjectId, ref: "Client", default: null },
    fullName: { type: String, required: true, trim: true, maxlength: 255 },
    email: { type: String, required: true, trim: true, maxlength: 255 },
    phone: { type: String, default: null, trim: true, maxlength: 50 },
    clientType: { type: String, enum: ["new", "returning"], default: "new" },
    serviceInterest: { type: String, required: true, maxlength: 200 },
    hairGoals: { type: String, required: true, maxlength: 2000 },
    hairCondition: { type: String, required: true, maxlength: 2000 },
    currentProducts: { type: String, default: null, maxlength: 2000 },
    references: { type: [String], default: [] },
    productPreference: {
      type: String,
      enum: ["bring-own", "show-essentials", "recommend-first"],
      default: "recommend-first",
    },
    bookingIntent: {
      type: String,
      enum: ["reserve-now", "consultation-first"],
      default: "reserve-now",
    },
    notes: { type: String, default: null, maxlength: 5000 },
  },
  { timestamps: true }
);

export const IntakeSubmission = mongoose.model<IIntakeSubmission>(
  "IntakeSubmission",
  intakeSchema
);
