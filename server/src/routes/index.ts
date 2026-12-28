import { Router } from "express";

import prisma from "../../app/lib/prisma.ts";
import authRoutes from "./auth.routes.ts";
import projectRoutes from "./projects.routes.ts";
import userRoutes from "./users.routes.ts";
import notifRoutes from "./notif.routes.ts"

// Routeur principal de l'API, monté sur /api dans app.ts
const router = Router();

// Vérifie que l'API et la base de données répondent
router.get("/", async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", database: "ok" });
});

// Routes d'authentification
router.use("/auth", authRoutes);

// Projets, membres et tâches (protégés par les permissions de projet)
router.use("/projects", projectRoutes);

// Routes du système de notifications 
router.use("/notifs",notifRoutes);

// Administration des utilisateurs (rôle global ADMIN)
router.use("/users", userRoutes);

export default router;
