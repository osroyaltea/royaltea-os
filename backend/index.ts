import "dotenv/config";
import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import path from "path";
import fs from "fs";
import http from "http";
import { fileURLToPath } from "url";

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled Rejection:", (reason && (reason as any).message) || String(reason));
});

process.on("uncaughtException", (error: any) => {
  console.error("Uncaught Exception:", error?.message || String(error));
});
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./integrations/auth";
import { registerObjectStorageRoutes } from "./integrations/object_storage";
import registerFolderRoutes from "./integrations/folders";
import registerCollaborationRoutes from "./integrations/collaborations";
import registerProfileRoutes from "./integrations/profile";
import registerProjectMoveRoutes from "./integrations/projectMove";
import registerDocumentRoutes from "./integrations/documents";
import registerAIDraftRoutes from "./integrations/ai_draft";
import passport from "passport";
import session from "express-session";
import cookieParser from "cookie-parser";
import { connectMongoDB } from "./mongodb";
import { setupGoogleAuth } from "./auth/google";
import { User } from "./shared/models/mongoose/User";
import { Project } from "./shared/models/mongoose/Project";
import { CreativeNote } from "./shared/models/mongoose/CreativeNote";
import { EmbedCache } from "./shared/models/mongoose/EmbedCache";
import { GranrSession } from "./shared/models/mongoose/GranrSession";
import authRoutes from "./routes/auth";
import projectRoutes from "./routes/projects";
import producerRoutes from "./routes/producer";
import vaultRoutes from "./routes/vault";
import calendarRoutes from "./routes/calendar";
import notificationRoutes from "./routes/notifications";
import analyticsRoutes, { recordPageView } from "./routes/analytics";
import publicProfileRoutes from "./routes/profile";
import clientRoutes from "./routes/clients";
import supplierRoutes from "./routes/suppliers";
import intakeRoutes from "./routes/intake";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// CORS configuration for frontend
app.use(cors({
  origin: ["http://localhost:5173", "http://localhost:5174"],
  credentials: true,
}));

app.use(express.json());
let mongoConnected = false;
let googleConfigured = false;
let passportEnabled = false;

// For local development (when PLATFORM_ID / ISSUER_URL are not set)
// provide a lightweight session and passport initialization so
// OAuth flows like Google OAuth still work.
if (!process.env.PLATFORM_ID && !process.env.ISSUER_URL) {
  app.use(session({
    secret: process.env.SESSION_SECRET || "dev-box-session",
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false },
  }));
  app.use(cookieParser());
  app.use(passport.initialize());
  app.use(passport.session());

  // Configure Passport serialization for sessions
  passport.serializeUser((user: any, done) => {
    done(null, user._id || user);
  });

  passport.deserializeUser(async (id: any, done) => {
    try {
      // Handle both string IDs and session objects
      const userId = typeof id === 'string' ? id : id?.claims?.sub;
      if (!userId) {
        return done(new Error('Invalid user ID'), null);
      }
      const user = await User.findById(userId);
      done(null, user);
    } catch (err) {
      done(err, null);
    }
  });
  // Normalize req.user so routes can use req.user.claims.sub (Mongoose doc has _id, not claims)
  app.use((req: any, _res, next) => {
    if (req.user && req.user._id && !req.user.claims) {
      req.user.claims = { sub: req.user._id.toString() };
    }
    next();
  });
  passportEnabled = true;
}

function toId(doc: any) {
  if (!doc) return doc;
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  if (obj._id) {
    obj.id = obj._id.toString();
  }
  return obj;
}

// Verification page helper moved to lib/emailTemplates.ts

