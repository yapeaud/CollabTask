import { describe, expect, it } from "vitest";

import {
    PERMISSIONS,
    can,
    canActOnTask,
    canAssignRole,
    canManageMember,
} from "../../src/auth/permissions.ts";

type Role = "OWNER" | "MANAGER" | "MEMBER" | "VIEWER";
const ROLES: Role[] = ["OWNER", "MANAGER", "MEMBER", "VIEWER"];

/**
 * Spécification attendue, écrite indépendamment de PERMISSIONS :
 * si quelqu'un modifie la matrice par erreur, ce test échoue.
 */
const EXPECTED: Record<string, Record<string, Role[]>> = {
    project: {
        read: ["OWNER", "MANAGER", "MEMBER", "VIEWER"],
        update: ["OWNER", "MANAGER"],
        delete: ["OWNER"],
    },
    member: {
        read: ["OWNER", "MANAGER", "MEMBER", "VIEWER"],
        manage: ["OWNER", "MANAGER"],
    },
    task: {
        read: ["OWNER", "MANAGER", "MEMBER", "VIEWER"],
        create: ["OWNER", "MANAGER", "MEMBER"],
        update: ["OWNER", "MANAGER"],
        updateOwn: ["MEMBER"],
        delete: ["OWNER", "MANAGER"],
        deleteOwn: ["MEMBER"],
    },
};

const cases = Object.entries(EXPECTED).flatMap(([resource, actions]) =>
    Object.entries(actions).flatMap(([action, allowed]) =>
        ROLES.map((role) => ({ resource, action, role, allowed: allowed.includes(role) }))
    )
);

describe("matrice des permissions", () => {
    it("contient exactement les ressources et actions spécifiées", () => {
        const actual = Object.fromEntries(
            Object.entries(PERMISSIONS).map(([r, actions]) => [r, Object.keys(actions).sort()])
        );
        const expected = Object.fromEntries(
            Object.entries(EXPECTED).map(([r, actions]) => [r, Object.keys(actions).sort()])
        );
        expect(actual).toEqual(expected);
    });

    it.each(cases)("$role → $resource / $action : $allowed",({ resource, action, role, allowed }) => {
        expect(can(role, resource as never, action as never)).toBe(allowed);
    });

    it("refuse une action inconnue", () => {
        expect(can("OWNER", "task", "archive" as never)).toBe(false);
    });
});

describe("canActOnTask (règles de propriété)", () => {
    const me = "user-me";
    const other = "user-other";
    const createdByMe = { creatorId: me, assigneeId: null };
    const assignedToMe = { creatorId: other, assigneeId: me };
    const notMine = { creatorId: other, assigneeId: other };

    it.each(["OWNER", "MANAGER"] as const)("%s modifie et supprime toutes les tâches", (role) => {
        expect(canActOnTask(role, "update", notMine, me)).toBe(true);
        expect(canActOnTask(role, "delete", notMine, me)).toBe(true);
    });

    it("MEMBER modifie une tâche qu'il a créée ou qui lui est assignée", () => {
        expect(canActOnTask("MEMBER", "update", createdByMe, me)).toBe(true);
        expect(canActOnTask("MEMBER", "update", assignedToMe, me)).toBe(true);
        expect(canActOnTask("MEMBER", "update", notMine, me)).toBe(false);
    });

    it("MEMBER supprime uniquement une tâche qu'il a créée", () => {
        expect(canActOnTask("MEMBER", "delete", createdByMe, me)).toBe(true);
        expect(canActOnTask("MEMBER", "delete", assignedToMe, me)).toBe(false);
        expect(canActOnTask("MEMBER", "delete", notMine, me)).toBe(false);
    });

    it("VIEWER ne modifie ni ne supprime rien, même ses propres tâches", () => {
        expect(canActOnTask("VIEWER", "update", createdByMe, me)).toBe(false);
        expect(canActOnTask("VIEWER", "update", assignedToMe, me)).toBe(false);
        expect(canActOnTask("VIEWER", "delete", createdByMe, me)).toBe(false);
    });
});

describe("hiérarchie des rôles", () => {
    it("OWNER attribue tous les rôles et gère tout le monde", () => {
        for (const role of ROLES) {
            expect(canAssignRole("OWNER", role)).toBe(true);
            expect(canManageMember("OWNER", role)).toBe(true);
        }
    });

    it("MANAGER attribue et gère uniquement MEMBER et VIEWER", () => {
        expect(canAssignRole("MANAGER", "OWNER")).toBe(false);
        expect(canAssignRole("MANAGER", "MANAGER")).toBe(false);
        expect(canAssignRole("MANAGER", "MEMBER")).toBe(true);
        expect(canAssignRole("MANAGER", "VIEWER")).toBe(true);

        expect(canManageMember("MANAGER", "OWNER")).toBe(false);
        expect(canManageMember("MANAGER", "MANAGER")).toBe(false);
        expect(canManageMember("MANAGER", "MEMBER")).toBe(true);
        expect(canManageMember("MANAGER", "VIEWER")).toBe(true);
    });

    it("MEMBER ne peut attribuer que VIEWER (mais n'a pas member.manage)", () => {
        expect(canAssignRole("MEMBER", "MEMBER")).toBe(false);
        expect(canAssignRole("MEMBER", "VIEWER")).toBe(true);
        expect(can("MEMBER", "member", "manage")).toBe(false);
    });
});
