import { Router } from "express";

import * as authController from "../controllers/authController.ts";
import { authenticate } from "../middlewares/auth.middleware.ts";
import { loginLimiter, refreshLimiter, registerLimiter } from "../middlewares/rateLimit.ts";
import { validate } from "../middlewares/validate.ts";
import { loginSchema, registerSchema } from "../validators/auth.schemas.ts";

// Routes d'authentification, montées sur /api/auth
const router = Router();

router.post(
    "/register",
    registerLimiter,
    validate({ body: registerSchema }),
    authController.register
);

router.post(
    "/login",
    loginLimiter,
    validate({ body: loginSchema }),
    authController.login
);

// Authentifiées par le cookie httpOnly de refresh token
router.post("/refresh", refreshLimiter, authController.refresh);
router.post("/logout", authController.logout);

// Authentifiées par l'access token (Authorization: Bearer)
router.post("/logout-all", authenticate, authController.logoutAll);
router.get("/me", authenticate, authController.me);

export default router;
