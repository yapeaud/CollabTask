import { execSync } from "node:child_process";
import dotenv from "dotenv";

import { assertTestDatabase } from "./guard.ts";

/**
 * Exécuté une seule fois avant tous les tests :
 * applique les migrations Prisma à la base de test pour qu'elle soit à jour.
 */
export default function setup(): void {
    const parsed = dotenv.config({ path: ".env.test", processEnv: {}, quiet: true }).parsed;
    const databaseUrl = parsed?.DATABASE_URL;

    assertTestDatabase(databaseUrl);

    try {
        execSync("npx prisma migrate deploy", {
            env: { ...process.env, DATABASE_URL: databaseUrl, DOTENV_CONFIG_QUIET: "true" },
            stdio: "pipe",
        });
    } catch (error) {
        const output = (error as { stderr?: Buffer; stdout?: Buffer });
        console.error(output.stdout?.toString(), output.stderr?.toString());
        throw new Error("Impossible d'appliquer les migrations à la base de test");
    }
}
