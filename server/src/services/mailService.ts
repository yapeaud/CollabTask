import nodemailer, { type Transporter } from "nodemailer";

import { env } from "../config/env.ts";

export type MailMessage = {
    to: string;
    subject: string;
    text: string;
    html: string;
};

/**
 * Emails "envoyés" pendant les tests automatisés (NODE_ENV=test).
 * Les tests lisent cette liste pour récupérer les liens de vérification / réinitialisation.
 */
export const testOutbox: MailMessage[] = [];

// Transport SMTP créé une seule fois, uniquement si SMTP_HOST est défini
let transporter: Transporter | undefined;

function getTransporter(): Transporter | undefined {
    if (!env.SMTP_HOST) return undefined;
    transporter ??= nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465, // TLS direct sur 465, STARTTLS sinon
        auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
    return transporter;
}

/**
 * Envoie un email.
 * - test        : stocké dans testOutbox
 * - SMTP_HOST   : envoyé par SMTP (Mailpit en local, vrai serveur en production)
 * - sinon (dev) : affiché dans la console
 */
export async function sendMail(message: MailMessage): Promise<void> {
    if (env.NODE_ENV === "test") {
        testOutbox.push(message);
        return;
    }

    const smtp = getTransporter();
    if (!smtp) {
        console.log(
            [
                "",
                "─────────────── EMAIL (non envoyé : SMTP_HOST absent) ───────────────",
                `À       : ${message.to}`,
                `Sujet   : ${message.subject}`,
                "",
                message.text,
                "──────────────────────────────────────────────────────────────────────",
                "",
            ].join("\n")
        );
        return;
    }

    await smtp.sendMail({ from: env.MAIL_FROM, ...message });
}

/**
 * Envoie un email sans faire attendre la réponse HTTP.
 * - la réponse part immédiatement, même si le serveur SMTP est lent
 * - la durée de réponse ne révèle pas si un compte existe (mot de passe oublié)
 * Une erreur d'envoi est journalisée, jamais renvoyée au client.
 */
export function sendMailInBackground(message: MailMessage): void {
    sendMail(message).catch((error: unknown) => {
        console.error(`Échec de l'envoi de l'email "${message.subject}" :`, error);
    });
}
