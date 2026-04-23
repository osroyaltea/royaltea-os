import express from "express";
import { isAuthenticated } from "../integrations/auth";
import { User, Project, PressKit, SharedContent } from "../shared/models/mongoose";

const router = express.Router();

/**
 * Get public profile by boxCode
 */
router.get("/api/profile/:boxCode", async (req, res) => {
    try {
        const { boxCode } = req.params;

        // Find the user by boxCode
        const targetUser = await User.findOne({ boxCode: boxCode.toUpperCase() });
        if (!targetUser) {
            return res.status(404).json({ message: "User not found" });
        }

        // Get their featured projects
        const featuredProjects = await Project.find({
            userId: targetUser._id,
            isFeatured: true,
            status: "published"
        }).sort({ createdAt: -1 });

        // Get their shared content / community posts
        const publicPosts = await SharedContent.find({
            userId: targetUser._id
        }).sort({ createdAt: -1 }).limit(10);

        // Get EPK if exists
        const epk = await PressKit.findOne({ userId: targetUser._id });

        // Calculate follower stats
        const followerCount = targetUser.followers ? targetUser.followers.length : 0;
        const followingCount = targetUser.following ? targetUser.following.length : 0;

        res.json({
            profile: {
                id: targetUser._id.toString(),
                displayName: targetUser.displayName || targetUser.firstName,
                firstName: targetUser.firstName,
                lastName: targetUser.lastName,
                profileImageUrl: targetUser.profileImageUrl,
                role: targetUser.role,
                bio: targetUser.businessBio || "No bio yet.",
                boxCode: targetUser.boxCode,
                followerCount,
                followingCount
            },
            featuredProjects,
            publicPosts,
            hasEpk: !!epk && epk.isPublished
        });
    } catch (error) {
        console.error("Error fetching public profile:", error);
        res.status(500).json({ message: "Internal server error" });
    }
});

/**
 * Follow a user
 */
router.post("/api/profile/:boxCode/follow", isAuthenticated, async (req: any, res) => {
    try {
        const currentUserId = req.user.claims.sub;
        const { boxCode } = req.params;

        const targetUser = await User.findOne({ boxCode: boxCode.toUpperCase() });
        if (!targetUser) {
            return res.status(404).json({ message: "Target user not found" });
        }

        if (targetUser._id.toString() === currentUserId) {
            return res.status(400).json({ message: "You cannot follow yourself" });
        }

        const currentUser = await User.findById(currentUserId);
        if (!currentUser) {
            return res.status(404).json({ message: "Current user not found" });
        }

        // Ensure arrays exist
        if (!currentUser.following) currentUser.following = [];
        if (!targetUser.followers) targetUser.followers = [];

        // Check if already following
        if (!currentUser.following.includes(targetUser._id)) {
            currentUser.following.push(targetUser._id);
            await currentUser.save();
        }

        if (!targetUser.followers.includes(currentUser._id)) {
            targetUser.followers.push(currentUser._id);
            await targetUser.save();
        }

        res.json({ success: true, message: `Successfully followed ${targetUser.displayName}` });
    } catch (error) {
        console.error("Error following user:", error);
        res.status(500).json({ message: "Failed to follow user" });
    }
});

/**
 * Unfollow a user
 */
router.delete("/api/profile/:boxCode/follow", isAuthenticated, async (req: any, res) => {
    try {
        const currentUserId = req.user.claims.sub;
        const { boxCode } = req.params;

        const targetUser = await User.findOne({ boxCode: boxCode.toUpperCase() });
        if (!targetUser) {
            return res.status(404).json({ message: "Target user not found" });
        }

        const currentUser = await User.findById(currentUserId);
        if (!currentUser) {
            return res.status(404).json({ message: "Current user not found" });
        }

        // Remove from following array
        if (currentUser.following) {
            currentUser.following = currentUser.following.filter(id => id.toString() !== targetUser._id.toString());
            await currentUser.save();
        }

        // Remove from followers array
        if (targetUser.followers) {
            targetUser.followers = targetUser.followers.filter(id => id.toString() !== currentUser._id.toString());
            await targetUser.save();
        }

        res.json({ success: true, message: `Successfully unfollowed ${targetUser.displayName}` });
    } catch (error) {
        console.error("Error unfollowing user:", error);
        res.status(500).json({ message: "Failed to unfollow user" });
    }
});

/**
 * Check follow status
 */
router.get("/api/profile/:boxCode/follow-status", isAuthenticated, async (req: any, res) => {
    try {
        const currentUserId = req.user.claims.sub;
        const { boxCode } = req.params;

        const targetUser = await User.findOne({ boxCode: boxCode.toUpperCase() });
        if (!targetUser) {
            return res.status(404).json({ message: "Target user not found" });
        }

        const currentUser = await User.findById(currentUserId);
        if (!currentUser) {
            return res.status(404).json({ message: "Current user not found" });
        }

        const isFollowing = currentUser.following && currentUser.following.some(id => id.toString() === targetUser._id.toString());

        res.json({ isFollowing });
    } catch (error) {
        console.error("Error checking follow status:", error);
        res.status(500).json({ message: "Failed to check follow status" });
    }
});

export default router;
