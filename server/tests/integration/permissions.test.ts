import { beforeEach, describe, expect, it } from "vitest";

import {
    api,
    bearer,
    createUserWithToken,
    prisma,
    resetDatabase,
} from "../helpers/index.ts";

type TestUser = Awaited<ReturnType<typeof createUserWithToken>>;

let owner: TestUser;
let manager: TestUser;
let member: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let admin: TestUser;
let projectId: string;

// Chaque test part d'un projet avec un membre de chaque rôle
beforeEach(async () => {
    await resetDatabase();

    [owner, manager, member, viewer, outsider, admin] = await Promise.all([
        createUserWithToken({ name: "Owner" }),
        createUserWithToken({ name: "Manager" }),
        createUserWithToken({ name: "Member" }),
        createUserWithToken({ name: "Viewer" }),
        createUserWithToken({ name: "Outsider" }),
        createUserWithToken({ name: "Admin", role: "ADMIN" }),
    ]);

    const res = await api().post("/api/projects").set(bearer(owner.token)).send({ name: "Projet" });
    projectId = res.body.project.id;

    await prisma.projectMember.createMany({
        data: [
            { projectId, userId: manager.id, role: "MANAGER" },
            { projectId, userId: member.id, role: "MEMBER" },
            { projectId, userId: viewer.id, role: "VIEWER" },
        ],
    });
});

const project = (path = "") => `/api/projects/${projectId}${path}`;

async function createTask(author: TestUser, body: Record<string, unknown> = {}) {
    const res = await api()
        .post(project("/tasks"))
        .set(bearer(author.token))
        .send({ title: "Tâche", ...body });
    expect(res.status).toBe(201);
    return res.body.task as { id: string };
}

describe("accès aux routes protégées", () => {
    it("401 sans token", async () => {
        expect((await api().get("/api/projects")).status).toBe(401);
    });

    it("403 EMAIL_NOT_VERIFIED si l'email n'est pas vérifié", async () => {
        const unverified = await createUserWithToken({ verified: false });
        const res = await api().get("/api/projects").set(bearer(unverified.token));

        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe("EMAIL_NOT_VERIFIED");
    });

    it("le créateur d'un projet en devient OWNER", async () => {
        const res = await api().get(project()).set(bearer(owner.token));
        expect(res.body.project.myRole).toBe("OWNER");
    });

    it("chacun ne liste que ses propres projets", async () => {
        await api().post("/api/projects").set(bearer(outsider.token)).send({ name: "Privé" });

        const res = await api().get("/api/projects").set(bearer(member.token));
        expect(res.body.projects).toHaveLength(1);
        expect(res.body.projects[0]).toMatchObject({ id: projectId, myRole: "MEMBER" });
    });
});

describe("non-membres : le projet est invisible (404, jamais 403)", () => {
    it.each([
        ["GET", ""],
        ["PATCH", ""],
        ["DELETE", ""],
        ["GET", "/members"],
        ["GET", "/tasks"],
        ["POST", "/tasks"],
    ])("%s /projects/:id%s → 404", async (method, path) => {
        const res = await api()
            [method.toLowerCase() as "get"](project(path))
            .set(bearer(outsider.token))
            .send({ name: "x", title: "x" });

        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe("PROJECT_NOT_FOUND");
    });

    it("404 pour un projet inexistant", async () => {
        const res = await api()
            .get("/api/projects/00000000-0000-4000-8000-000000000000")
            .set(bearer(owner.token));
        expect(res.status).toBe(404);
    });
});

describe("permissions sur le projet", () => {
    it.each([
        ["owner", 200],
        ["manager", 200],
        ["member", 403],
        ["viewer", 403],
    ] as const)("%s modifie le projet → %i", async (who, status) => {
        const user = { owner, manager, member, viewer }[who];
        const res = await api().patch(project()).set(bearer(user.token)).send({ name: "Nouveau nom" });
        expect(res.status).toBe(status);
    });

    it.each([
        ["manager", 403],
        ["member", 403],
        ["viewer", 403],
        ["owner", 204],
    ] as const)("%s supprime le projet → %i", async (who, status) => {
        const user = { owner, manager, member, viewer }[who];
        const res = await api().delete(project()).set(bearer(user.token));
        expect(res.status).toBe(status);
    });

    it("tous les membres lisent le projet avec leur rôle", async () => {
        for (const [user, role] of [[manager, "MANAGER"], [member, "MEMBER"], [viewer, "VIEWER"]] as const) {
            const res = await api().get(project()).set(bearer(user.token));
            expect(res.body.project.myRole).toBe(role);
        }
    });
});

