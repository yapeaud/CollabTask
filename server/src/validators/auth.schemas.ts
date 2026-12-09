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

// Token reçu dans un lien d'email (base64url, 43 caractères pour 32 octets)
const emailToken = z
    .string({ error: "Le token est obligatoire" })
    .trim()
    .regex(/^[A-Za-z0-9_-]{20,200}$/, "Token invalide");

export const verifyEmailSchema = z.object({
    token: emailToken,
});

export const forgotPasswordSchema = z.object({
    email,
});

export const resetPasswordSchema = z.object({
    token: emailToken,
    newPassword,
});

export const changePasswordSchema = z
    .object({
        currentPassword: z.string({ error: "Le mot de passe actuel est obligatoire" }).min(1).max(200),
        newPassword,
    })
    .refine((data) => data.currentPassword !== data.newPassword, {
        path: ["newPassword"],
        error: "Le nouveau mot de passe doit être différent de l'actuel",
    });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
