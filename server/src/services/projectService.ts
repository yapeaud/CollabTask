import prisma from "../../app/lib/prisma.ts";
import type { ProjectRole } from "../../app/generated/prisma/client.ts";
import { AppError } from "../utils/AppError.ts";
import type { CreateProjectInput, UpdateProjectInput } from "../validators/project.schemas.ts";

const projectSelect = {
    id: true,
    name: true,
    description: true,
    createdAt: true,
    updatedAt: true,
} as const;

/**
 * Projets dont l'utilisateur est membre, avec son rôle dans chacun.
 * Un utilisateur ne voit jamais les projets dont il n'est pas membre.
 */
export async function listMyProjects(userId: string) {
    const memberships = await prisma.projectMember.findMany({
        where: { userId },
        orderBy: { project: { updatedAt: "desc" } },
        select: {
            role: true,
            project: {
                select: {
                    ...projectSelect,
                    _count: { select: { members: true, tasks: true } },
                },
            },
        },
    });

    return memberships.map(({ role, project: { _count, ...project } }) => ({
        ...project,
        myRole: role,
        membersCount: _count.members,
        tasksCount: _count.tasks,
    }));
}

/**
 * Crée un projet : le créateur en devient OWNER.
 */
export async function createProject(userId: string, input: CreateProjectInput) {
    const project = await prisma.project.create({
        data: {
            name: input.name,
            description: input.description,
            members: { create: { userId, role: "OWNER" } },
        },
        select: projectSelect,
    });
    return { ...project, myRole: "OWNER" as const };
}

export async function getProject(projectId: string, myRole: ProjectRole) {
    const project = await prisma.project.findUnique({
        where: { id: projectId },
        select: projectSelect,
    });
    if (!project) throw new AppError(404, "PROJECT_NOT_FOUND", "Projet introuvable");
    return { ...project, myRole };
}

export async function updateProject(projectId: string, input: UpdateProjectInput) {
    return prisma.project.update({
        where: { id: projectId },
        data: input,
        select: projectSelect,
    });
}

/**
 * Supprime le projet avec ses membres et ses tâches (cascade en base).
 */
export async function deleteProject(projectId: string): Promise<void> {
    await prisma.project.delete({ where: { id: projectId } });
}
