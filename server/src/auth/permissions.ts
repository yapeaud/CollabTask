import type { ProjectRole } from "../../app/generated/prisma/client.ts";

/**
 * ─────────────────────────────────────────────
 * Matrice des permissions par ressource
 * ─────────────────────────────────────────────
 *
 * Pour chaque ressource et chaque action : les rôles de projet autorisés.
 * C'est la SEULE source de vérité des droits dans un projet.
 *
 * Les actions "...Own" s'appliquent uniquement aux ressources dont
 * l'utilisateur est propriétaire (voir canActOnTask).
 *
 *                  OWNER  MANAGER  MEMBER  VIEWER
 * project.read       ✔       ✔       ✔       ✔
 * project.update     ✔       ✔
 * project.delete     ✔
 * member.read        ✔       ✔       ✔       ✔
 * member.manage      ✔       ✔                      (+ règles de hiérarchie)
 * task.read          ✔       ✔       ✔       ✔
 * task.create        ✔       ✔       ✔
 * task.update        ✔       ✔
 * task.updateOwn                     ✔              (créateur ou assigné)
 * task.delete        ✔       ✔
 * task.deleteOwn                     ✔              (créateur)
 */
const ALL: readonly ProjectRole[] = ["OWNER", "MANAGER", "MEMBER", "VIEWER"];
const LEADS: readonly ProjectRole[] = ["OWNER", "MANAGER"];
const CONTRIBUTORS: readonly ProjectRole[] = ["OWNER", "MANAGER", "MEMBER"];

export const PERMISSIONS = {
    project: {
        read: ALL,
        update: LEADS,
        delete: ["OWNER"],
    },
    member: {
        read: ALL,
        manage: LEADS,
    },
    task: {
        read: ALL,
        create: CONTRIBUTORS,
        update: LEADS,
        updateOwn: ["MEMBER"],
        delete: LEADS,
        deleteOwn: ["MEMBER"],
    },
} as const satisfies Record<string, Record<string, readonly ProjectRole[]>>;

export type Resource = keyof typeof PERMISSIONS;
export type Action<R extends Resource> = keyof (typeof PERMISSIONS)[R] & string;

/**
 * Le rôle donné peut-il effectuer cette action sur cette ressource ?
 */
export function can<R extends Resource>(role: ProjectRole, resource: R, action: Action<R>): boolean {
    const rules = PERMISSIONS[resource] as Record<string, readonly ProjectRole[]>;
    return rules[action]?.includes(role) ?? false;
}

// ─────────────────────────────────────────────
// Règles de propriété
// ─────────────────────────────────────────────

type TaskOwnership = { creatorId: string; assigneeId: string | null };

/**
 * Droit sur une tâche précise, en tenant compte de la propriété :
 * - update : droit général, ou updateOwn si créateur ou assigné
 * - delete : droit général, ou deleteOwn si créateur
 */
export function canActOnTask(
    role: ProjectRole,
    action: "update" | "delete",
    task: TaskOwnership,
    userId: string
): boolean {
    if (can(role, "task", action)) return true;

    if (action === "update") {
        const isOwner = task.creatorId === userId || task.assigneeId === userId;
        return isOwner && can(role, "task", "updateOwn");
    }

    return task.creatorId === userId && can(role, "task", "deleteOwn");
}

// ─────────────────────────────────────────────
// Hiérarchie des rôles (gestion des membres)
// ─────────────────────────────────────────────

export const ROLE_RANK: Record<ProjectRole, number> = {
    OWNER: 4,
    MANAGER: 3,
    MEMBER: 2,
    VIEWER: 1,
};

/**
 * Un rôle peut-il en attribuer un autre ?
 * L'OWNER peut tout attribuer ; les autres uniquement un rôle inférieur au leur
 * (un MANAGER ne peut pas créer un autre MANAGER ni un OWNER).
 */
export function canAssignRole(actor: ProjectRole, role: ProjectRole): boolean {
    return actor === "OWNER" || ROLE_RANK[role] < ROLE_RANK[actor];
}

/**
 * Un rôle peut-il modifier ou retirer un membre ayant le rôle cible ?
 * L'OWNER peut gérer tout le monde ; les autres uniquement les rôles inférieurs.
 */
export function canManageMember(actor: ProjectRole, target: ProjectRole): boolean {
    return actor === "OWNER" || ROLE_RANK[target] < ROLE_RANK[actor];
}
