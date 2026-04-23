import express from "express";
import { Notification } from "../shared/models/mongoose/Notification";
import isAuthenticated from "./auth";

const router = express.Router();

// Get all notifications for the current user
router.get("/api/notifications", isAuthenticated, async (req: any, res) => {
    try {
        const userId = req.user?.claims?.sub || req.user?.id;
        const limit = parseInt(req.query.limit as string) || 50;

        const notifications = await Notification.find({ userId })
            .sort({ createdAt: -1 })
            .limit(limit)
            .lean();

        // Also get unread count
        const unreadCount = await Notification.countDocuments({ userId, isRead: false });

        res.json({ notifications, unreadCount });
    } catch (error) {
        console.error("Error loading notifications:", error);
        res.status(500).json({ error: "Failed to load notifications" });
    }
});

// Mark a single notification as read
router.put("/api/notifications/:id/read", isAuthenticated, async (req: any, res) => {
    try {
        const userId = req.user?.claims?.sub || req.user?.id;
        const { id } = req.params;

        const notification = await Notification.findOneAndUpdate(
            { _id: id, userId },
            { isRead: true },
            { new: true }
        );

        if (!notification) {
            return res.status(404).json({ error: "Notification not found" });
        }

        res.json({ success: true, notification });
    } catch (error) {
        console.error("Error marking notification as read:", error);
        res.status(500).json({ error: "Failed to mark notification as read" });
    }
});

// Mark all notifications as read
router.put("/api/notifications/read-all", isAuthenticated, async (req: any, res) => {
    try {
        const userId = req.user?.claims?.sub || req.user?.id;

        await Notification.updateMany(
            { userId, isRead: false },
            { isRead: true }
        );

        res.json({ success: true });
    } catch (error) {
        console.error("Error marking all notifications as read:", error);
        res.status(500).json({ error: "Failed to mark all notifications as read" });
    }
});

// Create a notification (Internal helper route, usually called by other routes, but exposed for testing/admin if needed)
router.post("/api/notifications", isAuthenticated, async (req: any, res) => {
    try {
        const { targetUserId, title, message, type, link } = req.body;

        // Basic authorized check - usually we want only system or admin to send freeform to others,
        // but for now we'll just allow it or restrict to self unless an explicit param is passed.
        const userId = targetUserId || req.user?.claims?.sub || req.user?.id;

        if (!title || !message) {
            return res.status(400).json({ error: "Title and message are required" });
        }

        const notification = new Notification({
            userId,
            title,
            message,
            type: type || 'info',
            link
        });

        await notification.save();
        res.json({ success: true, notification });
    } catch (error) {
        console.error("Error creating notification:", error);
        res.status(500).json({ error: "Failed to create notification" });
    }
});

export default router;
