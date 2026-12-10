import prisma from "../../app/lib/prisma.ts";
import type { ProjectRole } from "../../app/generated/prisma/client.ts";
import { can, canAssignRole, canManageMember } from "../auth/permissions.ts";
import { AppError } from "../utils/AppError.ts";
import type { AddMemberInput } from "../validators/project.schemas.ts";

// Données d'un membre visibles par les autres membres du projet (jamais plus)
const memberSelect = {
    role: true,
    joinedAt: true,
    user: { select: { id: true, name: true, email: true } },
} as const;

export type Actor = {
    userId: string;
    role: ProjectRole;
    viaAdmin: boolean;
};

async function findMember(projectId: string, userId: string) {
    const member = await prisma.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId } },
        select: { userId: true, role: true },
    });
    if (!member) throw new AppError(404, "MEMBER_NOT_FOUND", "Membre introuvable dans ce projet");
    return member;
}

// Un projet doit toujours garder au moins un OWNER
async function assertNotLastOwner(projectId: string): Promise<void> {
    const owners = await prisma.projectMember.count({ where: { projectId, role: "OWNER" } });
    if (owners <= 1) {
        throw new AppError(
            409,
            "LAST_OWNER",
            "Le projet doit garder au moins un propriétaire : nommez d'abord un autre OWNER"
        );
    }
}

export async function listMembers(projectId: string) {
    return prisma.projectMember.findMany({
        where: { projectId },
        orderBy: { joinedAt: "asc" },
        select: memberSelect,
    });
}

/**
 * Ajoute un utilisateur existant au projet.
 * Un MANAGER ne peut ajouter que des MEMBER ou VIEWER.
 */
export async function addMember(projectId: string, actor: Actor, input: AddMemberInput) {
    if (!canAssignRole(actor.role, input.role)) {
        throw new AppError(403, "ROLE_NOT_ASSIGNABLE", "Vous ne pouvez pas attribuer ce rôle");
    }

    const user = await prisma.user.findUnique({
        where: { email: input.email },
        select: { id: true },
    });
    if (!user) throw new AppError(404, "USER_NOT_FOUND", "Aucun utilisateur avec cet email");

    const existing = await prisma.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId: user.id } },
        select: { role: true },
    });
    if (existing) throw new AppError(409, "ALREADY_MEMBER", "Cet utilisateur est déjà membre du projet");

    return prisma.projectMember.create({
        data: { projectId, userId: user.id, role: input.role },
        select: memberSelect,
    });
}

/**
 * Change le rôle d'un membre.
 * - on ne change pas son propre rôle (sauf ADMIN global)
 * - on ne gère que les membres de rang inférieur (sauf OWNER)
 * - on n'attribue qu'un rôle inférieur au sien (sauf OWNER)
 * - le dernier OWNER ne peut pas être rétrogradé
 */
export async function updateMemberRole(
    projectId: string,
    actor: Actor,
    targetUserId: string,
    newRole: ProjectRole
) {
    const target = await findMember(projectId, targetUserId);

    if (target.userId === actor.userId && !actor.viaAdmin) {
        throw new AppError(403, "CANNOT_CHANGE_OWN_ROLE", "Vous ne pouvez pas modifier votre propre rôle");
    }
    if (!canManageMember(actor.role, target.role) || !canAssignRole(actor.role, newRole)) {
        throw new AppError(403, "FORBIDDEN", "Vous n'avez pas les droits pour cette action");
    }
    if (target.role === "OWNER" && newRole !== "OWNER") {
        await assertNotLastOwner(projectId);
    }

    return prisma.projectMember.update({
        where: { projectId_userId: { projectId, userId: targetUserId } },
        data: { role: newRole },
        select: memberSelect,
    });
}

/**
 * Retire un membre du projet, ou quitte le projet (actor = target).
 * Ses tâches assignées dans ce projet sont désassignées.
 */
export async function removeMember(projectId: string, actor: Actor, targetUserId: string) {
    const target = await findMember(projectId, targetUserId);
    const leaving = target.userId === actor.userId;

    if (!leaving) {
        const allowed =
            can(actor.role, "member", "manage") && canManageMember(actor.role, target.role);
        if (!allowed) {
            throw new AppError(403, "FORBIDDEN", "Vous n'avez pas les droits pour cette action");
        }
    }
    if (target.role === "OWNER") {
        await assertNotLastOwner(projectId);
    }

    await prisma.$transaction([
        prisma.task.updateMany({
            where: { projectId, assigneeId: targetUserId },
            data: { assigneeId: null },
        }),
        prisma.projectMember.delete({
            where: { projectId_userId: { projectId, userId: targetUserId } },
        }),
    ]);
}
