import type { CookieOptions, Request, Response } from "express";

import { env } from "../config/env.ts";

export const REFRESH_COOKIE_NAME = "refreshToken";

/**
 * Options du cookie de refresh token :
 * - httpOnly : illisible par le JavaScript du front (protection XSS)
 * - secure   : envoyé uniquement en HTTPS (sauf en développement local)
 * - sameSite : non envoyé par les requêtes venant d'autres sites (protection CSRF)
 * - path     : envoyé uniquement aux routes /api/auth (refresh, logout)
 */
function cookieOptions(): CookieOptions {
    return {
        httpOnly: true,
        secure: env.NODE_ENV === "production" || env.REFRESH_COOKIE_SAMESITE === "none",
        sameSite: env.REFRESH_COOKIE_SAMESITE,
        path: "/api/auth",
    };
}

export function setRefreshCookie(res: Response, token: string): void {
    res.cookie(REFRESH_COOKIE_NAME, token, {
        ...cookieOptions(),
        maxAge: env.JWT_REFRESH_EXPIRES_IN_DAYS * 24 * 60 * 60 * 1000,
    });
}

// Les options doivent être identiques à celles de la création, sinon le navigateur garde le cookie
export function clearRefreshCookie(res: Response): void {
    res.clearCookie(REFRESH_COOKIE_NAME, cookieOptions());
}

export function readRefreshCookie(req: Request): string | undefined {
    const value: unknown = req.cookies?.[REFRESH_COOKIE_NAME];
    return typeof value === "string" && value.length > 0 ? value : undefined;
}
