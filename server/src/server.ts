
// Importe dotenv pour charger les variables d'environnement depuis le fichier .env
import "dotenv/config";

// Importe l'application Express configurée
import app from "./app.ts";

// Importe l'instance Prisma pour communiquer avec PostgreSQL
import prisma from "../app/lib/prisma.ts";

// Récupère le port défini dans le fichier .env
// Utilise 3000 comme port par défaut si PORT n'est pas défini
const PORT = Number(process.env.PORT) || 3000;

/**
 * Fonction asynchrone permettant de démarrer le serveur.
 * Elle établit d'abord la connexion à PostgreSQL avant
 * de lancer le serveur Express.
 */
async function startServer(): Promise<void> {
    try {
        // Établit la connexion avec la base de données PostgreSQL
        await prisma.$connect();

        console.log("Connexion PostgreSQL réussie");

        // Récupère tous les utilisateurs enregistrés dans la base de données
        const users = await prisma.user.findMany();

        // Affiche la liste des utilisateurs dans la console
        console.log("Liste des utilisateurs :", users);

        // Démarre le serveur Express sur le port défini
        app.listen(PORT, () => {
            console.log(
                `Le serveur est en cours d'exécution sur le port ${PORT}`
            );

            // Affiche l'adresse locale de l'API
            console.log(`API : http://localhost:${PORT}/`);
        });

    } catch (error: unknown) {
        // Affiche l'erreur si la connexion PostgreSQL ou le démarrage échoue
        console.error("Erreur lors du démarrage du serveur :", error);

        // Arrête le processus Node.js avec un code d'erreur
        process.exit(1);
    }
}

// Appelle la fonction pour démarrer le serveur
startServer();
