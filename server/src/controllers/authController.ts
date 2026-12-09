import type { Request, Response } from "express";

import * as authService from "../services/authService.ts";

// Les contrôleurs restent minces : la logique est dans authService.
// Les erreurs levées sont transmises automatiquement à errorHandler (Express 5).

// POST /api/auth/register
export async function register(req: Request, res: Response): Promise<void> {
    const result = await authService.register(req.body);
    res.status(201).json(result);
}

// POST /api/auth/login
export async function login(req: Request, res: Response): Promise<void> {
    const result = await authService.login(req.body);
    res.json(result);
}

// GET /api/auth/me
export async function me(req: Request, res: Response): Promise<void> {
    const user = await authService.getCurrentUser(req.user!.id);
    res.json({ user });
}
