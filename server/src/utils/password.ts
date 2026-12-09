import bcrypt from "bcryptjs";

import { env } from "../config/env.ts";

// bcrypt ignore tout ce qui dépasse 72 octets : la validation l'interdit en amont
export const PASSWORD_MAX_BYTES = 72;

/**
 * Hash un mot de passe avec bcrypt (sel aléatoire inclus dans le hash).
 */
export function hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS);
}

/**
 * Vérifie un mot de passe contre son hash bcrypt.
 */
export function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
    return bcrypt.compare(password, passwordHash);
}

// Hash factice calculé une seule fois au démarrage.
// Utilisé quand l'email n'existe pas, pour que la connexion prenne le même temps
// qu'avec un mauvais mot de passe (empêche de deviner les emails inscrits).
const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", env.BCRYPT_SALT_ROUNDS);

export function verifyDummyPassword(password: string): Promise<boolean> {
    return bcrypt.compare(password, DUMMY_HASH);
}
