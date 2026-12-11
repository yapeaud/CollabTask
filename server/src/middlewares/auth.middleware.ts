import type { RequestHandler } from "express";

import prisma from "../../app/lib/prisma.ts";
import { AppError } from "../utils/AppError.ts";
import { issuedAtMs, verifyAccessToken, type UserRole } from "../utils/jwt.ts";

/**
 * Vérifie l'access token envoyé dans l'en-tête Authorization: Bearer <token>
 * et pose req.user.
 *
 * Erreurs possibles (toutes en 401) :
 * - TOKEN_MISSING : pas d'en-tête Bearer
 * - TOKEN_EXPIRED : token expiré → le front appelle /api/auth/refresh
 * - TOKEN_INVALID : signature, émetteur ou utilisateur invalide
 * - TOKEN_REVOKED : token émis avant le dernier changement de mot de passe
 */
export const authenticate: RequestHandler = async (req, _res, next) => {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
        throw new AppError(401, "TOKEN_MISSING", "Authentification requise");
    }

    const payload = verifyAccessToken(header.slice("Bearer ".length).trim());

    // Lecture en base : un compte supprimé ou un rôle modifié est pris en compte immédiatement
    const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, role: true, emailVerifiedAt: true, passwordChangedAt: true },
    });
    if (!user) {
        throw new AppError(401, "TOKEN_INVALID", "Token invalide");
    }

    // Comparaison à la milliseconde (claim iat_ms) : un token émis juste avant
    // le changement de mot de passe, même dans la même seconde, est refusé
    if (user.passwordChangedAt && issuedAtMs(payload) < user.passwordChangedAt.getTime()) {
        throw new AppError(401, "TOKEN_REVOKED", "Session expirée, veuillez vous reconnecter");
    }

    req.user = {
        id: user.id,
        role: user.role,
        emailVerified: user.emailVerifiedAt !== null,
    };
    next();
};

/**
 * Exige un rôle global. À placer après authenticate.
 * Exemple : router.get("/admin/users", authenticate, requireRole("ADMIN"), ...)
 */
export const requireRole =
    (...roles: UserRole[]): RequestHandler =>
    (req, _res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            throw new AppError(403, "FORBIDDEN", "Accès refusé");
        }
        next();
    };

/**
 * Exige un email vérifié. À placer après authenticate.
 */
export const requireVerifiedEmail: RequestHandler = (req, _res, next) => {
    if (!req.user?.emailVerified) {
        throw new AppError(403, "EMAIL_NOT_VERIFIED", "Veuillez vérifier votre adresse email");
    }
    next();
};
