/**
 * Les tests vident toutes les tables avant chaque test.
 * Cette protection refuse de démarrer si la base visée n'est pas une base de test,
 * pour qu'une erreur de configuration n'efface jamais la base de développement.
 */
export function assertTestDatabase(url: string | undefined): void {
    if (!url) {
        throw new Error(
            "DATABASE_URL absent : créez server/.env.test (voir .env.example) avec l'URL de la base de test"
        );
    }

    const name = new URL(url).pathname.slice(1);
    if (!name.endsWith("_test")) {
        throw new Error(
            `Tests annulés : la base "${name}" n'est pas une base de test (son nom doit finir par "_test")`
        );
    }
}
