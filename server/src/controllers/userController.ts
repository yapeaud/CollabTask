import type { Request, Response } from "express";

import * as userService from "../services/userService.ts";

// GET /api/users?page=1&pageSize=20 (ADMIN)
export async function listUsers(_req: Request, res: Response): Promise<void> {
    const { page, pageSize } = res.locals.query as { page: number; pageSize: number };
    res.json(await userService.listUsers(page, pageSize));
}

// PATCH /api/users/:userId/role (ADMIN)
export async function updateUserRole(req: Request, res: Response): Promise<void> {
    const user = await userService.updateUserRole(req.user!.id, String(req.params.userId), req.body.role);
    res.json({ user });
}
