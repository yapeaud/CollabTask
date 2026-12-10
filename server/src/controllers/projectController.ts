import type { Request, Response } from "express";

import * as memberService from "../services/memberService.ts";
import * as projectService from "../services/projectService.ts";
import * as taskService from "../services/taskService.ts";

// Les routes avec :projectId passent toutes par requireProjectPermission,
// qui garantit req.membership. Ce helper construit l'acteur pour les services.
function actorOf(req: Request): memberService.Actor {
    return {
        userId: req.user!.id,
        role: req.membership!.role,
        viaAdmin: req.membership!.viaAdmin,
    };
}

const param = (req: Request, name: string) => String(req.params[name]);

// ── Projets ──

// GET /api/projects
export async function listProjects(req: Request, res: Response): Promise<void> {
    res.json({ projects: await projectService.listMyProjects(req.user!.id) });
}

// POST /api/projects
export async function createProject(req: Request, res: Response): Promise<void> {
    res.status(201).json({ project: await projectService.createProject(req.user!.id, req.body) });
}

// GET /api/projects/:projectId
export async function getProject(req: Request, res: Response): Promise<void> {
    const project = await projectService.getProject(param(req, "projectId"), req.membership!.role);
    res.json({ project });
}

// PATCH /api/projects/:projectId
export async function updateProject(req: Request, res: Response): Promise<void> {
    const project = await projectService.updateProject(param(req, "projectId"), req.body);
    res.json({ project });
}

// DELETE /api/projects/:projectId
export async function deleteProject(req: Request, res: Response): Promise<void> {
    await projectService.deleteProject(param(req, "projectId"));
    res.status(204).end();
}

// ── Membres ──

// GET /api/projects/:projectId/members
export async function listMembers(req: Request, res: Response): Promise<void> {
    res.json({ members: await memberService.listMembers(param(req, "projectId")) });
}

// POST /api/projects/:projectId/members
export async function addMember(req: Request, res: Response): Promise<void> {
    const member = await memberService.addMember(param(req, "projectId"), actorOf(req), req.body);
    res.status(201).json({ member });
}

// PATCH /api/projects/:projectId/members/:userId
export async function updateMember(req: Request, res: Response): Promise<void> {
    const member = await memberService.updateMemberRole(
        param(req, "projectId"),
        actorOf(req),
        param(req, "userId"),
        req.body.role
    );
    res.json({ member });
}

// DELETE /api/projects/:projectId/members/:userId
export async function removeMember(req: Request, res: Response): Promise<void> {
    await memberService.removeMember(param(req, "projectId"), actorOf(req), param(req, "userId"));
    res.status(204).end();
}

// ── Tâches ──

// GET /api/projects/:projectId/tasks
export async function listTasks(req: Request, res: Response): Promise<void> {
    res.json({ tasks: await taskService.listTasks(param(req, "projectId")) });
}

// POST /api/projects/:projectId/tasks
export async function createTask(req: Request, res: Response): Promise<void> {
    const task = await taskService.createTask(param(req, "projectId"), actorOf(req), req.body);
    res.status(201).json({ task });
}

// GET /api/projects/:projectId/tasks/:taskId
export async function getTask(req: Request, res: Response): Promise<void> {
    res.json({ task: await taskService.getTask(param(req, "projectId"), param(req, "taskId")) });
}

// PATCH /api/projects/:projectId/tasks/:taskId
export async function updateTask(req: Request, res: Response): Promise<void> {
    const task = await taskService.updateTask(
        param(req, "projectId"),
        param(req, "taskId"),
        actorOf(req),
        req.body
    );
    res.json({ task });
}

// DELETE /api/projects/:projectId/tasks/:taskId
export async function deleteTask(req: Request, res: Response): Promise<void> {
    await taskService.deleteTask(param(req, "projectId"), param(req, "taskId"), actorOf(req));
    res.status(204).end();
}
