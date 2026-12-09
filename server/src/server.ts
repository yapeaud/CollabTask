
// Importe dotenv pour charger les variables d'environnement depuis le fichier .env
import "dotenv/config";

// Importe l'application Express configurée
import app from "./app.ts";

// Importe l'instance Prisma pour communiquer avec PostgreSQL
import prisma from "../app/lib/prisma.ts";

// Variables d'environnement validées au démarrage
import { env } from "./config/env.ts";

// Nettoyage des sessions expirées
import { purgeStaleRefreshTokens } from "./services/tokenService.ts";

// Port défini dans le fichier .env (3000 par défaut, voir config/env.ts)
const PORT = env.PORT;

/**
 * Supprime les refresh tokens expirés ou révoqués depuis plus de 7 jours.
 * Une erreur de nettoyage est journalisée mais n'arrête jamais le serveur.
 */
function scheduleTokenCleanup(): void {
    const run = () =>
        purgeStaleRefreshTokens()
            .then((count) => {
                if (count > 0) console.log(`${count} refresh token(s) périmé(s) supprimé(s)`);
            })
            .catch((error: unknown) => console.error("Erreur de nettoyage des tokens :", error));

    void run();
    // unref : ce minuteur n'empêche pas le processus de s'arrêter
    setInterval(run, 24 * 60 * 60 * 1000).unref();
}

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

        // Nettoie les refresh tokens périmés au démarrage puis toutes les 24 h
        scheduleTokenCleanup();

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
