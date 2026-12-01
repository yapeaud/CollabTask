// Importe Express et les types utilisés pour les routes
import express, { type Request, type Response } from "express";

// Crée l'application Express
const app = express();

// Permet de lire le corps des requêtes au format JSON
app.use(express.json());

// Route de test pour vérifier que l'API répond
app.get("/", (_req: Request, res: Response) => {
    res.json({ message: "API CollabTask opérationnelle" });
});

// Exporte l'application pour qu'elle soit démarrée dans server.ts
export default app;
