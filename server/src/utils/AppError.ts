/**
 * Erreur métier contrôlée.
 * Toute erreur de ce type est transformée par errorHandler en réponse JSON :
 * { error: { code, message, details? } }
 *
 * - status  : code HTTP (400, 401, 403, 404, 409...)
 * - code    : identifiant stable, lisible par le front (ex: "TOKEN_EXPIRED")
 * - message : texte lisible par un humain
 * - details : informations complémentaires optionnelles
 */
export class AppError extends Error {
    readonly status: number;
    readonly code: string;
    readonly details?: unknown;

    constructor(status: number, code: string, message?: string, details?: unknown) {
        super(message ?? code);
        this.name = "AppError";
        this.status = status;
        this.code = code;
        this.details = details;
    }
}