async function main() {
  // Try to connect to MongoDB, but don't block startup if it fails
  try {
    await connectMongoDB();
    mongoConnected = true;
    console.log("✓ MongoDB connected");
  } catch (err: any) {
    console.warn("⚠ MongoDB connection failed (continuing without database):", err.message);
    console.warn("⚠ API routes will return errors until MongoDB is available");
    mongoConnected = false;
  }

  // Mount notification routes
  app.use(notificationRoutes);

  // Mount analytics routes
  app.use(analyticsRoutes);

  // Mount public profile routes
  app.use(publicProfileRoutes);

  app.get("/api/debug/info", (req, res) => {
    res.json({
      hostname: req.hostname,
      host: req.headers.host,
      xForwardedHost: req.headers["x-forwarded-host"],
      xForwardedProto: req.headers["x-forwarded-proto"],
      protocol: req.protocol,
      originalUrl: req.originalUrl,
      nodeEnv: process.env.NODE_ENV,
      hasReplId: !!process.env.REPL_ID,
      hasSessionSecret: !!process.env.SESSION_SECRET,
      hasMongoUri: !!process.env.MONGODB_URI,
    });
  });

  // Simple proxy for oEmbed endpoints to avoid CORS issues from the browser.
  // Clients should call `/api/oembed?url=${encodeURIComponent(oembedUrl)}`
  app.get("/api/oembed", async (req: any, res) => {
    try {
      const target = req.query?.url;
      if (!target) return res.status(400).json({ message: "Missing url parameter" });
      const originalUrl = String(target);

      // 1. Check Cache
      const cached = await EmbedCache.findOne({ url: originalUrl });
      if (cached && cached.expiresAt > new Date()) {
        res.setHeader("Content-Type", "application/json");
        return res.json(cached.data);
      }

      // 2. Fetch Fresh Data
      let responseData: any = null;
      let provider = "unknown";

      // Use a standard browser User-Agent to avoid being blocked by sites like Giphy/Pinterest
      const userAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36";

      const initialResp = await fetch(originalUrl, { headers: { "User-Agent": userAgent }, redirect: "follow" });
      const finalUrl = initialResp.url || originalUrl;
      const initialContentType = (initialResp.headers.get("content-type") || "").toLowerCase();

      // Fallback: Check file extension if content-type is generic or missing
      const isImageExt = /\.(jpg|jpeg|png|gif|webp|bmp|svg)$/i.test(finalUrl.split('?')[0]);
      const isVideoExt = /\.(mp4|webm|ogg|mov)$/i.test(finalUrl.split('?')[0]);

      if (/\b(pin\.it|pinterest)\b/i.test(finalUrl)) {
        provider = "pinterest";
        try {
          const pinterestOembed = `https://widgets.pinterest.com/oembed.json/?url=${encodeURIComponent(finalUrl)}`;
          const oeResp = await fetch(pinterestOembed, { headers: { "User-Agent": userAgent } });
          const oeContentType = oeResp.headers.get("content-type") || "";
          if (oeResp.ok && oeContentType.includes("application/json")) {
            responseData = await oeResp.json();
            // Enhance the HTML for Pinterest's widget script if it's missing the data-pin-do
            if (responseData.html && !responseData.html.includes('data-pin-do')) {
              responseData.html = responseData.html.replace('<a ', '<a data-pin-do="embedPin" ');
            }
          }
        } catch (e) { /* ignore */ }

        if (!responseData) {
          const html = await initialResp.text();
          // Extract from JSON-LD or meta tags (existing logic)
          const ldRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
          let match;
          while ((match = ldRegex.exec(html)) !== null) {
            try {
              const parsed = JSON.parse(match[1]);

              // Helper to find image and video
              const extracted = (function findMedia(obj: any): { image: string | null, video: string | null } {
                if (!obj || typeof obj !== 'object') return { image: null, video: null };

                let image = null;
                let video = null;

                if (typeof obj.image === 'string') image = obj.image;
                if (obj.images_orig && typeof obj.images_orig.url === 'string') image = obj.images_orig.url;
                if (obj.imageLargeUrl && typeof obj.imageLargeUrl === 'string') image = obj.imageLargeUrl;

                if (typeof obj.contentUrl === 'string' && /\.(mp4|webm|mov)$/i.test(obj.contentUrl)) video = obj.contentUrl;
                if (typeof obj.video === 'string' && /\.(mp4|webm|mov)$/i.test(obj.video)) video = obj.video;
                if (obj.video && typeof obj.video.contentUrl === 'string') video = obj.video.contentUrl;

                if (image || video) return { image, video };

                for (const k of Object.keys(obj)) {
                  try {
                    const found = findMedia(obj[k]);
                    if (found.image && !image) image = found.image;
                    if (found.video && !video) video = found.video;
                    if (image && video) return { image, video };
                  } catch (e) { /* ignore */ }
                }
                return { image, video };
              })(parsed);

              if (extracted.image || extracted.video) {
                responseData = {
                  thumbnail_url: extracted.image || undefined,
                  video_url: extracted.video || undefined,
                  html: extracted.video ? `<video src="${extracted.video}" controls autoplay loop muted playsinline class="w-full rounded-lg"></video>` : undefined,
                  source: "json-ld",
                  type: extracted.video ? "video" : "image",
                  provider_name: "Pinterest"
                };
                break;
              }
            } catch (e) { /* ignore */ }
          }

          if (!responseData) {
            const imgMatch = html.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*content=["']([^"']+)["']/i);
            const vidMatch = html.match(/<meta[^>]+(?:property|name)=["'](?:og:video:secure_url|og:video|twitter:player:stream)["'][^>]*content=["']([^"']+)["']/i);

            if (imgMatch && imgMatch[1]) {
              const vidUrl = vidMatch ? vidMatch[1] : undefined;
              responseData = {
                thumbnail_url: imgMatch[1],
                video_url: vidUrl,
                html: vidUrl ? `<video src="${vidUrl}" controls autoplay loop muted playsinline class="w-full rounded-lg"></video>` : undefined,
                source: "og",
                type: vidUrl ? "video" : "image",
                provider_name: "Pinterest"
              };
            }
          }
        }
      } else {
        // Handle images/videos directly
        if (initialContentType.startsWith("image/") || isImageExt) {
          responseData = {
            thumbnail_url: finalUrl,
            type: "image",
            provider_name: "Image"
          };
          provider = "image";
        } else if (initialContentType.startsWith("video/") || isVideoExt) {
          responseData = {
            html: `<video src="${finalUrl}" controls class="w-full rounded-lg"></video>`,
            type: "video",
            provider_name: "Video"
          };
          provider = "video";
        } else if (initialContentType.includes("application/json")) {
          responseData = await initialResp.json();
          provider = responseData.provider_name || "json";
        } else {
          // If it's HTML, it might still have Open Graph tags we can use
          const text = await initialResp.text();
          // Try to find og:image or twitter:image
          const m = text.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*content=["']([^"']+)["']/i);
          if (m && m[1]) {
            responseData = {
              thumbnail_url: m[1],
              type: 'link',
              provider_name: 'OpenGraph'
            };
          } else {
            responseData = { html: text, contentType: initialContentType };
          }
        }
      }

      if (!responseData) {
        return res.status(404).json({ message: "Failed to resolve embed data" });
      }

      // 3. Save to Cache (expire in 7 days)
      try {
        await EmbedCache.findOneAndUpdate(
          { url: originalUrl },
          {
            data: responseData,
            provider,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
          },
          { upsert: true }
        );
      } catch (e) {
        console.error("Cache save error:", e);
      }

      res.setHeader("Content-Type", "application/json");
      return res.json(responseData);
    } catch (err) {
      console.error("oEmbed proxy error:", err);
      res.status(500).json({ message: "Failed to proxy oEmbed" });
    }
  });

  // Only set up platform-specific integrations (OIDC, object storage)
  // when the environment provides PLATFORM_ID or ISSUER_URL. This allows
  // running the server locally without Replit/platform services configured.
  if (process.env.PLATFORM_ID || process.env.ISSUER_URL) {
    await setupAuth(app);
    registerAuthRoutes(app);
    registerObjectStorageRoutes(app);
  }

  app.use("/api/collaborations", registerCollaborationRoutes);
  app.use("/api/profile", registerProfileRoutes);
  app.use("/api/folders", registerFolderRoutes);
  app.use("/api/projects", registerProjectMoveRoutes);
  app.use("/api/documents", registerDocumentRoutes);
  app.use("/api/ai", registerAIDraftRoutes);

  // Configure Google OAuth if credentials are present (works in dev with local session above)
  try {
    // setupGoogleAuth will return early if GOOGLE_CLIENT_ID/SECRET are not set
    const { setupGoogleAuth } = await import("./auth/google");
    // We'll set up Google OAuth after we know the actual port
    googleConfigured = true; // Mark as configured, will be set up after server starts
  } catch (err) {
    console.error("Failed to configure Google OAuth:", err);
  }

  app.use("/api/auth", authRoutes);

  // Universal Logout Route (Fallback for both GET links and POST hook calls)
  app.all("/api/logout", (req: any, res) => {
    const handleLogout = () => {
      if (req.session) {
        req.session.destroy(() => {
          res.clearCookie("connect.sid");
          res.clearCookie("refresh_token");
          if (req.method === "GET") {
            res.redirect("/");
          } else {
            res.json({ success: true });
          }
        });
      } else {
        res.clearCookie("refresh_token");
        res.clearCookie("connect.sid");
        if (req.method === "GET") res.redirect("/");
        else res.json({ success: true });
      }
    };

    if (typeof req.logout === 'function') {
      req.logout(handleLogout);
    } else {
      handleLogout();
    }
  });

  app.use("/api/projects", projectRoutes);
  app.use("/api/producer", producerRoutes);
  app.use("/api/vault", vaultRoutes);
  app.use("/api/clients", clientRoutes);
  app.use("/api/suppliers", supplierRoutes);
  app.use("/api/intake", intakeRoutes);
  app.use("/api/calendar", calendarRoutes);

  app.get("/api/creative/notes", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { date, limit } = req.query;
      const query: any = { userId };
      if (date) {
        const start = new Date(date);
        start.setHours(0, 0, 0, 0);
        const end = new Date(date);
        end.setHours(23, 59, 59, 999);
        query.date = { $gte: start, $lte: end };
      }
      let queryBuilder = CreativeNote.find(query).sort({ isPinned: -1, date: -1, sortOrder: 1, createdAt: -1 });
      if (limit) {
        queryBuilder = queryBuilder.limit(parseInt(limit as string));
      }
      const notes = await queryBuilder;
      res.json({
        notes: notes.map(n => {
          const obj = toId(n);
          return {
            ...obj,
            is_pinned: !!n.isPinned,
            tags: n.tags || [],
            sort_order: n.sortOrder ?? 0,
            folder_id: n.folderId ?? null,
            media_url: Array.isArray(n.mediaUrls) && n.mediaUrls.length > 0 ? n.mediaUrls[0] : null
          };
        })
      });
    } catch (error) {
      console.error("Failed to fetch notes:", error);
      res.status(500).json({ message: "Failed to fetch notes" });
    }
  });

  app.post("/api/creative/notes", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { category, content, media_url, tags, folder_id, date } = req.body;

      const maxNote = await CreativeNote.findOne({ userId }).sort({ sortOrder: -1 });
      const nextSortOrder = (maxNote?.sortOrder ?? -1) + 1;

      const note = await CreativeNote.create({
        userId,
        category: category || "ideas",
        content,
        mediaUrls: media_url ? [media_url] : [],
        tags: tags || [],
        sortOrder: nextSortOrder,
        folderId: folder_id ?? null,
        date: date ? new Date(date) : new Date(),
      });
      const obj = toId(note);
      res.json({ note: { ...obj, is_pinned: false, tags: note.tags || [], media_url: media_url || null, sort_order: note.sortOrder, folder_id: note.folderId ?? null, date: note.date } });
    } catch (error) {
      console.error("Failed to create note:", error);
      res.status(500).json({ message: "Failed to create note" });
    }
  });

  app.put("/api/creative/notes/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const existing = await CreativeNote.findById(req.params.id);
      if (!existing || existing.userId.toString() !== userId) {
        return res.status(404).json({ message: "Note not found" });
      }
      const { category, content, media_url, tags, folder_id, date } = req.body;
      const existingUrls = Array.isArray(existing.mediaUrls) ? existing.mediaUrls : [];
      const updateData: any = {
        category: category || existing.category,
        content: content || existing.content,
        mediaUrls: media_url !== undefined ? (media_url ? [media_url] : []) : existingUrls,
        tags: tags || existing.tags,
        updatedAt: new Date(),
      };
      if (date) updateData.date = new Date(date);
      if (folder_id !== undefined) updateData.folderId = folder_id;
      const note = await CreativeNote.findByIdAndUpdate(req.params.id, updateData, { new: true });
      const obj = toId(note);
      const returnUrl = Array.isArray(note!.mediaUrls) && note!.mediaUrls.length > 0 ? note!.mediaUrls[0] : null;
      res.json({ note: { ...obj, is_pinned: !!note!.isPinned, tags: note!.tags || [], media_url: returnUrl, folder_id: note!.folderId ?? null } });
    } catch (error) {
      console.error("Failed to update note:", error);
      res.status(500).json({ message: "Failed to update note" });
    }
  });

  app.delete("/api/creative/notes/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const existing = await CreativeNote.findById(req.params.id);
      if (!existing || existing.userId.toString() !== userId) {
        return res.status(404).json({ message: "Note not found" });
      }
      await CreativeNote.findByIdAndDelete(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to delete note:", error);
      res.status(500).json({ message: "Failed to delete note" });
    }
  });

  app.post("/api/creative/notes/:id/pin", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const existing = await CreativeNote.findById(req.params.id);
      if (!existing || existing.userId.toString() !== userId) {
        return res.status(404).json({ message: "Note not found" });
      }
      const note = await CreativeNote.findByIdAndUpdate(req.params.id, {
        isPinned: !existing.isPinned
      }, { new: true });
      const obj = toId(note);
      res.json({ note: { ...obj, is_pinned: !!note!.isPinned } });
    } catch (error) {
      console.error("Failed to toggle pin:", error);
      res.status(500).json({ message: "Failed to toggle pin" });
    }
  });

  app.post("/api/creative/notes/reorder", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { noteIds } = req.body;

      if (!Array.isArray(noteIds)) {
        return res.status(400).json({ message: "noteIds must be an array" });
      }

      const userNotes = await CreativeNote.find({ userId }, '_id');
      const userNoteIds = new Set(userNotes.map(n => n._id.toString()));

      for (const id of noteIds) {
        if (!userNoteIds.has(id.toString())) {
          return res.status(403).json({ message: "Unauthorized: Note does not belong to user" });
        }
      }

      const updates = noteIds.map((id: string, index: number) =>
        CreativeNote.updateOne({ _id: id, userId }, { sortOrder: index })
      );
      await Promise.all(updates);

      res.json({ success: true });
    } catch (error) {
      console.error("Failed to reorder notes:", error);
      res.status(500).json({ message: "Failed to reorder notes" });
    }
  });

  const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

  function isAdmin(req: any, res: any, next: any) {
    if (req.session?.isAdmin) {
      next();
    } else {
      res.status(401).json({ message: "Admin access required" });
    }
  }

  app.get("/api/admin/check", (req: any, res) => {
    if (req.session?.isAdmin) {
      res.json({ isAdmin: true });
    } else {
      res.status(401).json({ isAdmin: false });
    }
  });

  app.post("/api/admin/login", (req: any, res) => {
    const { password } = req.body;
    if (!ADMIN_PASSWORD) {
      return res.status(500).json({ message: "Admin password not configured" });
    }
    if (password === ADMIN_PASSWORD) {
      req.session.isAdmin = true;
      res.json({ success: true });
    } else {
      res.status(401).json({ message: "Invalid password" });
    }
  });

  app.post("/api/admin/logout", (req: any, res) => {
    req.session.isAdmin = false;
    res.json({ success: true });
  });

  app.get("/api/admin/users", isAdmin, async (req, res) => {
    try {
      const allUsers = await User.find().sort({ createdAt: -1 });
      res.json(allUsers.map(toId));
    } catch (error) {
      console.error("Failed to fetch users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  app.get("/api/admin/projects", isAdmin, async (req, res) => {
    try {
      const allProjects = await Project.find().sort({ createdAt: -1 });
      res.json(allProjects.map(toId));
    } catch (error) {
      console.error("Failed to fetch projects:", error);
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  app.get("/api/admin/stats", isAdmin, async (req, res) => {
    try {
      const totalUsers = await User.countDocuments();
      const allProjects = await Project.find();

      const projectsByStatus: Record<string, number> = {};
      allProjects.forEach(p => {
        projectsByStatus[p.status] = (projectsByStatus[p.status] || 0) + 1;
      });

      res.json({
        totalUsers,
        totalProjects: allProjects.length,
        projectsByStatus,
      });
    } catch (error) {
      console.error("Failed to fetch stats:", error);
      res.status(500).json({ message: "Failed to fetch stats" });
    }
  });

  // Documents API - save/list/get agreements generated by the Generator UI
  app.post("/api/documents", isAuthenticated, async (req: any, res) => {
    try {
      const { title, templateId, html, metadata, collaborators } = req.body;
      if (!title || !html) return res.status(400).json({ message: "Title and html are required" });
      const { StoredDocument } = await import("./shared/models/mongoose/Document");
      const doc = await StoredDocument.create({
        userId: req.user.claims.sub,
        title,
        templateId: templateId || null,
        html,
        metadata: metadata || {},
        collaborators: collaborators || [],
      });
      res.json({ success: true, document: toId(doc) });
    } catch (err) {
      console.error("Create document error:", err);
      res.status(500).json({ message: "Failed to save document" });
    }
  });

  // List documents with optional search + pagination
  app.get("/api/documents", isAuthenticated, async (req: any, res) => {
    try {
      const { q, page = "1", limit = "20" } = req.query;
      const pg = Math.max(1, parseInt(String(page) || "1"));
      const lim = Math.max(1, Math.min(100, parseInt(String(limit) || "20")));
      const skip = (pg - 1) * lim;
      const { StoredDocument } = await import("./shared/models/mongoose/Document");

      const baseFilter: any = { userId: req.user.claims.sub };
      if (q && String(q).trim()) {
        const re = new RegExp(String(q).trim(), "i");
        baseFilter.$or = [{ title: re }, { "metadata.formData.trackTitle": re }, { "metadata.formData.artistName": re }];
      }

      const [docs, total] = await Promise.all([
        StoredDocument.find(baseFilter).sort({ createdAt: -1 }).skip(skip).limit(lim),
        StoredDocument.countDocuments(baseFilter)
      ]);

      res.json({ documents: docs.map(toId), total, page: pg, limit: lim });
    } catch (err) {
      console.error("List documents error:", err);
      res.status(500).json({ message: "Failed to list documents" });
    }
  });

  app.get("/api/documents/:id", isAuthenticated, async (req: any, res) => {
    try {
      const { StoredDocument } = await import("./shared/models/mongoose/Document");
      const doc = await StoredDocument.findById(req.params.id);
      if (!doc || doc.userId.toString() !== req.user.claims.sub) return res.status(404).json({ message: "Not found" });
      res.json(toId(doc));
    } catch (err) {
      console.error("Get document error:", err);
      res.status(500).json({ message: "Failed to get document" });
    }
  });

  // Update (rename / update metadata)
  app.put("/api/documents/:id", isAuthenticated, async (req: any, res) => {
    try {
      const { title, metadata } = req.body;
      const { StoredDocument } = await import("./shared/models/mongoose/Document");
      const doc = await StoredDocument.findById(req.params.id);
      if (!doc || doc.userId.toString() !== req.user.claims.sub) return res.status(404).json({ message: "Not found" });
      if (title) doc.title = title;
      if (metadata) doc.metadata = metadata;
      await doc.save();
      res.json({ success: true, document: toId(doc) });
    } catch (err) {
      console.error("Update document error:", err);
      res.status(500).json({ message: "Failed to update document" });
    }
  });

  // Delete document
  app.delete("/api/documents/:id", isAuthenticated, async (req: any, res) => {
    try {
      const { StoredDocument } = await import("./shared/models/mongoose/Document");
      const doc = await StoredDocument.findById(req.params.id);
      if (!doc || doc.userId.toString() !== req.user.claims.sub) return res.status(404).json({ message: "Not found" });
      await StoredDocument.findByIdAndDelete(req.params.id);
      res.json({ success: true });
    } catch (err) {
      console.error("Delete document error:", err);
      res.status(500).json({ message: "Failed to delete document" });
    }
  });

  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await User.findById(userId);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      res.json({
        id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        profileImageUrl: user.profileImageUrl,
        role: user.role,
        businessName: user.businessName,
        displayName: user.displayName,
        boxCode: user.boxCode,
        authType: user.authType,
        walletAddress: (user as any).walletAddress
      });
    } catch (error) {
      console.error("Get user error:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // --- Web3 Wallet Integration ---
  app.post("/api/auth/wallet", isAuthenticated, async (req: any, res) => {
    try {
      const { walletAddress } = req.body;
      const currentUserId = (req as any).user?.claims?.sub || (req as any).user?._id?.toString();

      if (!currentUserId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const user = await User.findByIdAndUpdate(
        currentUserId,
        { walletAddress },
        { new: true }
      );

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      res.json({ message: "Wallet linked successfully", walletAddress: user.walletAddress });
    } catch (error) {
      console.error("Failed to link wallet:", error);
      res.status(500).json({ message: "Failed to link wallet" });
    }
  });

  // --- GRANR Sampler API ---
  app.get("/api/granr/sessions", isAuthenticated, async (req: any, res) => {
    try {
      const sessions = await GranrSession.find({ userId: req.user.claims.sub }).sort({ startedAt: -1 });
      res.json(sessions.map(toId));
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch GRANR sessions" });
    }
  });

  app.get("/api/granr/sessions/:id", isAuthenticated, async (req: any, res) => {
    try {
      const session = await GranrSession.findById(req.params.id);
      if (!session || session.userId !== req.user.claims.sub) {
        return res.status(404).json({ message: "Session not found" });
      }
      res.json(toId(session));
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch GRANR session" });
    }
  });

  app.post("/api/granr/sessions", isAuthenticated, async (req: any, res) => {
    try {
      const { name, lifespanHours, tasks } = req.body;
      const session = await GranrSession.create({
        userId: req.user.claims.sub,
        name,
        lifespanHours,
        tasks,
        status: 'alive',
        signalPct: 100,
        startedAt: new Date(),
        completedTasks: []
      });
      res.status(201).json(toId(session));
    } catch (error) {
      console.error("Failed to create GRANR session:", error);
      res.status(500).json({ message: "Failed to create GRANR session" });
    }
  });

  app.put("/api/granr/sessions/:id", isAuthenticated, async (req: any, res) => {
    try {
      const { status, signalPct, completedTasks } = req.body;
      const updates: any = {};
      if (status) updates.status = status;
      if (signalPct !== undefined) updates.signalPct = signalPct;
      if (completedTasks) updates.completedTasks = completedTasks;

      const session = await GranrSession.findOneAndUpdate(
        { _id: req.params.id, userId: req.user.claims.sub },
        updates,
        { new: true }
      );

      if (!session) return res.status(404).json({ message: "Session not found" });
      res.json(toId(session));
    } catch (error) {
      res.status(500).json({ message: "Failed to update GRANR session" });
    }
  });

  app.put("/api/granr/user", isAuthenticated, async (req: any, res) => {
    try {
      const { orbs, wayfinderLevel, tarnishedCount } = req.body;
      const updates: any = {};
      if (orbs !== undefined) updates.orbs = orbs;
      if (wayfinderLevel !== undefined) updates.wayfinderLevel = wayfinderLevel;
      if (tarnishedCount !== undefined) updates.tarnishedCount = tarnishedCount;

      const user = await User.findByIdAndUpdate(
        req.user.claims.sub,
        updates,
        { new: true }
      );

      if (!user) return res.status(404).json({ message: "User not found" });
      res.json(toId(user));
    } catch (error) {
      res.status(500).json({ message: "Failed to update GRANR user state" });
    }
  });

  const possiblePaths = [
    path.resolve(__dirname, "..", "public"),
    path.resolve(__dirname, "..", "dist", "public"),
    path.resolve(process.cwd(), "dist", "public"),
    path.resolve(process.cwd(), "wayfinder_app-v2", "dist", "public"),
  ];
  const fs = await import("fs");
  const publicDir = possiblePaths.find(p => fs.existsSync(path.join(p, "index.html")));
  if (publicDir) {
    app.use(express.static(publicDir, { maxAge: "1d" }));

    // SPA Fallback: Serve index.html for any unknown non-API routes
    app.get("*", (req: any, res: any) => {
      if (req.path.startsWith("/api/")) {
        return res.status(404).json({ message: "API endpoint not found" });
      }
      res.sendFile(path.join(publicDir, "index.html"));
    });
  } else {
    console.log("No public directory found - serving API only");
  }

  app.use((err: any, _req: any, res: any, _next: any) => {
    console.error("Unhandled error:", err?.message || String(err));
    if (!res.headersSent) {
      res.status(500).json({ message: "Internal Server Error" });
    }
  });

  const requestedPort = process.env.PORT ? parseInt(process.env.PORT) : 61234;
  const server = http.createServer(app);
  server.on("error", (err: any) => {
    if (err && err.code === "EADDRINUSE") {
      console.log(`Requested port ${requestedPort ?? '(not set)'} is already in use — server not started`);
      process.exit(1);
    }
    console.error("Server error:", err?.message || String(err));
    process.exit(1);
  });
  server.listen(requestedPort ?? 0, "0.0.0.0", async () => {
    const addr: any = server.address();
    const actualPort = addr && addr.port ? addr.port : '(unknown)';

    // Update frontend .env file with the actual backend port
    try {
      const frontendEnvPath = path.join(__dirname, '..', 'frontend', '.env');
      const backendUrl = `http://localhost:${actualPort}`;
      const envContent = `# This file is automatically updated by backend startup
VITE_BACKEND_URL=${backendUrl}
`;
      fs.writeFileSync(frontendEnvPath, envContent);
      console.log(`Updated frontend .env with backend URL: ${backendUrl}`);
    } catch (err) {
      console.error("Failed to update frontend .env:", err);
    }

    // Set up Google OAuth with actual port
    if (googleConfigured) {
      try {
        const { setupGoogleAuth } = await import("./auth/google");
        const enabled = setupGoogleAuth(app, actualPort);
        if (!enabled) googleConfigured = false;
      } catch (err) {
        console.error("Failed to set up Google OAuth after server start:", err);
        googleConfigured = false;
      }
    }

    const parts: string[] = [];
    if (mongoConnected) parts.push("MongoDB connected");
    if (passportEnabled) parts.push("Passport enabled");
    if (googleConfigured) parts.push("Google OAuth configured");
    const summary = parts.length ? ` — ${parts.join(' | ')}` : '';
    console.log(`Server running on port ${actualPort}${summary}`);
  });
}

main().catch((err) => console.error("Startup error:", err?.message || String(err)));