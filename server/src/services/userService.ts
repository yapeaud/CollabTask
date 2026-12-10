import prisma from "../../app/lib/prisma.ts";
import { AppError } from "../utils/AppError.ts";
import { publicUserSelect } from "./authService.ts";

/**
 * Liste paginée des utilisateurs (administration).
 */
export async function listUsers(page: number, pageSize: number) {
    const [items, total] = await prisma.$transaction([
        prisma.user.findMany({
            orderBy: { createdAt: "asc" },
            skip: (page - 1) * pageSize,
            take: pageSize,
            select: publicUserSelect,
        }),
        prisma.user.count(),
    ]);
    return { items, page, pageSize, total };
}

/**
 * Change le rôle global d'un utilisateur (USER / ADMIN).
 * Pris en compte immédiatement : authenticate relit le rôle en base à chaque requête.
 * Un administrateur ne peut pas se retirer lui-même le rôle ADMIN
 * (évite de bloquer la plateforme sans administrateur).
 */
export async function updateUserRole(actorId: string, targetId: string, role: "USER" | "ADMIN") {
    if (actorId === targetId && role !== "ADMIN") {
        throw new AppError(400, "CANNOT_DEMOTE_SELF", "Vous ne pouvez pas retirer votre propre rôle d'administrateur");
    }

    const target = await prisma.user.findUnique({ where: { id: targetId }, select: { id: true } });
    if (!target) throw new AppError(404, "USER_NOT_FOUND", "Utilisateur introuvable");

    return prisma.user.update({
        where: { id: targetId },
        data: { role },
        select: publicUserSelect,
    });
}
