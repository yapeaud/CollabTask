import { Router } from "express";

import * as ctrl from "../controllers/projectController.ts";
import { authenticate, requireVerifiedEmail } from "../middlewares/auth.middleware.ts";
import { requireProjectPermission } from "../middlewares/projectAccess.ts";
import { validate } from "../middlewares/validate.ts";
import {
    addMemberSchema,
    createProjectSchema,
    createTaskSchema,
    updateMemberSchema,
    updateProjectSchema,
    updateTaskSchema,
} from "../validators/project.schemas.ts";

// Routes des projets, montées sur /api/projects
// Ordre des contrôles : authentification → email vérifié → permission → validation du body
// (un non-membre reçoit 404 avant même que son body ne soit examiné)
const router = Router();

router.use(authenticate, requireVerifiedEmail);

// ── Projets ──
router.get("/", ctrl.listProjects);
router.post("/", validate({ body: createProjectSchema }), ctrl.createProject);

router.get("/:projectId", requireProjectPermission("project", "read"), ctrl.getProject);
router.patch(
    "/:projectId",
    requireProjectPermission("project", "update"),
    validate({ body: updateProjectSchema }),
    ctrl.updateProject
);
router.delete("/:projectId", requireProjectPermission("project", "delete"), ctrl.deleteProject);

// ── Membres ──
router.get("/:projectId/members", requireProjectPermission("member", "read"), ctrl.listMembers);
router.post(
    "/:projectId/members",
    requireProjectPermission("member", "manage"),
    validate({ body: addMemberSchema }),
    ctrl.addMember
);
router.patch(
    "/:projectId/members/:userId",
    requireProjectPermission("member", "manage"),
    validate({ body: updateMemberSchema }),
    ctrl.updateMember
);
// Tout membre peut quitter le projet ; retirer quelqu'un d'autre exige member.manage (vérifié dans le service)
router.delete(
    "/:projectId/members/:userId",
    requireProjectPermission("member", "read"),
    ctrl.removeMember
);

// ── Tâches ──
router.get("/:projectId/tasks", requireProjectPermission("task", "read"), ctrl.listTasks);
router.post(
    "/:projectId/tasks",
    requireProjectPermission("task", "create"),
    validate({ body: createTaskSchema }),
    ctrl.createTask
);
router.get("/:projectId/tasks/:taskId", requireProjectPermission("task", "read"), ctrl.getTask);
// updateOwn / deleteOwn : la propriété de la tâche est vérifiée dans le service
router.patch(
    "/:projectId/tasks/:taskId",
    requireProjectPermission("task", "update", "updateOwn"),
    validate({ body: updateTaskSchema }),
    ctrl.updateTask
);
router.delete(
    "/:projectId/tasks/:taskId",
    requireProjectPermission("task", "delete", "deleteOwn"),
    ctrl.deleteTask
);

export default router;
