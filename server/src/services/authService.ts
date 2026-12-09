import prisma from "../../app/lib/prisma.ts";
import { AppError } from "../utils/AppError.ts";
import { accessTokenTtlSeconds, signAccessToken } from "../utils/jwt.ts";
import { hashPassword, verifyDummyPassword, verifyPassword } from "../utils/password.ts";
import type {
    ChangePasswordInput,
    LoginInput,
    RegisterInput,
    ResetPasswordInput,
} from "../validators/auth.schemas.ts";
import { env } from "../config/env.ts";
import {
    passwordChangedEmail,
    passwordResetEmail,
    verificationEmail,
} from "../emails/templates.ts";
import { consumeAuthToken, createAuthToken } from "./authTokenService.ts";
import { sendMailInBackground } from "./mailService.ts";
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

    // Email de vérification envoyé sans faire attendre la réponse
    await sendVerificationEmail(user);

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

// ─────────────────────────────────────────────
// Vérification de l'adresse email
// ─────────────────────────────────────────────

// Liens vers les pages du front, qui renverront le token à l'API
const verifyEmailUrl = (token: string) => `${env.APP_URL}/verify-email?token=${token}`;
const resetPasswordUrl = (token: string) => `${env.APP_URL}/reset-password?token=${token}`;
const forgotPasswordUrl = () => `${env.APP_URL}/forgot-password`;

async function sendVerificationEmail(user: { id: string; email: string; name: string | null }) {
    const token = await createAuthToken(user.id, "EMAIL_VERIFICATION");
    sendMailInBackground(verificationEmail(user.email, user.name, verifyEmailUrl(token)));
}

/**
 * Valide l'adresse email à partir du lien reçu.
 */
export async function verifyEmail(token: string) {
    const userId = await consumeAuthToken(token, "EMAIL_VERIFICATION");

    const current = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { emailVerifiedAt: true },
    });

    // Déjà vérifiée : on conserve la date d'origine
    if (current.emailVerifiedAt) return getCurrentUser(userId);

    return prisma.user.update({
        where: { id: userId },
        data: { emailVerifiedAt: new Date() },
        select: publicUserSelect,
    });
}

/**
 * Renvoie un email de vérification à l'utilisateur connecté.
 */
export async function resendVerificationEmail(userId: string): Promise<void> {
    const user = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { id: true, email: true, name: true, emailVerifiedAt: true },
    });
    if (user.emailVerifiedAt) {
        throw new AppError(400, "EMAIL_ALREADY_VERIFIED", "Votre adresse email est déjà vérifiée");
    }
    await sendVerificationEmail(user);
}

// ─────────────────────────────────────────────
// Mot de passe
// ─────────────────────────────────────────────

/**
 * Mot de passe oublié : envoie un lien de réinitialisation si le compte existe.
 *
 * Ne révèle jamais si l'email est inscrit : la réponse est identique et immédiate
 * dans tous les cas, tout le traitement se fait en arrière-plan.
 */
export function requestPasswordReset(email: string): void {
    void (async () => {
        const user = await prisma.user.findUnique({
            where: { email },
            select: { id: true, email: true, name: true },
        });
        if (!user) return;

        const token = await createAuthToken(user.id, "PASSWORD_RESET");
        sendMailInBackground(passwordResetEmail(user.email, user.name, resetPasswordUrl(token)));
    })().catch((error: unknown) => {
        console.error("Erreur lors de la demande de réinitialisation :", error);
    });
}

/**
 * Applique un nouveau mot de passe et ferme toutes les sessions de l'utilisateur.
 */
async function applyNewPassword(
    userId: string,
    newPassword: string,
    extra: { markEmailVerified?: boolean } = {}
) {
    const passwordHash = await hashPassword(newPassword);
    const now = new Date();

    const current = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { emailVerifiedAt: true },
    });

    const [user] = await prisma.$transaction([
        prisma.user.update({
            where: { id: userId },
            data: {
                passwordHash,
                // Les access et refresh tokens émis avant cette date sont refusés
                passwordChangedAt: now,
                // Recevoir le lien de réinitialisation prouve la possession de l'adresse
                ...(extra.markEmailVerified && !current.emailVerifiedAt && { emailVerifiedAt: now }),
            },
            select: publicUserSelect,
        }),
        prisma.refreshToken.updateMany({
            where: { userId, revokedAt: null },
            data: { revokedAt: now },
        }),
        // Les autres liens de réinitialisation encore valides ne servent plus
        prisma.authToken.updateMany({
            where: { userId, type: "PASSWORD_RESET", usedAt: null },
            data: { usedAt: now },
        }),
    ]);

    sendMailInBackground(passwordChangedEmail(user.email, user.name, forgotPasswordUrl()));
    return user;
}

/**
 * Réinitialisation à partir du lien reçu par email.
 * L'utilisateur doit ensuite se reconnecter.
 */
export async function resetPassword(input: ResetPasswordInput): Promise<void> {
    const userId = await consumeAuthToken(input.token, "PASSWORD_RESET");
    await applyNewPassword(userId, input.newPassword, { markEmailVerified: true });
}

/**
 * Changement de mot de passe par l'utilisateur connecté.
 * Toutes les sessions sont fermées, puis une nouvelle session est ouverte
 * pour l'appareil courant afin qu'il reste connecté.
 */
export async function changePassword(
    userId: string,
    input: ChangePasswordInput,
    meta: SessionMeta = {}
) {
    const user = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { passwordHash: true },
    });

    const valid = await verifyPassword(input.currentPassword, user.passwordHash);
    if (!valid) {
        throw new AppError(401, "INVALID_CURRENT_PASSWORD", "Le mot de passe actuel est incorrect");
    }

    const updated = await applyNewPassword(userId, input.newPassword);

    return {
        user: updated,
        ...buildAuthResponse(updated),
        refreshToken: await issueRefreshToken(updated.id, meta),
    };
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
