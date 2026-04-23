import mongoose, { Schema, Document } from 'mongoose';

export interface IDawProject extends Document {
    userId: string;
    name: string;
    bpm: number;
    instruments: string[];
    color: string;
    state: Record<string, string | null>;
    createdAt: Date;
    updatedAt: Date;
}

const DawProjectSchema = new Schema<IDawProject>({
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true, default: 'UNTITLED' },
    bpm: { type: Number, default: 120 },
    instruments: { type: [String], default: [] },
    color: { type: String, default: '#e8d5b7' },
    // DAW state: the entire localStorage snapshot, stored as a JSON object
    state: { type: Schema.Types.Mixed, default: {} },
}, {
    timestamps: true, // createdAt + updatedAt automatically managed
});

export const DawProject = mongoose.model<IDawProject>('DawProject', DawProjectSchema);
