import prisma from "../../app/lib/prisma.ts";
import { AppError } from "../utils/AppError.ts";
import { accessTokenTtlSeconds, signAccessToken } from "../utils/jwt.ts";
import { hashPassword, verifyDummyPassword, verifyPassword } from "../utils/password.ts";
import type { LoginInput, RegisterInput } from "../validators/auth.schemas.ts";

/**
 * Champs d'un utilisateur qui peuvent être renvoyés au client.
 * Toute réponse contenant un utilisateur doit passer par cette sélection.
 */
export const publicUserSelect = {
    id: true,
    email: true,
    name: true,
    role: true,
    emailVerifiedAt: true,
    createdAt: true,
} as const;

function buildAuthResponse(user: { id: string; role: "USER" | "ADMIN" }) {
    return {
        accessToken: signAccessToken(user),
        tokenType: "Bearer" as const,
        expiresIn: accessTokenTtlSeconds(),
    };
}

/**
 * Inscription : crée le compte avec un mot de passe hashé.
 */
export async function register(input: RegisterInput) {
    const existing = await prisma.user.findUnique({
        where: { email: input.email },
        select: { id: true },
    });
    if (existing) {
        throw new AppError(409, "EMAIL_ALREADY_USED", "Un compte existe déjà avec cet email");
    }

    const user = await prisma.user.create({
        data: {
            email: input.email,
            name: input.name,
            passwordHash: await hashPassword(input.password),
        },
        select: publicUserSelect,
    });

    // L'envoi de l'email de vérification sera ajouté en phase 4
    return { user, ...buildAuthResponse(user) };
}

/**
 * Connexion : vérifie l'email et le mot de passe.
 * Même erreur et même durée de traitement que l'email existe ou non.
 */
export async function login(input: LoginInput) {
    const user = await prisma.user.findUnique({
        where: { email: input.email },
        select: { ...publicUserSelect, passwordHash: true },
    });

    if (!user) {
        await verifyDummyPassword(input.password);
        throw new AppError(401, "INVALID_CREDENTIALS", "Email ou mot de passe incorrect");
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
        throw new AppError(401, "INVALID_CREDENTIALS", "Email ou mot de passe incorrect");
    }

    // On retire le hash avant de renvoyer l'utilisateur
    const { passwordHash: _passwordHash, ...publicUser } = user;

    // Le refresh token (cookie httpOnly) sera ajouté en phase 3
    return { user: publicUser, ...buildAuthResponse(user) };
}

/**
 * Profil de l'utilisateur connecté.
 */
export async function getCurrentUser(userId: string) {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: publicUserSelect,
    });
    if (!user) throw new AppError(404, "USER_NOT_FOUND", "Utilisateur introuvable");
    return user;
}
