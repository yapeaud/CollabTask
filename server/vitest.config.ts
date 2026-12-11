import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        include: ["tests/**/*.test.ts"],
        // Applique les migrations à la base de test une fois avant tous les tests
        globalSetup: ["tests/setup/global.ts"],
        // Charge .env.test avant chaque fichier de test (avant l'import de l'app)
        setupFiles: ["tests/setup/env.ts"],
        // Les fichiers partagent la même base : ils s'exécutent l'un après l'autre
        fileParallelism: false,
        testTimeout: 30_000,
        hookTimeout: 60_000,
    },
});
