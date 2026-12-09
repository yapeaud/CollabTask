// Charge le fichier .env avant toute lecture de process.env
// (nécessaire aussi quand app.ts est importé directement, par exemple dans les tests)
import "dotenv/config";

import { z } from "zod";

// Une variable présente mais vide (ex: "PORT=") est traitée comme absente
const optional = <T extends z.ZodType>(schema: T) =>
    z.preprocess((value) => (value === "" ? undefined : value), schema);

/**
 * Schéma des variables d'environnement.
 * Le serveur refuse de démarrer si une variable obligatoire est absente ou invalide.
 */
const envSchema = z.object({
    NODE_ENV: optional(
        z.enum(["development", "test", "production"]).default("development")
    ),
    PORT: optional(z.coerce.number().int().positive().default(3000)),
    DATABASE_URL: z.string().min(1, "DATABASE_URL est obligatoire"),
    // Secret de signature des access tokens (générer : openssl rand -base64 64)
    JWT_ACCESS_SECRET: z
        .string()
        .min(32, "JWT_ACCESS_SECRET doit contenir au moins 32 caractères"),
    // Durée de vie de l'access token (format "15m", "1h", "30s"...)
    JWT_ACCESS_EXPIRES_IN: optional(
        z
            .string()
            .regex(/^\d+[smhd]$/, 'Format attendu : nombre + s, m, h ou d (ex: "15m")')
            .default("15m")
    ),
    // Durée de vie du refresh token, en jours (renouvelée à chaque rotation)
    JWT_REFRESH_EXPIRES_IN_DAYS: optional(z.coerce.number().int().min(1).max(365).default(30)),
    // SameSite du cookie de refresh token :
    // "strict" si le front et l'API sont sur le même site (ex: app.domaine.com + api.domaine.com),
    // "none" s'ils sont sur des domaines différents (le cookie est alors forcément Secure)
    REFRESH_COOKIE_SAMESITE: optional(z.enum(["strict", "lax", "none"]).default("strict")),
    // Coût de bcrypt (12 en production, peut être abaissé dans les tests)
    BCRYPT_SALT_ROUNDS: optional(z.coerce.number().int().min(4).max(15).default(12)),
    // Liste des URLs du front autorisées par CORS, séparées par des virgules
    FRONTEND_URLS: optional(
        z
            .string()
            .default("")
            .transform((value) =>
                value
                    .split(",")
                    .map((url) => url.trim())
                    .filter(Boolean)
            )
    ),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
    console.error(
        "Variables d'environnement invalides :\n" + z.prettifyError(parsed.error)
    );
    process.exit(1);
}

export const env = parsed.data;
