import { z } from "zod";

import { PASSWORD_MAX_BYTES } from "../utils/password.ts";

// Email nettoyé (espaces retirés, minuscules) puis validé
const email = z
    .string({ error: "L'email est obligatoire" })
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Email invalide" }));

// Règles appliquées à tout nouveau mot de passe
export const newPassword = z
    .string({ error: "Le mot de passe est obligatoire" })
    .min(8, "Le mot de passe doit contenir au moins 8 caractères")
    .refine(
        (value) => Buffer.byteLength(value, "utf8") <= PASSWORD_MAX_BYTES,
        `Le mot de passe ne doit pas dépasser ${PASSWORD_MAX_BYTES} octets`
    )
    .refine((value) => /[a-zA-Z]/.test(value) && /\d/.test(value), {
        error: "Le mot de passe doit contenir au moins une lettre et un chiffre",
    });

// Les champs non déclarés (ex: role) sont retirés par Zod
export const registerSchema = z.object({
    email,
    password: newPassword,
    name: z.string().trim().min(1).max(100).optional(),
});

// À la connexion, on ne réapplique pas les règles de complexité :
// un mot de passe qui ne les respecte pas est simplement faux
export const loginSchema = z.object({
    email,
    password: z.string({ error: "Le mot de passe est obligatoire" }).min(1).max(200),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
