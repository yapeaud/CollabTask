
import { id } from "zod/locales";
import type { NotificationType } from "../../app/generated/prisma/enums.ts";
import prisma from "../../app/lib/prisma.ts";
import { getMessage } from "../utils/noticationsMessages.ts";

// service permettant de crée une notification
export async function createNotif(
    userId:string,
    projectId:string,
    authorId:string,
    type:NotificationType,) {
    return await prisma.notification.create({
        data:{
            userId,
            projectId,
            authorId,
            type,
        }
    })
}

//Service permettant de lire les  notifications d'un utilisateur
export async function readNotif(userId:string) {
    const response= await prisma.notification.findMany({
        where:{userId},
        select:{
            id:true,
            type:true,
            createdAt:true,
            project:{select:{id:true,name:true}},
            author:{select :{name:true}},
            isRead:true
        },
        orderBy:[
            {isRead:"asc"},
            {createdAt:"desc"}
        ]
    })

    return response.map((el)=>{
        return{
            id:el.id,
            projectId:el.project.id,
            projectName:el.project.name,
            author:el.author.name,
            message:getMessage(el.type),
            createdAt:el.createdAt,
            isRead:el.isRead,
        }
    })
}

//Service permettant de supprimer une notification d'un utilisateur
export async function deleteNotif(userId:string,notificationId:string) {
    return await prisma.notification.delete({
        where:{
            userId:userId,
            id:notificationId
        }
    })
}

//Service permettant de supprimer les notifications d'un utilisateur
export async function deleteAllNotif(userId:string) {
    return await prisma.notification.deleteMany({
        where:{userId}
    })
}

//Service permettant de marquer une notification d'un utilisateur comme lu
export async function makeAsRead(userId:string,notificationId:string ) {
    return await prisma.notification.update({
        data:{isRead:true},
        where:{
            userId:userId,
            id:notificationId
        }
    })
}

//Service permettant de marquer toutes les notifications d'un utilisateur comme lu
export async function makeAllAsRead(userId:string) {
    return await prisma.notification.updateMany({
        data:{isRead:true},
        where:{ userId:userId}
    })
}