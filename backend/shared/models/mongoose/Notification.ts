import mongoose, { Document, Schema } from 'mongoose';

export interface INotification extends Document {
    userId: string;
    type: string; // 'info', 'success', 'warning', 'error', 'collab_invite', etc.
    title: string;
    message: string;
    link?: string; // Optional URL to navigate to when clicked
    isRead: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>({
    userId: { type: String, required: true, index: true },
    type: { type: String, required: true, default: 'info' },
    title: { type: String, required: true },
    message: { type: String, required: true },
    link: { type: String },
    isRead: { type: Boolean, default: false },
}, { timestamps: true });

export const Notification = mongoose.models.Notification || mongoose.model<INotification>('Notification', NotificationSchema);
