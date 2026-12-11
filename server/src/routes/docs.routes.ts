import { readFileSync } from "node:fs";
import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import YAML from "yaml";

// Spécification OpenAPI : server/docs/openapi.yaml (lue une fois au démarrage)
export const openApiSpec = YAML.parse(
    readFileSync(new URL("../../docs/openapi.yaml", import.meta.url), "utf8")
) as Record<string, unknown>;

/**
 * Documentation de l'API, montée sur /api/docs :
 * - /api/docs              : interface Swagger UI
 * - /api/docs/openapi.json : spécification brute (pour Postman, Insomnia, génération de client...)
 */
const router = Router();

// CSP adaptée à Swagger UI (styles en ligne, images data:).
// Remplace celle de helmet sur ces pages uniquement, sans "upgrade-insecure-requests"
// qui casserait le chargement des fichiers en HTTP local.
router.use((_req, res, next) => {
    res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'"
    );
    next();
});

router.get("/openapi.json", (_req, res) => {
    res.json(openApiSpec);
});

router.use(
    "/",
    swaggerUi.serve,
    swaggerUi.setup(openApiSpec, {
        customSiteTitle: "CollabTask API",
        swaggerOptions: {
            // Garde le token saisi dans "Authorize" après un rechargement de la page
            persistAuthorization: true,
            // Envoie le cookie de refresh token avec les requêtes "Try it out"
            withCredentials: true,
            docExpansion: "list",
            tagsSorter: "alpha",
        },
    })
);

export default router;
