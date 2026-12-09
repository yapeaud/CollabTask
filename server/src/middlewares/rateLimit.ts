import { ipKeyGenerator, rateLimit } from "express-rate-limit";

import { env } from "../config/env.ts";

// Désactivé pendant les tests automatisés
const skip = () => env.NODE_ENV === "test";

/**
 * Connexion : 5 échecs maximum par IP + email sur 15 minutes.
 * Les connexions réussies ne sont pas comptées.
 */
export const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip,
    // ipKeyGenerator regroupe les adresses IPv6 par sous-réseau /56
    keyGenerator: (req) =>
        `${ipKeyGenerator(req.ip ?? "")}:${String(req.body?.email ?? "").trim().toLowerCase()}`,
    message: {
        error: {
            code: "TOO_MANY_ATTEMPTS",
            message: "Trop de tentatives, réessayez dans 15 minutes",
        },
    },
});

/**
 * Renouvellement de session : 30 requêtes maximum par IP et par minute.
 * Large pour un usage normal (un appel toutes les 15 min par onglet),
 * mais bloque les tentatives de deviner un refresh token.
 */
export const refreshLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip,
    message: {
        error: {
            code: "TOO_MANY_REQUESTS",
            message: "Trop de requêtes, réessayez plus tard",
        },
    },
});

/**
 * Inscription : 10 comptes maximum par IP et par heure.
 */
export const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip,
    message: {
        error: {
            code: "TOO_MANY_REQUESTS",
            message: "Trop de requêtes, réessayez plus tard",
        },
    },
});
