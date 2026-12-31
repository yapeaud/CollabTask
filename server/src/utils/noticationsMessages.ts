import type { NotificationType } from "../../app/generated/prisma/enums.ts";

export function getMessage(n:NotificationType):string{
    switch (n) {
        case "COMMENT_ADDED":
            return ` a ajouté un commentaire sur le projet `;
        case "TASK_ASSIGNED":
            return ` vous a assignez à une tache sur le projet  `;
        case "COMMENT_REPLY":
            return ` a repondu a votre commentaire sur le projet  `;
        case "TEAM_INVITATION":
            return ` vous a invité à rejoindre l'équipe sur le projet `;
        case "MENBER_ADDED":
            return ` vous a ajouté comme membre sur le projet `;
        case "PROJECT_INVITATION":
            return ` vous invite a etre membre sur le projet `;
        default:
            return `Nouvelle notification `;
    }
}