describe("gestion des membres", () => {
    const add = (actor: TestUser, email: string, role: string) =>
        api().post(project("/members")).set(bearer(actor.token)).send({ email, role });
    const setRole = (actor: TestUser, target: TestUser, role: string) =>
        api().patch(project(`/members/${target.id}`)).set(bearer(actor.token)).send({ role });
    const remove = (actor: TestUser, target: TestUser) =>
        api().delete(project(`/members/${target.id}`)).set(bearer(actor.token));

    it("OWNER ajoute un membre avec n'importe quel rôle", async () => {
        expect((await add(owner, outsider.email, "OWNER")).status).toBe(201);
    });

    it("MANAGER ajoute un MEMBER ou un VIEWER, mais pas un MANAGER ni un OWNER", async () => {
        expect((await add(manager, outsider.email, "MANAGER")).body.error.code).toBe("ROLE_NOT_ASSIGNABLE");
        expect((await add(manager, outsider.email, "OWNER")).body.error.code).toBe("ROLE_NOT_ASSIGNABLE");
        expect((await add(manager, outsider.email, "VIEWER")).status).toBe(201);
    });

    it.each(["member", "viewer"] as const)("%s ne peut pas ajouter de membre", async (who) => {
        const user = { member, viewer }[who];
        expect((await add(user, outsider.email, "VIEWER")).status).toBe(403);
    });

    it("409 si l'utilisateur est déjà membre, 404 s'il n'existe pas", async () => {
        expect((await add(owner, member.email, "VIEWER")).body.error.code).toBe("ALREADY_MEMBER");
        expect((await add(owner, "personne@test.local", "VIEWER")).body.error.code).toBe("USER_NOT_FOUND");
    });

    it("MANAGER change le rôle d'un MEMBER mais pas celui d'un OWNER", async () => {
        expect((await setRole(manager, member, "VIEWER")).status).toBe(200);
        expect((await setRole(manager, owner, "VIEWER")).status).toBe(403);
    });

    it("personne ne change son propre rôle", async () => {
        const res = await setRole(manager, manager, "OWNER");
        expect(res.body.error.code).toBe("CANNOT_CHANGE_OWN_ROLE");
    });

    it("le dernier OWNER ne peut être ni rétrogradé ni retiré", async () => {
        const coOwner = await createUserWithToken();
        await prisma.projectMember.create({ data: { projectId, userId: coOwner.id, role: "OWNER" } });

        // Avec deux OWNER : rétrogradation possible
        expect((await setRole(owner, coOwner, "MEMBER")).status).toBe(200);
        // Désormais seul OWNER : il ne peut pas quitter le projet
        const leave = await remove(owner, owner);
        expect(leave.status).toBe(409);
        expect(leave.body.error.code).toBe("LAST_OWNER");
    });

    it("tout membre peut quitter le projet", async () => {
        expect((await remove(viewer, viewer)).status).toBe(204);
        expect((await api().get(project()).set(bearer(viewer.token))).status).toBe(404);
    });

    it("un MEMBER ne peut pas retirer quelqu'un d'autre", async () => {
        expect((await remove(member, viewer)).status).toBe(403);
    });

    it("retirer un membre désassigne ses tâches du projet", async () => {
        const task = await createTask(owner, { assigneeId: member.id });
        expect((await remove(manager, member)).status).toBe(204);

        const stored = await prisma.task.findUniqueOrThrow({ where: { id: task.id } });
        expect(stored.assigneeId).toBeNull();
    });

    it("n'expose que l'id, le nom et l'email des membres", async () => {
        const res = await api().get(project("/members")).set(bearer(viewer.token));

        expect(res.status).toBe(200);
        for (const m of res.body.members) {
            expect(Object.keys(m.user).sort()).toEqual(["email", "id", "name"]);
        }
    });
});

