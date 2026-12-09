import type { Request, Response } from "express";

import * as authService from "../services/authService.ts";
import type { SessionMeta } from "../services/tokenService.ts";
import { AppError } from "../utils/AppError.ts";
import {
    clearRefreshCookie,
    readRefreshCookie,
    setRefreshCookie,
} from "../utils/refreshCookie.ts";

// Les contrôleurs restent minces : la logique est dans authService.
// Les erreurs levées sont transmises automatiquement à errorHandler (Express 5).
// Le refresh token n'apparaît jamais dans le JSON : il circule uniquement en cookie httpOnly.

function sessionMeta(req: Request): SessionMeta {
    return { userAgent: req.get("user-agent"), ip: req.ip };
}

// POST /api/auth/register
export async function register(req: Request, res: Response): Promise<void> {
    const { refreshToken, ...result } = await authService.register(req.body, sessionMeta(req));
    setRefreshCookie(res, refreshToken);
    res.status(201).json(result);
}

// POST /api/auth/login
export async function login(req: Request, res: Response): Promise<void> {
    const { refreshToken, ...result } = await authService.login(req.body, sessionMeta(req));
    setRefreshCookie(res, refreshToken);
    res.json(result);
}

// POST /api/auth/refresh
export async function refresh(req: Request, res: Response): Promise<void> {
    try {
        const { refreshToken, ...result } = await authService.refresh(
            readRefreshCookie(req),
            sessionMeta(req)
        );
        setRefreshCookie(res, refreshToken);
        res.json(result);
    } catch (error) {
        // Session invalide : on efface le cookie pour que le front ne réessaie pas en boucle
        if (error instanceof AppError) clearRefreshCookie(res);
        throw error;
    }
}

// POST /api/auth/logout
export async function logout(req: Request, res: Response): Promise<void> {
    await authService.logout(readRefreshCookie(req));
    clearRefreshCookie(res);
    res.status(204).end();
}

// POST /api/auth/logout-all
export async function logoutAll(req: Request, res: Response): Promise<void> {
    const revokedSessions = await authService.logoutAll(req.user!.id);
    clearRefreshCookie(res);
    res.json({ revokedSessions });
}

// GET /api/auth/me
export async function me(req: Request, res: Response): Promise<void> {
    const user = await authService.getCurrentUser(req.user!.id);
    res.json({ user });
}
