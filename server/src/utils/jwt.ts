import jwt, { type SignOptions } from "jsonwebtoken";

import { env } from "../config/env.ts";
import { AppError } from "./AppError.ts";

// Vérifiés à la signature ET à la vérification : un token émis pour un autre
// service avec le même secret est refusé
const ISSUER = "collabtask-api";
const AUDIENCE = "collabtask-client";

export type UserRole = "USER" | "ADMIN";

export type AccessTokenPayload = {
    sub: string; // id de l'utilisateur
    role: UserRole;
    iat: number; // date d'émission (secondes)
    iat_ms?: number; // date d'émission (millisecondes)
    exp: number; // date d'expiration (secondes)
};

/**
 * Date d'émission du token en millisecondes.
 * iat (standard JWT) n'est précis qu'à la seconde : un token émis dans la même seconde
 * qu'un changement de mot de passe ne serait pas détecté comme antérieur.
 */
export function issuedAtMs(payload: AccessTokenPayload): number {
    return typeof payload.iat_ms === "number" ? payload.iat_ms : payload.iat * 1000;
}

/**
 * Crée un access token JWT de courte durée (15 min par défaut).
 */
export function signAccessToken(user: { id: string; role: UserRole }): string {
    return jwt.sign({ role: user.role, iat_ms: Date.now() }, env.JWT_ACCESS_SECRET, {
        algorithm: "HS256",
        subject: user.id,
        issuer: ISSUER,
        audience: AUDIENCE,
        expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions["expiresIn"],
    });
}

/**
 * Vérifie un access token.
 * - expiré   → 401 TOKEN_EXPIRED : le front doit appeler /api/auth/refresh
 * - invalide → 401 TOKEN_INVALID : le front doit renvoyer vers la connexion
 */
export function verifyAccessToken(token: string): AccessTokenPayload {
    try {
        const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
            algorithms: ["HS256"], // bloque l'attaque "alg: none"
            issuer: ISSUER,
            audience: AUDIENCE,
        });

        if (typeof payload === "string" || !payload.sub || !payload.iat) {
            throw new AppError(401, "TOKEN_INVALID", "Token invalide");
        }

        return payload as AccessTokenPayload;
    } catch (error) {
        if (error instanceof AppError) throw error;
        if (error instanceof jwt.TokenExpiredError) {
            throw new AppError(401, "TOKEN_EXPIRED", "Le token a expiré");
        }
        throw new AppError(401, "TOKEN_INVALID", "Token invalide");
    }
}

/**
 * Durée de vie de l'access token en secondes (renvoyée au front avec le token).
 */
export function accessTokenTtlSeconds(): number {
    const value = Number.parseInt(env.JWT_ACCESS_EXPIRES_IN, 10);
    const unit = env.JWT_ACCESS_EXPIRES_IN.slice(-1);
    const factor = { s: 1, m: 60, h: 3600, d: 86400 }[unit] ?? 1;
    return value * factor;
}
