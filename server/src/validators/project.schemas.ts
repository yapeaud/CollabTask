import { z } from "zod";

const projectRole = z.enum(["OWNER", "MANAGER", "MEMBER", "VIEWER"], {
    error: "Rôle invalide (OWNER, MANAGER, MEMBER ou VIEWER)",
});

// ── Projets ──

export const createProjectSchema = z.object({
    name: z.string().trim().min(1, "Le nom est obligatoire").max(100),
    description: z.string().trim().max(2000).optional(),
});

export const updateProjectSchema = z
    .object({
        name: z.string().trim().min(1).max(100).optional(),
        description: z.string().trim().max(2000).nullable().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { error: "Aucune modification fournie" });

// ── Membres ──

export const addMemberSchema = z.object({
    email: z.string().trim().toLowerCase().pipe(z.email({ error: "Email invalide" })),
    role: projectRole.default("MEMBER"),
});

export const updateMemberSchema = z.object({
    role: projectRole,
});

// ── Tâches ──

export const createTaskSchema = z.object({
    title: z.string().trim().min(1, "Le titre est obligatoire").max(200),
    description: z.string().trim().max(5000).optional(),
    assigneeId: z.uuid({ error: "assigneeId invalide" }).nullable().optional(),
});

export const updateTaskSchema = z
    .object({
        title: z.string().trim().min(1).max(200).optional(),
        description: z.string().trim().max(5000).nullable().optional(),
        assigneeId: z.uuid({ error: "assigneeId invalide" }).nullable().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { error: "Aucune modification fournie" });

// ── Utilisateurs (administration) ──

export const updateUserRoleSchema = z.object({
    role: z.enum(["USER", "ADMIN"], { error: "Rôle invalide (USER ou ADMIN)" }),
});

export const listUsersQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type AddMemberInput = z.infer<typeof addMemberSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
