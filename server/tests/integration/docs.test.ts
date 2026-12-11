import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import SwaggerParser from "@apidevtools/swagger-parser";
import type { Router } from "express";
import { describe, expect, it } from "vitest";

import { openApiSpec } from "../../src/routes/docs.routes.ts";
import authRoutes from "../../src/routes/auth.routes.ts";
import indexRoutes from "../../src/routes/index.ts";
import projectRoutes from "../../src/routes/projects.routes.ts";
import userRoutes from "../../src/routes/users.routes.ts";
import { api } from "../helpers/index.ts";

/**
 * Ces tests gardent la documentation synchronisée avec le code :
 * ajouter une route ou un code d'erreur sans le documenter fait échouer `npm test`.
 */

const HTTP_METHODS = ["get", "post", "put", "patch", "delete"] as const;
const spec = openApiSpec as { paths: Record<string, Record<string, unknown>> };

// "/projects/{projectId}" → "GET /projects/{projectId}"
const documented = Object.entries(spec.paths).flatMap(([path, item]) =>
    HTTP_METHODS.filter((method) => method in item).map((method) => `${method.toUpperCase()} ${path}`)
);

/**
 * Routes réellement déclarées dans Express, au format OpenAPI.
 */
function expressRoutes(): string[] {
    const mounts: Array<[string, Router]> = [
        ["", indexRoutes],
        ["/auth", authRoutes],
        ["/projects", projectRoutes],
        ["/users", userRoutes],
    ];

    return mounts.flatMap(([prefix, router]) =>
        (router.stack as Array<{ route?: { path: string; methods: Record<string, boolean> } }>)
            .filter((layer) => layer.route)
            .flatMap(({ route }) => {
                const path = `${prefix}${route!.path === "/" ? "" : route!.path}`.replace(/:(\w+)/g, "{$1}") || "/";
                return Object.keys(route!.methods).map((method) => `${method.toUpperCase()} ${path}`);
            })
    );
}

describe("documentation OpenAPI", () => {
    it("est une spécification OpenAPI 3.1 valide", async () => {
        await expect(SwaggerParser.validate(structuredClone(openApiSpec) as never)).resolves.toBeDefined();
    });

    it("documente toutes les routes de l'API", () => {
        const missing = expressRoutes().filter((route) => !documented.includes(route));
        expect(missing, "routes à ajouter dans docs/openapi.yaml").toEqual([]);
    });

    it("ne documente que des routes qui existent", () => {
        const routes = expressRoutes();
        const unknown = documented.filter((route) => !routes.includes(route));
        expect(unknown, "routes documentées mais absentes du code").toEqual([]);
    });

    it("mentionne chaque code d'erreur levé par l'API", () => {
        const srcDir = join(process.cwd(), "src");
        const files = readdirSync(srcDir, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts"));
        const source = files.map((f) => readFileSync(join(srcDir, f), "utf8")).join("\n");

        const codes = new Set(
            [...source.matchAll(/new AppError\(\s*\d+,\s*"([A-Z_]+)"/g), ...source.matchAll(/code: "([A-Z_]+)"/g)]
                .map((match) => match[1]!)
        );
        // Codes génériques émis par errorHandler
        for (const code of ["VALIDATION_ERROR", "INVALID_JSON", "ROUTE_NOT_FOUND", "CONFLICT", "NOT_FOUND", "INTERNAL_ERROR", "PAYLOAD_TOO_LARGE"]) {
            codes.delete(code);
        }

        const specText = readFileSync(join(process.cwd(), "docs", "openapi.yaml"), "utf8");
        const undocumented = [...codes].filter((code) => !specText.includes(code)).sort();
        expect(undocumented, "codes d'erreur à documenter").toEqual([]);
    });
});

describe("GET /api/docs", () => {
    it("sert l'interface Swagger UI", async () => {
        const res = await api().get("/api/docs/");

        expect(res.status).toBe(200);
        expect(res.headers["content-type"]).toMatch(/text\/html/);
        expect(res.text).toContain("swagger-ui");
        expect(res.headers["content-security-policy"]).not.toContain("upgrade-insecure-requests");
    });

    it("sert les fichiers de Swagger UI", async () => {
        const res = await api().get("/api/docs/swagger-ui-init.js");
        expect(res.status).toBe(200);
    });

    it("sert la spécification en JSON", async () => {
        const res = await api().get("/api/docs/openapi.json");

        expect(res.status).toBe(200);
        expect(res.body.openapi).toBe("3.1.0");
        expect(res.body.info.title).toBe("CollabTask API");
    });
});
