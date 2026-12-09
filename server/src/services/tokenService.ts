import crypto from "node:crypto";

import prisma from "../../app/lib/prisma.ts";
import { env } from "../config/env.ts";
import { AppError } from "../utils/AppError.ts";

/**
 * Informations sur l'appareil, enregistrées avec chaque session.
 */
export type SessionMeta = {
    userAgent?: string;
    ip?: string;
};

/**
 * SHA-256 d'un token. Seul ce hash est stocké en base :
 * une fuite de la base ne donne aucun token utilisable.
 */
export function hashToken(token: string): string {
    return crypto.createHash("sha256").update(token).digest("hex");
}

/**
 * Crée un refresh token opaque (384 bits aléatoires) et l'enregistre (hashé).
 * - familyId absent : nouvelle session (connexion, inscription)
 * - familyId fourni : rotation au sein d'une session existante
 */
export async function issueRefreshToken(
    userId: string,
    meta: SessionMeta = {},
    familyId: string = crypto.randomUUID()
): Promise<string> {
    const token = crypto.randomBytes(48).toString("base64url");
    // Horloge du serveur Node (et non de PostgreSQL) : comparée à passwordChangedAt,
    // elle aussi posée par Node, dans rotateRefreshToken
    const now = new Date();

    await prisma.refreshToken.create({
        data: {
            tokenHash: hashToken(token),
            familyId,
            userId,
            userAgent: meta.userAgent?.slice(0, 255),
            ip: meta.ip,
            createdAt: now,
            expiresAt: new Date(
                now.getTime() + env.JWT_REFRESH_EXPIRES_IN_DAYS * 24 * 60 * 60 * 1000
            ),
        },
    });

    return token;
}

/**
 * Révoque toute une session (tous les tokens d'une même famille).
 */
export async function revokeFamily(familyId: string): Promise<void> {
    await prisma.refreshToken.updateMany({
        where: { familyId, revokedAt: null },
        data: { revokedAt: new Date() },
    });
}

/**
 * Révoque toutes les sessions d'un utilisateur.
 */
export async function revokeAllUserTokens(userId: string): Promise<number> {
    const { count } = await prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
    });
    return count;
}

/**
 * Consomme un refresh token et en émet un nouveau dans la même famille (rotation).
 *
 * Détection de vol : si un token déjà consommé est présenté à nouveau, c'est
 * qu'une autre personne en possède une copie. Toute la famille est alors révoquée :
 * le voleur ET l'utilisateur légitime doivent se reconnecter.
 */
export async function rotateRefreshToken(token: string, meta: SessionMeta = {}) {
    const stored = await prisma.refreshToken.findUnique({
        where: { tokenHash: hashToken(token) },
        include: {
            user: { select: { id: true, role: true, passwordChangedAt: true } },
        },
    });

    if (!stored) {
        throw new AppError(401, "REFRESH_INVALID", "Session invalide, veuillez vous reconnecter");
    }

    if (stored.revokedAt) {
        await revokeFamily(stored.familyId);
        throw new AppError(401, "REFRESH_REUSED", "Session invalide, veuillez vous reconnecter");
    }

    if (stored.expiresAt <= new Date()) {
        throw new AppError(401, "REFRESH_EXPIRED", "Session expirée, veuillez vous reconnecter");
    }

    // Session ouverte avant le dernier changement de mot de passe
    if (stored.user.passwordChangedAt && stored.createdAt < stored.user.passwordChangedAt) {
        await revokeFamily(stored.familyId);
        throw new AppError(401, "REFRESH_REVOKED", "Session expirée, veuillez vous reconnecter");
    }

    // Consommation atomique : si deux requêtes utilisent le même token en même temps,
    // une seule réussit, l'autre est traitée comme une réutilisation
    const { count } = await prisma.refreshToken.updateMany({
        where: { id: stored.id, revokedAt: null },
        data: { revokedAt: new Date() },
    });
    if (count === 0) {
        await revokeFamily(stored.familyId);
        throw new AppError(401, "REFRESH_REUSED", "Session invalide, veuillez vous reconnecter");
    }

    const refreshToken = await issueRefreshToken(stored.userId, meta, stored.familyId);

    return { user: { id: stored.user.id, role: stored.user.role }, refreshToken };
}

/**
 * Déconnexion d'un appareil : révoque la session liée à ce refresh token.
 * Ne lève jamais d'erreur (un token inconnu ou déjà révoqué ne change rien).
 */
export async function revokeRefreshToken(token: string): Promise<void> {
    const stored = await prisma.refreshToken.findUnique({
        where: { tokenHash: hashToken(token) },
        select: { familyId: true },
    });
    if (stored) await revokeFamily(stored.familyId);
}

/**
 * Supprime les tokens expirés ou révoqués depuis plus de 7 jours.
 * Les tokens révoqués récents sont conservés pour la détection de réutilisation.
 */
export async function purgeStaleRefreshTokens(): Promise<number> {
    const limit = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const { count } = await prisma.refreshToken.deleteMany({
        where: {
            OR: [{ expiresAt: { lt: new Date() } }, { revokedAt: { lt: limit } }],
        },
    });
    return count;
}
