import express from "express";
import { Analytics } from "../shared/models/mongoose/Analytics";
import { isAuthenticated } from "../integrations/auth";

const router = express.Router();

// Get aggregated analytics for the authenticated user
router.get("/api/analytics", isAuthenticated, async (req: any, res) => {
    try {
        const userId = req.user?.claims?.sub || req.user?.id;

        // Find the user to get their boxCode
        const { User } = await import("../shared/models/mongoose");
        const user = await User.findById(userId);

        if (!user || !user.boxCode) {
            return res.status(404).json({ error: "User or BOX Code not found" });
        }

        // Default to last 30 days
        const days = parseInt(req.query.days as string) || 30;
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - days);
        startDate.setHours(0, 0, 0, 0);

        const stats = await Analytics.find({
            boxCode: user.boxCode,
            date: { $gte: startDate }
        }).sort({ date: 1 });

        // Aggregate totals
        let totalViews = 0;
        let totalUnique = 0;

        // Group by date for charting
        const chartData = stats.map(stat => {
            totalViews += stat.views;
            totalUnique += stat.uniqueVisitors;

            return {
                date: stat.date,
                views: stat.views,
                uniqueVisitors: stat.uniqueVisitors,
                type: stat.pageType
            };
        });

        res.json({
            summary: {
                totalViews,
                totalUnique,
                periodDays: days
            },
            history: chartData
        });
    } catch (error) {
        console.error("Error loading analytics:", error);
        res.status(500).json({ error: "Failed to load analytics" });
    }
});

// Helper function to record a view (called internally by other routes)
export async function recordPageView(boxCode: string, pageType: 'epk' | 'studio' | 'portfolio', ipHash?: string) {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0); // Normalize to start of day

        // In a real app with Redis, we'd use HyperLogLog or a Set for unique IPs per day
        // For simplicity here, we'll increment uniqueVisitors arbitrarily on 1/10th of views
        // or just increment views.
        const isUnique = ipHash ? Math.random() > 0.5 : false; // Placeholder logic

        const update: any = { $inc: { views: 1 } };
        if (isUnique) {
            update.$inc.uniqueVisitors = 1;
        }

        await Analytics.findOneAndUpdate(
            { boxCode, pageType, date: today },
            update,
            { upsert: true, new: true }
        );
    } catch (error) {
        console.error("Failed to record analytics view:", error);
    }
}

export default router;
