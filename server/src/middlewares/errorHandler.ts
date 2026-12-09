import type { ErrorRequestHandler, RequestHandler, Response } from "express";
import { ZodError } from "zod";

import { Prisma } from "../../app/generated/prisma/client.ts";
import { env } from "../config/env.ts";
import { AppError } from "../utils/AppError.ts";

// Format unique de toutes les réponses d'erreur de l'API
function sendError(
    res: Response,
    status: number,
    code: string,
    message: string,
    details?: unknown
): void {
    res.status(status).json({
        error: { code, message, ...(details !== undefined && { details }) },
    });
}

/**
 * Route inconnue : placé après toutes les routes, avant errorHandler.
 */
export const notFoundHandler: RequestHandler = (req) => {
    throw new AppError(
        404,
        "ROUTE_NOT_FOUND",
        `Route ${req.method} ${req.originalUrl} introuvable`
    );
};

/**
 * Gestionnaire d'erreurs global.
 * Express 5 y transmet automatiquement les erreurs levées dans les handlers async.
 */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    // Erreur métier levée volontairement
    if (err instanceof AppError) {
        sendError(res, err.status, err.code, err.message, err.details);
        return;
    }

    // Données invalides (validation Zod)
    if (err instanceof ZodError) {
        sendError(
            res,
            400,
            "VALIDATION_ERROR",
            "Les données envoyées sont invalides",
            err.issues.map((issue) => ({
                path: issue.path.join("."),
                message: issue.message,
            }))
        );
        return;
    }

    // Erreurs Prisma connues
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
        if (err.code === "P2002") {
            sendError(res, 409, "CONFLICT", "Cette ressource existe déjà");
            return;
        }
        if (err.code === "P2025") {
            sendError(res, 404, "NOT_FOUND", "Ressource introuvable");
            return;
        }
    }

    // JSON mal formé ou trop volumineux (erreurs de express.json)
    if (err?.type === "entity.parse.failed") {
        sendError(res, 400, "INVALID_JSON", "Le corps de la requête n'est pas un JSON valide");
        return;
    }
    if (err?.type === "entity.too.large") {
        sendError(res, 413, "PAYLOAD_TOO_LARGE", "Le corps de la requête est trop volumineux");
        return;
    }

    // Erreur inattendue : détail dans les logs, jamais la stack en production
    console.error(err);
    sendError(
        res,
        500,
        "INTERNAL_ERROR",
        "Une erreur interne est survenue",
        env.NODE_ENV !== "production" && err instanceof Error ? err.stack : undefined
    );
};
