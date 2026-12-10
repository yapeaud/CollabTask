import type { RequestHandler } from "express";

import prisma from "../../app/lib/prisma.ts";
import type { ProjectRole } from "../../app/generated/prisma/client.ts";
import { can, type Action, type Resource } from "../auth/permissions.ts";
import { AppError } from "../utils/AppError.ts";

/**
 * Vérifie l'accès au projet de l'URL (:projectId) et la permission demandée.
 * À placer après authenticate. Pose req.membership pour la suite.
 *
 * - Non-membre (ou projet inexistant) → 404 PROJECT_NOT_FOUND
 *   (et non 403 : on ne révèle pas l'existence d'un projet aux non-membres)
 * - Membre sans la permission → 403 FORBIDDEN
 * - ADMIN global → accès complet, comme un OWNER
 *
 * Plusieurs actions = au moins une suffit. Exemple : ("task", "update", "updateOwn")
 * laisse passer un MEMBER ; le service vérifie ensuite qu'il est propriétaire de la tâche.
 */
export const requireProjectPermission =
    <R extends Resource>(resource: R, ...actions: Action<R>[]): RequestHandler =>
    async (req, _res, next) => {
        const user = req.user;
        if (!user) throw new AppError(401, "TOKEN_MISSING", "Authentification requise");

        const projectId = req.params.projectId;
        if (typeof projectId !== "string" || projectId.length === 0) {
            throw new AppError(404, "PROJECT_NOT_FOUND", "Projet introuvable");
        }

        let role: ProjectRole;
        let viaAdmin = false;

        if (user.role === "ADMIN") {
            const project = await prisma.project.findUnique({
                where: { id: projectId },
                select: { id: true },
            });
            if (!project) throw new AppError(404, "PROJECT_NOT_FOUND", "Projet introuvable");
            role = "OWNER";
            viaAdmin = true;
        } else {
            const membership = await prisma.projectMember.findUnique({
                where: { projectId_userId: { projectId, userId: user.id } },
                select: { role: true },
            });
            if (!membership) throw new AppError(404, "PROJECT_NOT_FOUND", "Projet introuvable");
            role = membership.role;
        }

        if (!actions.some((action) => can(role, resource, action))) {
            throw new AppError(403, "FORBIDDEN", "Vous n'avez pas les droits pour cette action");
        }

        req.membership = { projectId, role, viaAdmin };
        next();
    };
