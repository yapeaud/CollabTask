import { Router } from "express";

import * as ctrl from "../controllers/userController.ts";
import { authenticate, requireRole } from "../middlewares/auth.middleware.ts";
import { validate } from "../middlewares/validate.ts";
import { listUsersQuerySchema, updateUserRoleSchema } from "../validators/project.schemas.ts";

// Administration des utilisateurs, montée sur /api/users : réservée au rôle global ADMIN
const router = Router();

router.use(authenticate, requireRole("ADMIN"));

router.get("/", validate({ query: listUsersQuerySchema }), ctrl.listUsers);
router.patch("/:userId/role", validate({ body: updateUserRoleSchema }), ctrl.updateUserRole);

export default router;
