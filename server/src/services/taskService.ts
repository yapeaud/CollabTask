import prisma from "../../app/lib/prisma.ts";
import { canActOnTask } from "../auth/permissions.ts";
import { AppError } from "../utils/AppError.ts";
import type { CreateTaskInput, UpdateTaskInput } from "../validators/project.schemas.ts";
import type { Actor } from "./memberService.ts";

// Seuls l'id et le nom du créateur et de l'assigné sont exposés
const taskSelect = {
    id: true,
    title: true,
    description: true,
    projectId: true,
    createdAt: true,
    updatedAt: true,
    creator: { select: { id: true, name: true } },
    assignee: { select: { id: true, name: true } },
} as const;

/**
 * Charge une tâche EN FILTRANT PAR PROJET.
 * Sans ce filtre, un membre du projet A pourrait lire ou modifier une tâche
 * du projet B en mettant son id dans l'URL du projet A (faille IDOR).
 */
async function findTaskInProject(projectId: string, taskId: string) {
    const task = await prisma.task.findFirst({
        where: { id: taskId, projectId },
        select: { id: true, creatorId: true, assigneeId: true },
    });
    if (!task) throw new AppError(404, "TASK_NOT_FOUND", "Tâche introuvable");
    return task;
}

// On ne peut assigner une tâche qu'à un membre du projet
async function assertAssigneeIsMember(projectId: string, assigneeId: string | null | undefined) {
    if (!assigneeId) return;
    const member = await prisma.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId: assigneeId } },
        select: { userId: true },
    });
    if (!member) {
        throw new AppError(400, "ASSIGNEE_NOT_MEMBER", "La personne assignée doit être membre du projet");
    }
}

export async function listTasks(projectId: string) {
    return prisma.task.findMany({
        where: { projectId },
        orderBy: { createdAt: "desc" },
        select: taskSelect,
    });
}

export async function getTask(projectId: string, taskId: string) {
    const task = await prisma.task.findFirst({
        where: { id: taskId, projectId },
        select: taskSelect,
    });
    if (!task) throw new AppError(404, "TASK_NOT_FOUND", "Tâche introuvable");
    return task;
}

export async function createTask(projectId: string, actor: Actor, input: CreateTaskInput) {
    await assertAssigneeIsMember(projectId, input.assigneeId);

    return prisma.task.create({
        data: {
            title: input.title,
            description: input.description,
            assigneeId: input.assigneeId ?? null,
            projectId,
            creatorId: actor.userId,
        },
        select: taskSelect,
    });
}

/**
 * OWNER / MANAGER : toutes les tâches. MEMBER : ses tâches (créateur ou assigné).
 */
export async function updateTask(
    projectId: string,
    taskId: string,
    actor: Actor,
    input: UpdateTaskInput
) {
    const task = await findTaskInProject(projectId, taskId);

    if (!canActOnTask(actor.role, "update", task, actor.userId)) {
        throw new AppError(403, "FORBIDDEN", "Vous ne pouvez modifier que vos propres tâches");
    }
    await assertAssigneeIsMember(projectId, input.assigneeId);

    return prisma.task.update({
        where: { id: task.id },
        data: input,
        select: taskSelect,
    });
}

/**
 * OWNER / MANAGER : toutes les tâches. MEMBER : les tâches qu'il a créées.
 */
export async function deleteTask(projectId: string, taskId: string, actor: Actor): Promise<void> {
    const task = await findTaskInProject(projectId, taskId);

    if (!canActOnTask(actor.role, "delete", task, actor.userId)) {
        throw new AppError(403, "FORBIDDEN", "Vous ne pouvez supprimer que les tâches que vous avez créées");
    }

    await prisma.task.delete({ where: { id: task.id } });
}
