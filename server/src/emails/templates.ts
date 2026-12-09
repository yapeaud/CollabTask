import type { MailMessage } from "../services/mailService.ts";

// Échappe les caractères HTML : le nom vient de l'utilisateur
function escapeHtml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function greeting(name: string | null | undefined): string {
    return name ? `Bonjour ${name},` : "Bonjour,";
}

// Mise en page commune, compatible avec les clients email (styles en ligne)
function layout(title: string, paragraphs: string[], action?: { label: string; url: string }): string {
    const button = action
        ? `<p style="margin:24px 0"><a href="${escapeHtml(action.url)}" style="background:#2563eb;color:#ffffff;padding:12px 20px;border-radius:6px;text-decoration:none;display:inline-block">${escapeHtml(action.label)}</a></p>
           <p style="font-size:13px;color:#6b7280">Si le bouton ne fonctionne pas, copiez ce lien :<br>${escapeHtml(action.url)}</p>`
        : "";
    return `<!doctype html>
<html lang="fr"><body style="font-family:Arial,sans-serif;color:#111827;max-width:560px;margin:0 auto;padding:24px">
<h1 style="font-size:20px">${escapeHtml(title)}</h1>
${paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("\n")}
${button}
<p style="font-size:13px;color:#6b7280;margin-top:32px">CollabTask</p>
</body></html>`;
}

export function verificationEmail(to: string, name: string | null | undefined, url: string): MailMessage {
    const lines = [
        greeting(name),
        "Merci pour votre inscription sur CollabTask. Confirmez votre adresse email pour activer votre compte.",
        "Ce lien est valable 24 heures. Si vous n'êtes pas à l'origine de cette inscription, ignorez cet email.",
    ];
    return {
        to,
        subject: "Confirmez votre adresse email",
        text: `${lines.join("\n\n")}\n\n${url}`,
        html: layout("Confirmez votre adresse email", lines, { label: "Confirmer mon email", url }),
    };
}

export function passwordResetEmail(to: string, name: string | null | undefined, url: string): MailMessage {
    const lines = [
        greeting(name),
        "Une réinitialisation du mot de passe de votre compte CollabTask a été demandée.",
        "Ce lien est valable 1 heure et ne peut servir qu'une fois. Si vous n'êtes pas à l'origine de cette demande, ignorez cet email : votre mot de passe reste inchangé.",
    ];
    return {
        to,
        subject: "Réinitialisation de votre mot de passe",
        text: `${lines.join("\n\n")}\n\n${url}`,
        html: layout("Réinitialisation du mot de passe", lines, { label: "Choisir un nouveau mot de passe", url }),
    };
}

export function passwordChangedEmail(to: string, name: string | null | undefined, resetUrl: string): MailMessage {
    const lines = [
        greeting(name),
        "Le mot de passe de votre compte CollabTask vient d'être modifié. Toutes vos sessions ont été fermées.",
        "Si vous n'êtes pas à l'origine de ce changement, réinitialisez immédiatement votre mot de passe.",
    ];
    return {
        to,
        subject: "Votre mot de passe a été modifié",
        text: `${lines.join("\n\n")}\n\n${resetUrl}`,
        html: layout("Mot de passe modifié", lines, { label: "Réinitialiser mon mot de passe", url: resetUrl }),
    };
}
