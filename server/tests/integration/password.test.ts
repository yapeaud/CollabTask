import { beforeEach, describe, expect, it } from "vitest";

import { hashToken } from "../../src/services/tokenService.ts";
import {
    PASSWORD,
    api,
    bearer,
    createUser,
    login,
    prisma,
    refreshCookie,
    refreshCookieCleared,
    refreshTokenFrom,
    resetDatabase,
    testOutbox,
    tokenFromEmail,
    waitForEmail,
} from "../helpers/index.ts";

beforeEach(resetDatabase);

const NEW_PASSWORD = "Nouveau123";

describe("vérification de l'adresse email", () => {
    async function registerAndGetLink(email = "alice@example.com") {
        const res = await api().post("/api/auth/register").send({ email, password: "Secret123" });
        const [mail] = await waitForEmail(email);
        return { accessToken: res.body.accessToken as string, token: tokenFromEmail(mail!) };
    }

    it("valide l'email avec le lien reçu", async () => {
        const { token } = await registerAndGetLink();

        const res = await api().post("/api/auth/verify-email").send({ token });

        expect(res.status).toBe(200);
        expect(res.body.user.emailVerifiedAt).not.toBeNull();
    });

    it("refuse un lien déjà utilisé", async () => {
        const { token } = await registerAndGetLink();
        await api().post("/api/auth/verify-email").send({ token });

        const res = await api().post("/api/auth/verify-email").send({ token });
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe("INVALID_OR_EXPIRED_TOKEN");
    });

    it("refuse un lien expiré", async () => {
        const { token } = await registerAndGetLink();
        await prisma.authToken.update({
            where: { tokenHash: hashToken(token) },
            data: { expiresAt: new Date(Date.now() - 1000) },
        });

        const res = await api().post("/api/auth/verify-email").send({ token });
        expect(res.body.error.code).toBe("INVALID_OR_EXPIRED_TOKEN");
    });

    it("refuse un token mal formé (400 VALIDATION_ERROR)", async () => {
        const res = await api().post("/api/auth/verify-email").send({ token: "x" });
        expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("un nouveau lien annule le précédent", async () => {
        const { accessToken, token: firstToken } = await registerAndGetLink();

        const resend = await api().post("/api/auth/resend-verification").set(bearer(accessToken));
        expect(resend.status).toBe(200);
        const mails = await waitForEmail("alice@example.com", 2);

        expect((await api().post("/api/auth/verify-email").send({ token: firstToken })).status).toBe(400);
        expect((await api().post("/api/auth/verify-email").send({ token: tokenFromEmail(mails[1]!) })).status).toBe(200);
    });

    it("refuse de renvoyer un lien si l'email est déjà vérifié", async () => {
        const user = await createUser({ verified: true });
        const { accessToken } = await login(user.email);

        const res = await api().post("/api/auth/resend-verification").set(bearer(accessToken));
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe("EMAIL_ALREADY_VERIFIED");
    });
});

describe("mot de passe oublié", () => {
    it("répond de façon identique, que le compte existe ou non", async () => {
        await createUser({ email: "alice@example.com" });

        const known = await api().post("/api/auth/forgot-password").send({ email: "alice@example.com" });
        const unknown = await api().post("/api/auth/forgot-password").send({ email: "inconnu@example.com" });

        expect(known.status).toBe(200);
        expect(unknown.status).toBe(200);
        expect(known.body).toEqual(unknown.body);

        await waitForEmail("alice@example.com");
        await new Promise((resolve) => setTimeout(resolve, 200));
        expect(testOutbox.filter((m) => m.to === "inconnu@example.com")).toHaveLength(0);
    });

    it("envoie un lien de réinitialisation au compte existant", async () => {
        await createUser({ email: "alice@example.com" });
        await api().post("/api/auth/forgot-password").send({ email: "alice@example.com" });

        const [mail] = await waitForEmail("alice@example.com");
        expect(mail!.subject).toBe("Réinitialisation de votre mot de passe");
        expect(mail!.text).toMatch(/\/reset-password\?token=[\w-]+/);
    });
});

describe("POST /api/auth/reset-password", () => {
    async function requestResetLink(email: string) {
        await api().post("/api/auth/forgot-password").send({ email });
        const mails = await waitForEmail(email, testOutbox.filter((m) => m.to === email).length + 1);
        return tokenFromEmail(mails.at(-1)!);
    }

    it("change le mot de passe et ferme toutes les sessions", async () => {
        const user = await createUser({ email: "alice@example.com" });
        const session = await login(user.email);
        const token = await requestResetLink(user.email);

        const res = await api().post("/api/auth/reset-password").send({ token, newPassword: NEW_PASSWORD });
        expect(res.status).toBe(200);
        expect(refreshCookieCleared(res)).toBe(true);

        // Anciennes sessions et anciens tokens refusés
        expect((await api().get("/api/auth/me").set(bearer(session.accessToken))).body.error.code).toBe("TOKEN_REVOKED");
        expect((await api().post("/api/auth/refresh").set(refreshCookie(session.refreshToken))).status).toBe(401);

        // Ancien mot de passe refusé, nouveau accepté
        expect((await api().post("/api/auth/login").send({ email: user.email, password: PASSWORD })).status).toBe(401);
        expect((await api().post("/api/auth/login").send({ email: user.email, password: NEW_PASSWORD })).status).toBe(200);
    });

    it("prévient l'utilisateur par email", async () => {
        const user = await createUser({ email: "alice@example.com" });
        const token = await requestResetLink(user.email);
        await api().post("/api/auth/reset-password").send({ token, newPassword: NEW_PASSWORD });

        const mails = await waitForEmail(user.email, 2);
        expect(mails.at(-1)!.subject).toBe("Votre mot de passe a été modifié");
    });

    it("marque l'email comme vérifié", async () => {
        const user = await createUser({ email: "alice@example.com", verified: false });
        const token = await requestResetLink(user.email);
        await api().post("/api/auth/reset-password").send({ token, newPassword: NEW_PASSWORD });

        const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
        expect(stored.emailVerifiedAt).not.toBeNull();
    });

    it("refuse un lien déjà utilisé", async () => {
        const user = await createUser({ email: "alice@example.com" });
        const token = await requestResetLink(user.email);
        await api().post("/api/auth/reset-password").send({ token, newPassword: NEW_PASSWORD });

        const res = await api().post("/api/auth/reset-password").send({ token, newPassword: "Autre1234" });
        expect(res.body.error.code).toBe("INVALID_OR_EXPIRED_TOKEN");
    });

    it("refuse un lien remplacé par une nouvelle demande", async () => {
        const user = await createUser({ email: "alice@example.com" });
        const oldToken = await requestResetLink(user.email);
        await requestResetLink(user.email);

        const res = await api().post("/api/auth/reset-password").send({ token: oldToken, newPassword: NEW_PASSWORD });
        expect(res.body.error.code).toBe("INVALID_OR_EXPIRED_TOKEN");
    });

    it("refuse un lien expiré", async () => {
        const user = await createUser({ email: "alice@example.com" });
        const token = await requestResetLink(user.email);
        await prisma.authToken.update({
            where: { tokenHash: hashToken(token) },
            data: { expiresAt: new Date(Date.now() - 1000) },
        });

        const res = await api().post("/api/auth/reset-password").send({ token, newPassword: NEW_PASSWORD });
        expect(res.body.error.code).toBe("INVALID_OR_EXPIRED_TOKEN");
    });

    it("refuse un lien de vérification d'email utilisé pour réinitialiser", async () => {
        await api().post("/api/auth/register").send({ email: "alice@example.com", password: "Secret123" });
        const [mail] = await waitForEmail("alice@example.com");

        const res = await api()
            .post("/api/auth/reset-password")
            .send({ token: tokenFromEmail(mail!), newPassword: NEW_PASSWORD });
        expect(res.body.error.code).toBe("INVALID_OR_EXPIRED_TOKEN");
    });

    it("applique les règles de complexité au nouveau mot de passe", async () => {
        const user = await createUser({ email: "alice@example.com" });
        const token = await requestResetLink(user.email);

        const res = await api().post("/api/auth/reset-password").send({ token, newPassword: "abc" });
        expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });
});

describe("PATCH /api/auth/password", () => {
    it("change le mot de passe, garde l'appareil courant connecté et ferme les autres", async () => {
        const user = await createUser();
        const current = await login(user.email);
        const other = await login(user.email);

        const res = await api()
            .patch("/api/auth/password")
            .set(bearer(current.accessToken))
            .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });

        expect(res.status).toBe(200);
        const newRefresh = refreshTokenFrom(res)!;

        // Nouveaux tokens valides
        expect((await api().get("/api/auth/me").set(bearer(res.body.accessToken))).status).toBe(200);
        expect((await api().post("/api/auth/refresh").set(refreshCookie(newRefresh))).status).toBe(200);

        // Anciens tokens refusés, sur cet appareil comme sur l'autre
        expect((await api().get("/api/auth/me").set(bearer(current.accessToken))).body.error.code).toBe("TOKEN_REVOKED");
        expect((await api().post("/api/auth/refresh").set(refreshCookie(other.refreshToken))).status).toBe(401);

        expect((await api().post("/api/auth/login").send({ email: user.email, password: NEW_PASSWORD })).status).toBe(200);
    });

    it("401 si le mot de passe actuel est faux", async () => {
        const user = await createUser();
        const { accessToken } = await login(user.email);

        const res = await api()
            .patch("/api/auth/password")
            .set(bearer(accessToken))
            .send({ currentPassword: "Faux12345", newPassword: NEW_PASSWORD });

        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe("INVALID_CURRENT_PASSWORD");
    });

    it("400 si le nouveau mot de passe est identique à l'actuel", async () => {
        const user = await createUser();
        const { accessToken } = await login(user.email);

        const res = await api()
            .patch("/api/auth/password")
            .set(bearer(accessToken))
            .send({ currentPassword: PASSWORD, newPassword: PASSWORD });

        expect(res.status).toBe(400);
    });

    it("exige un access token", async () => {
        const res = await api()
            .patch("/api/auth/password")
            .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
        expect(res.status).toBe(401);
    });
});
