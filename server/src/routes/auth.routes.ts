import { Router } from "express";

import * as authController from "../controllers/authController.ts";
import { authenticate } from "../middlewares/auth.middleware.ts";
import {
    changePasswordLimiter,
    emailTokenLimiter,
    forgotPasswordEmailLimiter,
    forgotPasswordIpLimiter,
    loginLimiter,
    refreshLimiter,
    registerLimiter,
    resendVerificationLimiter,
} from "../middlewares/rateLimit.ts";
import { validate } from "../middlewares/validate.ts";
import {
    changePasswordSchema,
    forgotPasswordSchema,
    loginSchema,
    registerSchema,
    resetPasswordSchema,
    verifyEmailSchema,
} from "../validators/auth.schemas.ts";

// Routes d'authentification, montées sur /api/auth
const router = Router();

// ── Inscription et connexion ──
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

// ── Session (authentifiées par le cookie httpOnly de refresh token) ──
router.post("/refresh", refreshLimiter, authController.refresh);
router.post("/logout", authController.logout);

// ── Vérification de l'adresse email ──
router.post(
    "/verify-email",
    emailTokenLimiter,
    validate({ body: verifyEmailSchema }),
    authController.verifyEmail
);

router.post(
    "/resend-verification",
    authenticate,
    resendVerificationLimiter,
    authController.resendVerification
);

// ── Mot de passe oublié et réinitialisation ──
router.post(
    "/forgot-password",
    forgotPasswordIpLimiter,
    validate({ body: forgotPasswordSchema }),
    forgotPasswordEmailLimiter,
    authController.forgotPassword
);

router.post(
    "/reset-password",
    emailTokenLimiter,
    validate({ body: resetPasswordSchema }),
    authController.resetPassword
);

// ── Routes authentifiées par l'access token (Authorization: Bearer) ──
router.patch(
    "/password",
    authenticate,
    changePasswordLimiter,
    validate({ body: changePasswordSchema }),
    authController.changePassword
);

router.post("/logout-all", authenticate, authController.logoutAll);
router.get("/me", authenticate, authController.me);

export default router;
