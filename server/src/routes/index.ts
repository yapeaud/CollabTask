import { Router } from "express";

import prisma from "../../app/lib/prisma.ts";
import authRoutes from "./auth.routes.ts";

// Routeur principal de l'API, monté sur /api dans app.ts
const router = Router();

// Vérifie que l'API et la base de données répondent
router.get("/", async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", database: "ok" });
});

// Routes d'authentification
router.use("/auth", authRoutes);

export default router;
