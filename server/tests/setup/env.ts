import dotenv from "dotenv";

import { assertTestDatabase } from "./guard.ts";

// Exécuté avant chaque fichier de test, avant l'import de l'application.
// .env.test est prioritaire ; src/config/env.ts chargera ensuite .env sans l'écraser.
process.env.DOTENV_CONFIG_QUIET = "true";
dotenv.config({ path: ".env.test", override: true, quiet: true });
process.env.NODE_ENV = "test";

assertTestDatabase(process.env.DATABASE_URL);
