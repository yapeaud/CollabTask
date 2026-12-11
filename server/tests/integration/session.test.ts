import { beforeEach, describe, expect, it } from "vitest";

import { hashToken } from "../../src/services/tokenService.ts";
import {
    api,
    bearer,
    createUser,
    login,
    prisma,
    refreshCookie,
    refreshCookieCleared,
    refreshTokenFrom,
    resetDatabase,
} from "../helpers/index.ts";

beforeEach(resetDatabase);

const refresh = (token?: string) => {
    const req = api().post("/api/auth/refresh");
    return token ? req.set(refreshCookie(token)) : req;
};

describe("POST /api/auth/refresh", () => {
    it("stocke uniquement le hash du refresh token", async () => {
        const user = await createUser();
        const { refreshToken } = await login(user.email);

        const stored = await prisma.refreshToken.findFirstOrThrow({ where: { userId: user.id } });
        expect(stored.tokenHash).not.toBe(refreshToken);
        expect(stored.tokenHash).toBe(hashToken(refreshToken));
    });

    it("émet un nouveau couple de tokens (rotation)", async () => {
        const user = await createUser();
        const { refreshToken } = await login(user.email);

        const res = await refresh(refreshToken);

        expect(res.status).toBe(200);
        expect(res.body.user.id).toBe(user.id);
        const rotated = refreshTokenFrom(res);
        expect(rotated).toBeDefined();
        expect(rotated).not.toBe(refreshToken);

        const me = await api().get("/api/auth/me").set(bearer(res.body.accessToken));
        expect(me.status).toBe(200);
    });

    it("détecte la réutilisation d'un token et révoque toute la session", async () => {
        const user = await createUser();
        const { refreshToken: first } = await login(user.email);
        const second = refreshTokenFrom(await refresh(first))!;

        const reuse = await refresh(first);
        expect(reuse.status).toBe(401);
        expect(reuse.body.error.code).toBe("REFRESH_REUSED");
        expect(refreshCookieCleared(reuse)).toBe(true);

        // Le token légitime de la même session est révoqué aussi
        const afterTheft = await refresh(second);
        expect(afterTheft.status).toBe(401);
    });

    it("n'accepte qu'un seul de deux refresh simultanés avec le même token", async () => {
        const user = await createUser();
        const { refreshToken } = await login(user.email);

        const results = await Promise.all([refresh(refreshToken), refresh(refreshToken)]);
        expect(results.map((r) => r.status).sort()).toEqual([200, 401]);
    });

    it("401 REFRESH_MISSING sans cookie", async () => {
        const res = await refresh();
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe("REFRESH_MISSING");
    });

    it("401 REFRESH_INVALID avec un token inconnu", async () => {
        const res = await refresh("token-invente");
        expect(res.body.error.code).toBe("REFRESH_INVALID");
    });

    it("401 REFRESH_EXPIRED avec un token expiré", async () => {
        const user = await createUser();
        const { refreshToken } = await login(user.email);
        await prisma.refreshToken.update({
            where: { tokenHash: hashToken(refreshToken) },
            data: { expiresAt: new Date(Date.now() - 1000) },
        });

        const res = await refresh(refreshToken);
        expect(res.body.error.code).toBe("REFRESH_EXPIRED");
    });

    it("401 REFRESH_REVOKED si le mot de passe a changé depuis l'ouverture de la session", async () => {
        const user = await createUser();
        const { refreshToken } = await login(user.email);
        await prisma.user.update({
            where: { id: user.id },
            data: { passwordChangedAt: new Date(Date.now() + 1000) },
        });

        const res = await refresh(refreshToken);
        expect(res.body.error.code).toBe("REFRESH_REVOKED");
    });
});

describe("POST /api/auth/logout", () => {
    it("ferme la session et efface le cookie", async () => {
        const user = await createUser();
        const { refreshToken } = await login(user.email);

        const res = await api().post("/api/auth/logout").set(refreshCookie(refreshToken));
        expect(res.status).toBe(204);
        expect(refreshCookieCleared(res)).toBe(true);

        expect((await refresh(refreshToken)).status).toBe(401);
    });

    it("répond 204 même sans cookie", async () => {
        const res = await api().post("/api/auth/logout");
        expect(res.status).toBe(204);
    });

    it("ne ferme que la session de l'appareil courant", async () => {
        const user = await createUser();
        const deviceA = await login(user.email);
        const deviceB = await login(user.email);

        await api().post("/api/auth/logout").set(refreshCookie(deviceA.refreshToken));

        expect((await refresh(deviceB.refreshToken)).status).toBe(200);
    });
});

describe("POST /api/auth/logout-all", () => {
    it("ferme toutes les sessions de l'utilisateur", async () => {
        const user = await createUser();
        const deviceA = await login(user.email);
        const deviceB = await login(user.email);

        const res = await api().post("/api/auth/logout-all").set(bearer(deviceA.accessToken));
        expect(res.status).toBe(200);
        expect(res.body.revokedSessions).toBe(2);

        expect((await refresh(deviceA.refreshToken)).status).toBe(401);
        expect((await refresh(deviceB.refreshToken)).status).toBe(401);
    });

    it("ne touche pas aux sessions des autres utilisateurs", async () => {
        const alice = await createUser();
        const bob = await createUser();
        const aliceSession = await login(alice.email);
        const bobSession = await login(bob.email);

        await api().post("/api/auth/logout-all").set(bearer(aliceSession.accessToken));

        expect((await refresh(bobSession.refreshToken)).status).toBe(200);
    });

    it("exige un access token", async () => {
        const res = await api().post("/api/auth/logout-all");
        expect(res.status).toBe(401);
    });
});
