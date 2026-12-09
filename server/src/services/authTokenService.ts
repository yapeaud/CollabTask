import crypto from "node:crypto";

import prisma from "../../app/lib/prisma.ts";
import type { AuthTokenType } from "../../app/generated/prisma/client.ts";
import { AppError } from "../utils/AppError.ts";
import { hashToken } from "./tokenService.ts";

// Durée de validité des liens envoyés par email
export const AUTH_TOKEN_TTL_MS: Record<AuthTokenType, number> = {
    EMAIL_VERIFICATION: 24 * 60 * 60 * 1000, // 24 h
    PASSWORD_RESET: 60 * 60 * 1000, // 1 h
};

/**
 * Crée un token à usage unique envoyé par email (vérification ou réinitialisation).
 * Les tokens du même type encore valides sont annulés : seul le dernier lien fonctionne.
 * Seul le hash SHA-256 est stocké ; le token en clair n'existe que dans l'email.
 */
export async function createAuthToken(userId: string, type: AuthTokenType): Promise<string> {
    const token = crypto.randomBytes(32).toString("base64url");
    const now = new Date();

    await prisma.$transaction([
        prisma.authToken.updateMany({
            where: { userId, type, usedAt: null },
            data: { usedAt: now },
        }),
        prisma.authToken.create({
            data: {
                tokenHash: hashToken(token),
                type,
                userId,
                expiresAt: new Date(now.getTime() + AUTH_TOKEN_TTL_MS[type]),
            },
        }),
    ]);

    return token;
}

/**
 * Consomme un token : vérifie son type, qu'il n'a pas servi et qu'il n'a pas expiré.
 * La consommation est atomique : deux requêtes simultanées avec le même lien
 * ne peuvent pas réussir toutes les deux.
 * Renvoie l'id de l'utilisateur concerné.
 *
 * Une seule erreur pour tous les cas (inconnu, déjà utilisé, expiré) :
 * le client n'a pas besoin de savoir pourquoi, il doit redemander un lien.
 */
export async function consumeAuthToken(token: string, type: AuthTokenType): Promise<string> {
    const tokenHash = hashToken(token);

    const { count } = await prisma.authToken.updateMany({
        where: { tokenHash, type, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
    });

    if (count === 0) {
        throw new AppError(
            400,
            "INVALID_OR_EXPIRED_TOKEN",
            "Ce lien est invalide ou a expiré, veuillez en demander un nouveau"
        );
    }

    const stored = await prisma.authToken.findUniqueOrThrow({
        where: { tokenHash },
        select: { userId: true },
    });
    return stored.userId;
}
