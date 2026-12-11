import { beforeEach, describe, expect, it } from "vitest";

import {
    PASSWORD,
    api,
    bearer,
    createUser,
    createUserWithToken,
    login,
    prisma,
    refreshTokenFrom,
    resetDatabase,
    signCustomToken,
    testOutbox,
} from "../helpers/index.ts";

beforeEach(resetDatabase);

describe("POST /api/auth/register", () => {
    it("crée le compte, hashe le mot de passe et ouvre une session", async () => {
        const res = await api()
            .post("/api/auth/register")
            .send({ email: "  Alice@Example.COM ", password: "Secret123", name: "Alice" });

        expect(res.status).toBe(201);
        expect(res.body.user).toMatchObject({ email: "alice@example.com", name: "Alice", role: "USER", emailVerifiedAt: null });
        expect(res.body.accessToken).toEqual(expect.any(String));
        expect(res.body).toMatchObject({ tokenType: "Bearer", expiresIn: 900 });
        expect(refreshTokenFrom(res)).toBeDefined();

        const stored = await prisma.user.findUniqueOrThrow({
            where: { email: "alice@example.com" },
            omit: { passwordHash: false },
        });
        expect(stored.passwordHash).not.toBe("Secret123");
        expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);
    });

    it("ignore un rôle envoyé dans le body", async () => {
        const res = await api()
            .post("/api/auth/register")
            .send({ email: "pirate@example.com", password: "Secret123", role: "ADMIN" });

        expect(res.status).toBe(201);
        expect(res.body.user.role).toBe("USER");
    });

    it("envoie un email de vérification", async () => {
        await api().post("/api/auth/register").send({ email: "bob@example.com", password: "Secret123" });

        expect(testOutbox).toHaveLength(1);
        expect(testOutbox[0]).toMatchObject({ to: "bob@example.com", subject: "Confirmez votre adresse email" });
        expect(testOutbox[0]!.text).toMatch(/\/verify-email\?token=[\w-]+/);
    });

    it("refuse un email déjà utilisé (409)", async () => {
        await createUser({ email: "taken@example.com" });
        const res = await api().post("/api/auth/register").send({ email: "TAKEN@example.com", password: "Secret123" });

        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe("EMAIL_ALREADY_USED");
    });

    it.each([
        ["trop court", "Ab1"],
        ["sans chiffre", "abcdefgh"],
        ["sans lettre", "12345678"],
        ["plus de 72 octets", "a1".repeat(37)],
    ])("refuse un mot de passe %s (400)", async (_label, password) => {
        const res = await api().post("/api/auth/register").send({ email: "x@example.com", password });

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe("VALIDATION_ERROR");
        expect(res.body.error.details[0].path).toBe("password");
    });

    it("refuse un email invalide (400)", async () => {
        const res = await api().post("/api/auth/register").send({ email: "pas-un-email", password: "Secret123" });

        expect(res.status).toBe(400);
        expect(res.body.error.details[0].path).toBe("email");
    });
});

describe("POST /api/auth/login", () => {
    it("connecte l'utilisateur et pose un cookie httpOnly restreint à /api/auth", async () => {
        await createUser({ email: "alice@example.com" });
        const res = await api().post("/api/auth/login").send({ email: "alice@example.com", password: PASSWORD });

        expect(res.status).toBe(200);
        expect(res.body.accessToken).toEqual(expect.any(String));
        expect(JSON.stringify(res.body)).not.toContain("refreshToken");

        const cookie = (res.headers["set-cookie"] as unknown as string[])[0]!;
        expect(cookie).toMatch(/HttpOnly/);
        expect(cookie).toMatch(/SameSite=Strict/);
        expect(cookie).toMatch(/Path=\/api\/auth/);
    });

    it("renvoie la même erreur pour un mauvais mot de passe et un email inconnu", async () => {
        await createUser({ email: "alice@example.com" });

        const wrongPassword = await api().post("/api/auth/login").send({ email: "alice@example.com", password: "Mauvais123" });
        const unknownEmail = await api().post("/api/auth/login").send({ email: "inconnu@example.com", password: "Mauvais123" });

        expect(wrongPassword.status).toBe(401);
        expect(unknownEmail.status).toBe(401);
        expect(wrongPassword.body).toEqual(unknownEmail.body);
        expect(wrongPassword.body.error.code).toBe("INVALID_CREDENTIALS");
    });
});