describe("tâches et règles de propriété", () => {
    const update = (actor: TestUser, taskId: string) =>
        api().patch(project(`/tasks/${taskId}`)).set(bearer(actor.token)).send({ title: "Modifiée" });
    const remove = (actor: TestUser, taskId: string) =>
        api().delete(project(`/tasks/${taskId}`)).set(bearer(actor.token));

    it("VIEWER lit les tâches mais ne peut pas en créer", async () => {
        await createTask(owner);
        expect((await api().get(project("/tasks")).set(bearer(viewer.token))).status).toBe(200);

        const res = await api().post(project("/tasks")).set(bearer(viewer.token)).send({ title: "x" });
        expect(res.status).toBe(403);
    });

    it("refuse d'assigner une tâche à un non-membre", async () => {
        const res = await api()
            .post(project("/tasks"))
            .set(bearer(member.token))
            .send({ title: "x", assigneeId: outsider.id });
        expect(res.body.error.code).toBe("ASSIGNEE_NOT_MEMBER");
    });

    it("OWNER et MANAGER modifient et suppriment toutes les tâches", async () => {
        const t1 = await createTask(member);
        const t2 = await createTask(member);

        expect((await update(owner, t1.id)).status).toBe(200);
        expect((await update(manager, t2.id)).status).toBe(200);
        expect((await remove(owner, t1.id)).status).toBe(204);
        expect((await remove(manager, t2.id)).status).toBe(204);
    });

    it("MEMBER modifie et supprime les tâches qu'il a créées", async () => {
        const task = await createTask(member);
        expect((await update(member, task.id)).status).toBe(200);
        expect((await remove(member, task.id)).status).toBe(204);
    });

    it("MEMBER modifie une tâche qui lui est assignée, mais ne peut pas la supprimer", async () => {
        const task = await createTask(owner, { assigneeId: member.id });
        expect((await update(member, task.id)).status).toBe(200);
        expect((await remove(member, task.id)).status).toBe(403);
    });

    it("MEMBER ne touche pas aux tâches des autres", async () => {
        const task = await createTask(owner);
        expect((await update(member, task.id)).status).toBe(403);
        expect((await remove(member, task.id)).status).toBe(403);
    });

    it("VIEWER ne modifie ni ne supprime aucune tâche", async () => {
        const task = await createTask(owner, { assigneeId: viewer.id });
        expect((await update(viewer, task.id)).status).toBe(403);
        expect((await remove(viewer, task.id)).status).toBe(403);
    });

    it("n'expose que l'id et le nom du créateur et de l'assigné", async () => {
        await createTask(owner, { assigneeId: member.id });
        const res = await api().get(project("/tasks")).set(bearer(viewer.token));

        expect(Object.keys(res.body.tasks[0].creator).sort()).toEqual(["id", "name"]);
        expect(Object.keys(res.body.tasks[0].assignee).sort()).toEqual(["id", "name"]);
    });
});

describe("IDOR : une tâche n'est accessible que via son propre projet", () => {
    it("une tâche d'un autre projet est introuvable via l'URL de ce projet", async () => {
        const other = await api().post("/api/projects").set(bearer(outsider.token)).send({ name: "Autre" });
        const otherProjectId = other.body.project.id;
        const secret = await api()
            .post(`/api/projects/${otherProjectId}/tasks`)
            .set(bearer(outsider.token))
            .send({ title: "Secret" });
        const taskId = secret.body.task.id;

        // owner est OWNER de son projet, mais la tâche appartient à un autre projet
        const read = await api().get(project(`/tasks/${taskId}`)).set(bearer(owner.token));
        const edit = await api().patch(project(`/tasks/${taskId}`)).set(bearer(owner.token)).send({ title: "Piraté" });
        const del = await api().delete(project(`/tasks/${taskId}`)).set(bearer(owner.token));

        for (const res of [read, edit, del]) {
            expect(res.status).toBe(404);
            expect(res.body.error.code).toBe("TASK_NOT_FOUND");
        }
        const stored = await prisma.task.findUniqueOrThrow({ where: { id: taskId } });
        expect(stored.title).toBe("Secret");
    });
});

describe("rôles globaux (ADMIN)", () => {
    it("ADMIN accède à tous les projets avec les droits d'un OWNER", async () => {
        const res = await api().get(project()).set(bearer(admin.token));
        expect(res.status).toBe(200);
        expect(res.body.project.myRole).toBe("OWNER");
    });

    it("seul un ADMIN liste les utilisateurs, sans jamais exposer le hash", async () => {
        expect((await api().get("/api/users").set(bearer(owner.token))).status).toBe(403);

        const res = await api().get("/api/users?page=1&pageSize=2").set(bearer(admin.token));
        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({ page: 1, pageSize: 2, total: 6 });
        expect(res.body.items).toHaveLength(2);
        expect(JSON.stringify(res.body)).not.toContain("passwordHash");
    });

    it("un changement de rôle global s'applique immédiatement, sans nouveau token", async () => {
        expect((await api().get("/api/users").set(bearer(member.token))).status).toBe(403);

        await api().patch(`/api/users/${member.id}/role`).set(bearer(admin.token)).send({ role: "ADMIN" });
        expect((await api().get("/api/users").set(bearer(member.token))).status).toBe(200);

        await api().patch(`/api/users/${member.id}/role`).set(bearer(admin.token)).send({ role: "USER" });
        expect((await api().get("/api/users").set(bearer(member.token))).status).toBe(403);
    });

    it("un ADMIN ne peut pas se retirer lui-même le rôle ADMIN", async () => {
        const res = await api().patch(`/api/users/${admin.id}/role`).set(bearer(admin.token)).send({ role: "USER" });
        expect(res.body.error.code).toBe("CANNOT_DEMOTE_SELF");
    });

    it("refuse un rôle global invalide", async () => {
        const res = await api().patch(`/api/users/${member.id}/role`).set(bearer(admin.token)).send({ role: "ROOT" });
        expect(res.status).toBe(400);
    });
});
