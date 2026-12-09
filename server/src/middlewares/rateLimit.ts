import type { Request } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";

import { env } from "../config/env.ts";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

// ─────────────────────────────────────────────
// Clés de regroupement des requêtes
// ─────────────────────────────────────────────

// ipKeyGenerator regroupe les adresses IPv6 par sous-réseau /56
const byIp = (req: Request) => ipKeyGenerator(req.ip ?? "");

const emailOf = (req: Request) => String(req.body?.email ?? "").trim().toLowerCase();

const byIpAndEmail = (req: Request) => `${byIp(req)}:${emailOf(req)}`;

// Pour les routes authentifiées (à placer après authenticate)
const byUser = (req: Request) => `user:${req.user?.id ?? byIp(req)}`;

/**
 * Crée un limiteur avec le format d'erreur de l'API.
 * Les limiteurs sont désactivés pendant les tests automatisés.
 */
function createLimiter(options: {
    windowMs: number;
    limit: number;
    keyGenerator?: (req: Request) => string;
    skipSuccessfulRequests?: boolean;
    code?: string;
    message?: string;
}) {
    return rateLimit({
        windowMs: options.windowMs,
        limit: options.limit,
        keyGenerator: options.keyGenerator ?? byIp,
        skipSuccessfulRequests: options.skipSuccessfulRequests ?? false,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        skip: () => env.NODE_ENV === "test",
        message: {
            error: {
                code: options.code ?? "TOO_MANY_REQUESTS",
                message: options.message ?? "Trop de requêtes, réessayez plus tard",
            },
        },
    });
}

// ─────────────────────────────────────────────
// Limiteurs
// ─────────────────────────────────────────────

/**
 * Connexion : 5 échecs maximum par IP + email sur 15 minutes.
 * Les connexions réussies ne sont pas comptées.
 */
export const loginLimiter = createLimiter({
    windowMs: 15 * MINUTE,
    limit: 5,
    keyGenerator: byIpAndEmail,
    skipSuccessfulRequests: true,
    code: "TOO_MANY_ATTEMPTS",
    message: "Trop de tentatives, réessayez dans 15 minutes",
});

/**
 * Renouvellement de session : 30 requêtes maximum par IP et par minute.
 * Large pour un usage normal (un appel toutes les 15 min par onglet),
 * mais bloque les tentatives de deviner un refresh token.
 */
export const refreshLimiter = createLimiter({ windowMs: MINUTE, limit: 30 });

/**
 * Inscription : 10 comptes maximum par IP et par heure.
 */
export const registerLimiter = createLimiter({ windowMs: HOUR, limit: 10 });

/**
 * Mot de passe oublié : 3 demandes par email et par heure (évite d'inonder
 * une boîte mail), et 20 par IP et par heure (évite de balayer des emails).
 */
export const forgotPasswordEmailLimiter = createLimiter({
    windowMs: HOUR,
    limit: 3,
    keyGenerator: (req) => `forgot:${emailOf(req)}`,
});
export const forgotPasswordIpLimiter = createLimiter({ windowMs: HOUR, limit: 20 });

/**
 * Liens reçus par email (vérification, réinitialisation) :
 * 20 essais par IP sur 15 minutes, pour bloquer les tentatives de deviner un token.
 */
export const emailTokenLimiter = createLimiter({ windowMs: 15 * MINUTE, limit: 20 });

/**
 * Renvoi de l'email de vérification : 3 par utilisateur et par heure.
 */
export const resendVerificationLimiter = createLimiter({
    windowMs: HOUR,
    limit: 3,
    keyGenerator: byUser,
});

/**
 * Changement de mot de passe : 5 échecs par utilisateur sur 15 minutes
 * (protège le mot de passe actuel si un access token est volé).
 */
export const changePasswordLimiter = createLimiter({
    windowMs: 15 * MINUTE,
    limit: 5,
    keyGenerator: byUser,
    skipSuccessfulRequests: true,
    code: "TOO_MANY_ATTEMPTS",
    message: "Trop de tentatives, réessayez dans 15 minutes",
});
