import prisma from "../../app/lib/prisma.ts";
import { AppError } from "../utils/AppError.ts";
import { accessTokenTtlSeconds, signAccessToken } from "../utils/jwt.ts";
import { hashPassword, verifyDummyPassword, verifyPassword } from "../utils/password.ts";
import type { LoginInput, RegisterInput } from "../validators/auth.schemas.ts";
import {
    issueRefreshToken,
    revokeAllUserTokens,
    revokeRefreshToken,
    rotateRefreshToken,
    type SessionMeta,
} from "./tokenService.ts";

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
 * Inscription : crée le compte avec un mot de passe hashé et ouvre une session.
 */
export async function register(input: RegisterInput, meta: SessionMeta = {}) {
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
    return {
        user,
        ...buildAuthResponse(user),
        refreshToken: await issueRefreshToken(user.id, meta),
    };
}

/**
 * Connexion : vérifie l'email et le mot de passe, puis ouvre une session.
 * Même erreur et même durée de traitement que l'email existe ou non.
 */
export async function login(input: LoginInput, meta: SessionMeta = {}) {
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

    return {
        user: publicUser,
        ...buildAuthResponse(user),
        refreshToken: await issueRefreshToken(user.id, meta),
    };
}

/**
 * Renouvellement : échange le refresh token contre un nouveau couple de tokens.
 */
export async function refresh(refreshToken: string | undefined, meta: SessionMeta = {}) {
    if (!refreshToken) {
        throw new AppError(401, "REFRESH_MISSING", "Session absente, veuillez vous connecter");
    }

    const rotated = await rotateRefreshToken(refreshToken, meta);
    const user = await getCurrentUser(rotated.user.id);

    return {
        user,
        ...buildAuthResponse(rotated.user),
        refreshToken: rotated.refreshToken,
    };
}

/**
 * Déconnexion de l'appareil courant.
 */
export async function logout(refreshToken: string | undefined): Promise<void> {
    if (refreshToken) await revokeRefreshToken(refreshToken);
}

/**
 * Déconnexion de tous les appareils.
 * Les access tokens déjà émis restent valides jusqu'à leur expiration (15 min max).
 */
export async function logoutAll(userId: string): Promise<number> {
    return revokeAllUserTokens(userId);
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
