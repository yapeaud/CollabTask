// Ajoute les propriétés posées par les middlewares sur l'objet Request d'Express
declare global {
    namespace Express {
        interface Request {
            // Utilisateur authentifié, posé par le middleware authenticate
            user?: {
                id: string;
                role: "USER" | "ADMIN";
                emailVerified: boolean;
            };
        }
    }
}

export {};
