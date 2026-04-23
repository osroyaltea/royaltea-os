import mongoose, { Schema, Document } from "mongoose";
import { VAULT_CATEGORIES, VAULT_SUBTYPES } from "../../../lib/vaultSchema";

export interface IVaultItem extends Document {
  projectId: mongoose.Types.ObjectId;
  category: string;
  subtype: string;
  name: string;
  description?: string;
  source?: string;
  url?: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

const vaultItemSchema = new Schema<IVaultItem>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    category: { type: String, required: true, trim: true, enum: VAULT_CATEGORIES, maxlength: 80 },
    subtype: { type: String, required: true, trim: true, enum: VAULT_SUBTYPES, maxlength: 80 },
    name: { type: String, required: true, trim: true, maxlength: 255 },
    description: { type: String, default: "", trim: true, maxlength: 2000 },
    source: { type: String, default: "", trim: true, maxlength: 255 },
    url: { type: String, default: "", trim: true, maxlength: 2048 },
    tags: { type: [String], default: [] },
  },
  { timestamps: true },
);

export const VaultItem = mongoose.model<IVaultItem>("VaultItem", vaultItemSchema);
