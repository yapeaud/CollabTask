import request from "supertest";
import jwt from "jsonwebtoken";

import app from "../../src/app.ts";
import prisma from "../../app/lib/prisma.ts";
import { testOutbox } from "../../src/services/mailService.ts";
import { signAccessToken } from "../../src/utils/jwt.ts";
import { hashPassword } from "../../src/utils/password.ts";

export { app, prisma, testOutbox };

export const PASSWORD = "Password123";

// ─────────────────────────────────────────────
// Base de données
// ─────────────────────────────────────────────

/**
 * Vide toutes les tables et la boîte d'envoi des emails.
 * À appeler dans beforeEach : chaque test part d'une base vide.
 */
export async function resetDatabase(): Promise<void> {
    await prisma.$executeRawUnsafe(
        'TRUNCATE TABLE "Task", "ProjectMember", "Project", "AuthToken", "RefreshToken", "User" CASCADE'
    );
    testOutbox.length = 0;
}

// ─────────────────────────────────────────────
// Utilisateurs
// ─────────────────────────────────────────────

let counter = 0;

type UserOptions = {
    email?: string;
    name?: string;
    role?: "USER" | "ADMIN";
    verified?: boolean;
    password?: string;
};

/**
 * Crée un utilisateur directement en base (email vérifié par défaut).
 */
export async function createUser(options: UserOptions = {}) {
    counter += 1;
    return prisma.user.create({
        data: {
            email: options.email ?? `user${counter}@test.local`,
            name: options.name ?? `User ${counter}`,
            role: options.role ?? "USER",
            passwordHash: await hashPassword(options.password ?? PASSWORD),
            emailVerifiedAt: options.verified === false ? null : new Date(),
        },
        select: { id: true, email: true, name: true, role: true },
    });
}

/**
 * Crée un utilisateur et lui signe un access token (sans passer par /login).
 */
export async function createUserWithToken(options: UserOptions = {}) {
    const user = await createUser(options);
    return { ...user, token: signAccessToken(user) };
}

/**
 * Connexion par l'API : renvoie l'access token et le refresh token du cookie.
 */
export async function login(email: string, password = PASSWORD) {
    const res = await request(app).post("/api/auth/login").send({ email, password });
    if (res.status !== 200) throw new Error(`Connexion impossible pour ${email} : ${res.status}`);
    return {
        accessToken: res.body.accessToken as string,
        refreshToken: refreshTokenFrom(res)!,
    };
}

// ─────────────────────────────────────────────
// Requêtes
// ─────────────────────────────────────────────

export const api = () => request(app);

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export const refreshCookie = (token: string) => ({ Cookie: `refreshToken=${token}` });

type WithHeaders = { headers: Record<string, unknown> };

function setCookies(res: WithHeaders): string[] {
    const value = res.headers["set-cookie"];
    return Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
}

/**
 * Valeur du cookie refreshToken posé par la réponse (undefined si absent ou effacé).
 */
export function refreshTokenFrom(res: WithHeaders): string | undefined {
    const cookie = setCookies(res).find((c) => c.startsWith("refreshToken="));
    const value = cookie?.split(";")[0]?.slice("refreshToken=".length);
    return value ? value : undefined;
}

/**
 * Le cookie refreshToken est-il effacé par la réponse ?
 */
export function refreshCookieCleared(res: WithHeaders): boolean {
    return setCookies(res).some(
        (c) => c.startsWith("refreshToken=;") && c.includes("Expires=Thu, 01 Jan 1970")
    );
}

// ─────────────────────────────────────────────
// Emails et tokens
// ─────────────────────────────────────────────

/**
 * Attend qu'au moins `count` emails aient été envoyés à cette adresse
 * (les envois se font en arrière-plan) et les renvoie, du plus ancien au plus récent.
 */
export async function waitForEmail(to: string, count = 1) {
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
        const mails = testOutbox.filter((m) => m.to === to);
        if (mails.length >= count) return mails;
        await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error(`Aucun email (${count} attendu(s)) reçu par ${to}`);
}

/**
 * Extrait le token du lien contenu dans un email.
 */
export function tokenFromEmail(mail: { text: string }): string {
    const token = /token=([A-Za-z0-9_-]+)/.exec(mail.text)?.[1];
    if (!token) throw new Error("Aucun lien avec token dans l'email");
    return token;
}

/**
 * Signe un access token sur mesure (expiré, mauvais secret, autre audience...).
 */
export function signCustomToken(
    payload: object,
    options: jwt.SignOptions & { secret?: string } = {}
): string {
    const { secret = process.env.JWT_ACCESS_SECRET!, ...signOptions } = options;
    return jwt.sign(payload, secret, {
        algorithm: "HS256",
        issuer: "collabtask-api",
        audience: "collabtask-client",
        expiresIn: "15m",
        ...signOptions,
    });
}