describe("GET /api/auth/me (middleware authenticate)", () => {
    it("renvoie le profil sans jamais exposer le hash", async () => {
        const user = await createUser({ email: "alice@example.com" });
        const { accessToken } = await login(user.email);

        const res = await api().get("/api/auth/me").set(bearer(accessToken));

        expect(res.status).toBe(200);
        expect(res.body.user).toMatchObject({ id: user.id, email: "alice@example.com" });
        expect(JSON.stringify(res.body)).not.toContain("passwordHash");
    });

    it("401 TOKEN_MISSING sans en-tête Authorization", async () => {
        const res = await api().get("/api/auth/me");
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe("TOKEN_MISSING");
    });

    it("401 TOKEN_MISSING avec un autre schéma que Bearer", async () => {
        const res = await api().get("/api/auth/me").set("Authorization", "Basic abc");
        expect(res.body.error.code).toBe("TOKEN_MISSING");
    });

    it("401 TOKEN_EXPIRED avec un token expiré", async () => {
        const user = await createUser();
        const token = signCustomToken({ role: "USER" }, { subject: user.id, expiresIn: -10 });

        const res = await api().get("/api/auth/me").set(bearer(token));
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe("TOKEN_EXPIRED");
    });

    it("401 TOKEN_INVALID avec une signature falsifiée", async () => {
        const user = await createUserWithToken();
        const res = await api().get("/api/auth/me").set(bearer(user.token.slice(0, -4) + "abcd"));
        expect(res.body.error.code).toBe("TOKEN_INVALID");
    });

    it("401 TOKEN_INVALID avec un autre secret", async () => {
        const user = await createUser();
        const token = signCustomToken({ role: "USER" }, { subject: user.id, secret: "x".repeat(64) });
        const res = await api().get("/api/auth/me").set(bearer(token));
        expect(res.body.error.code).toBe("TOKEN_INVALID");
    });

    it("401 TOKEN_INVALID avec une autre audience", async () => {
        const user = await createUser();
        const token = signCustomToken({ role: "USER" }, { subject: user.id, audience: "autre-service" });
        const res = await api().get("/api/auth/me").set(bearer(token));
        expect(res.body.error.code).toBe("TOKEN_INVALID");
    });

    it("401 TOKEN_INVALID avec l'algorithme none", async () => {
        const user = await createUser();
        const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
        const payload = Buffer.from(
            JSON.stringify({ sub: user.id, role: "ADMIN", iss: "collabtask-api", aud: "collabtask-client", iat: Math.floor(Date.now() / 1000) })
        ).toString("base64url");

        const res = await api().get("/api/auth/me").set(bearer(`${header}.${payload}.`));
        expect(res.body.error.code).toBe("TOKEN_INVALID");
    });

    it("401 TOKEN_INVALID si l'utilisateur a été supprimé", async () => {
        const user = await createUserWithToken();
        await prisma.user.delete({ where: { id: user.id } });

        const res = await api().get("/api/auth/me").set(bearer(user.token));
        expect(res.body.error.code).toBe("TOKEN_INVALID");
    });

    it("401 TOKEN_REVOKED si le mot de passe a changé après l'émission du token", async () => {
        const user = await createUserWithToken();
        await prisma.user.update({
            where: { id: user.id },
            data: { passwordChangedAt: new Date(Date.now() + 2000) },
        });

        const res = await api().get("/api/auth/me").set(bearer(user.token));
        expect(res.body.error.code).toBe("TOKEN_REVOKED");
    });

    it("401 TOKEN_REVOKED même si le mot de passe change dans la même seconde que l'émission", async () => {
        const user = await createUserWithToken();
        const { iat_ms: issuedAt } = JSON.parse(Buffer.from(user.token.split(".")[1]!, "base64url").toString());
        // Changement 1 ms après l'émission : même seconde dans la quasi-totalité des cas
        await prisma.user.update({
            where: { id: user.id },
            data: { passwordChangedAt: new Date(issuedAt + 1) },
        });

        const res = await api().get("/api/auth/me").set(bearer(user.token));
        expect(res.body.error.code).toBe("TOKEN_REVOKED");
    });
});
