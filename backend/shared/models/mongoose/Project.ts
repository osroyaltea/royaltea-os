import mongoose, { Schema, Document } from "mongoose";

export interface IPhaseTask {
  id: string;
  label: string;
  completed: boolean;
  completedAt?: Date;
}

export interface IPhase {
  phaseNumber: 1 | 2 | 3;
  phaseName: string;
  tasks: IPhaseTask[];
  completedAt?: Date;
}

export interface IProject extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  type: string;
  template: "service" | "consultation" | "product-order" | "event";
  currentPhase: 1 | 2 | 3;
  phases: IPhase[];
  status: "active" | "complete";
  description: string | null;
  metadata: Record<string, any>;
  isFeatured: boolean;
  isListed: boolean;
  previewUrl?: string | null;
  folderPath: string;
  rootFolder: string;
  folderId?: mongoose.Types.ObjectId;
  startDate?: Date;
  deadline?: Date;
  releaseDate?: Date;
  registrationDate?: Date;
  createdAt: Date;
  updatedAt: Date;
  monetization?: {
    price: number | null;
    contractAddress: string | null;
    splits: Array<{
      walletAddress: string;
      percentage: number;
    }>;
  };
}

const phaseTaskSchema = new Schema<IPhaseTask>({
  id: { type: String, required: true },
  label: { type: String, required: true },
  completed: { type: Boolean, default: false },
  completedAt: { type: Date, default: null },
}, { _id: false });

const phaseSchema = new Schema<IPhase>({
  phaseNumber: { type: Number, required: true, enum: [1, 2, 3] },
  phaseName: { type: String, required: true },
  tasks: [phaseTaskSchema],
  completedAt: { type: Date, default: null },
}, { _id: false });

const projectSchema = new Schema<IProject>({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  title: { type: String, required: true, maxlength: 255 },
  type: { type: String, maxlength: 50, default: "single" },
  template: { type: String, enum: ["service", "consultation", "product-order", "event"], default: "service" },
  currentPhase: { type: Number, enum: [1, 2, 3], default: 1 },
  phases: [phaseSchema],
  status: { type: String, enum: ["active", "complete"], default: "active" },
  description: { type: String, default: null },
  metadata: { type: Schema.Types.Mixed, default: {} },
  isFeatured: { type: Boolean, default: false },
  isListed: { type: Boolean, default: false },
  previewUrl: { type: String, default: null },
  folderPath: { type: String, required: true },
  rootFolder: { type: String, required: true },
  folderId: { type: Schema.Types.ObjectId, ref: "Folder", default: null },
  startDate: { type: Date, default: null },
  deadline: { type: Date, default: null },
  releaseDate: { type: Date, default: null },
  registrationDate: { type: Date, default: null },
  monetization: {
    price: { type: Number, default: null },
    contractAddress: { type: String, default: null },
    splits: [{
      walletAddress: { type: String, required: true },
      percentage: { type: Number, required: true }
    }]
  }
}, { timestamps: true });

export const Project = mongoose.model<IProject>("Project", projectSchema);
