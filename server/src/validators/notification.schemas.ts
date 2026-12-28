import { z } from "zod";
import { NotificationType } from "../../app/generated/prisma/enums.ts";

export const createNotifcationSchema = z.object({
    type:z.enum(NotificationType,"Le type de notification ne correspond pas à la liste prédéfini"),
    userId:z.uuid("l'identifiant de l'utilisateur concerner est invalide!"),
    projectId:z.string().trim().min(1,"l'identifiant du projet concerner est invalide!")
})

export const deleteNotificationSchema = z.object({
    notificationId:z.uuid("Identifiant incorrect ou invalide!")
})

export const updateNotificationSchema = z.object({
    notificationId:z.uuid("Identifiant incorrect ou invalide!")
})