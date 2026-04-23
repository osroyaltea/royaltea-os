import mongoose, { Schema, Document } from "mongoose";

export interface IGranrSession extends Document {
    userId: string;
    name: string;
    lifespanHours: number;
    status: 'alive' | 'urgent' | 'critical' | 'dead' | 'archived';
    signalPct: number;
    tasks: string[];
    completedTasks: string[];
    startedAt: Date;
    endedAt?: Date;
}

const GranrSessionSchema: Schema = new Schema({
    userId: { type: String, required: true },
    name: { type: String, required: true },
    lifespanHours: { type: Number, required: true },
    status: {
        type: String,
        enum: ['alive', 'urgent', 'critical', 'dead', 'archived'],
        default: 'alive'
    },
    signalPct: { type: Number, default: 100 },
    tasks: { type: [String], default: [] },
    completedTasks: { type: [String], default: [] },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date }
});

export const GranrSession = mongoose.model<IGranrSession>("GranrSession", GranrSessionSchema);
