import type { RequestHandler } from "express";
import type { ZodType } from "zod";

type Schemas = {
    body?: ZodType;
    params?: ZodType;
    query?: ZodType;
};

/**
 * Valide la requête avec des schémas Zod.
 * En cas d'échec, la ZodError est transformée en 400 VALIDATION_ERROR par errorHandler.
 *
 * - body   : remplacé par la version validée (les champs non déclarés sont retirés,
 *            ce qui empêche par exemple d'envoyer { role: "ADMIN" })
 * - params : disponible dans res.locals.params
 * - query  : disponible dans res.locals.query (req.query est en lecture seule en Express 5)
 *
 * Exemple : router.post("/register", validate({ body: registerSchema }), controller.register)
 */
export const validate =
    (schemas: Schemas): RequestHandler =>
    (req, res, next) => {
        if (schemas.body) req.body = schemas.body.parse(req.body);
        if (schemas.params) res.locals.params = schemas.params.parse(req.params);
        if (schemas.query) res.locals.query = schemas.query.parse(req.query);
        next();
    };
