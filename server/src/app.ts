// Importe Express et les types utilisés pour les routes
import express, { type Request, type Response } from "express";
import helmet from "helmet";
import cors from "cors";
import morgan from "morgan";
import cookieParser from "cookie-parser";

import { env } from "./config/env.ts";
import apiRouter from "./routes/index.ts";
import docsRouter from "./routes/docs.routes.ts";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler.ts";

// Crée l'application Express
const app = express();

// En-têtes HTTP de sécurité (désactive aussi X-Powered-By)
app.use(helmet());

// CORS : seules les URLs listées dans FRONTEND_URLS sont autorisées.
// credentials: true est nécessaire pour que le navigateur envoie le cookie du refresh token.
app.use(
    cors({
        origin: env.FRONTEND_URLS,
        credentials: true,
    })
);

// Logs des requêtes HTTP (désactivés pendant les tests)
if (env.NODE_ENV !== "test") {
    app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));
}

// Permet de lire le corps des requêtes au format JSON (taille limitée)
app.use(express.json({ limit: "100kb" }));

// Permet de lire les cookies (refresh token)
app.use(cookieParser());

// Route de test pour vérifier que l'API répond
app.get("/", (_req: Request, res: Response) => {
    res.json({ message: "API CollabTask opérationnelle" });
});

// Documentation de l'API (Swagger UI), désactivée par défaut en production
if (env.API_DOCS_ENABLED) {
    app.use("/api/docs", docsRouter);
}

// Routes de l'API
app.use("/api", apiRouter);

// Route inconnue puis gestion centralisée des erreurs (toujours en dernier)
app.use(notFoundHandler);
app.use(errorHandler);

// Exporte l'application pour qu'elle soit démarrée dans server.ts
export default app;
