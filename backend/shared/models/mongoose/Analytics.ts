import mongoose, { Document, Schema } from 'mongoose';

export interface IAnalytics extends Document {
    boxCode: string; // The artist/studio code
    pageType: 'epk' | 'studio' | 'portfolio';
    views: number;
    uniqueVisitors: number;
    date: Date; // Stored per day
    createdAt: Date;
    updatedAt: Date;
}

const AnalyticsSchema = new Schema<IAnalytics>({
    boxCode: { type: String, required: true, index: true },
    pageType: { type: String, required: true, enum: ['epk', 'studio', 'portfolio'] },
    views: { type: Number, default: 0 },
    uniqueVisitors: { type: Number, default: 0 },
    date: { type: Date, required: true },
}, { timestamps: true });

// Compound index to quickly find a specific day's stats for a specific page
AnalyticsSchema.index({ boxCode: 1, pageType: 1, date: 1 }, { unique: true });

export const Analytics = mongoose.models.Analytics || mongoose.model<IAnalytics>('Analytics', AnalyticsSchema);
