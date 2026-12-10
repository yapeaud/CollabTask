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
            // Accès au projet de l'URL, posé par requireProjectPermission
            membership?: {
                projectId: string;
                role: "OWNER" | "MANAGER" | "MEMBER" | "VIEWER";
                // true si l'accès vient du rôle ADMIN global (et non d'une appartenance au projet)
                viaAdmin: boolean;
            };
        }
    }
}

export {};
