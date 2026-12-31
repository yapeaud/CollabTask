import type  { Request,Response } from "express";
import * as service from "../services/notifservice.ts"
import { success } from "zod";


// POST /api/notifs/create
//Controlleur pour la création dùune nouvelle notification
export async function createNotification(req:Request,res:Response):Promise<void>{
    const authorId=req.user?.id ?? "";
    const notification= await service.createNotif(
        req.body.userId,
        req.body.projectId,
        authorId,
        req.body.type,
    );
    if(notification){
         res.json({success:true,message:"Notification crée avec succès!"});
    }
}

// GET /api/notifs/read
//Controlleur por lire les notification d'un utilisateur
export async function readNotification(req:Request,res:Response) {
    const userId=req.user?.id ?? "";
    res.json({notifications:await service.readNotif(userId)});
}

//DELETE /api/notifs/delete/:NotificationId
//controleur pour supprimer une notification d'un utilisateur
export async function deleteNotification(req:Request <{notificationId:string}>,res:Response) {
    const userId=req.user?.id?? "";
    const notificationId = req.params.notificationId ?? "";
    res.json(await service.deleteNotif(userId,notificationId))
}
//DELETE /api/notifs/deleteAll
//controleur pour supprimer toutes les notifications d'un utilisateur
export async function deleteAllNotifications(req:Request,res:Response) {
    const userId=req.user?.id?? "";
    res.json(await service.deleteAllNotif(userId));
}

// PATCH /api/notifs/makeAsRead/:NotificationId
//controlleur pour marquer une notification d'un utilisateur comme lue
export async function makeAsRead(req:Request<{notificationId:string}>,res:Response) {
    const userId=req.user?.id?? "";
    const notificationId=req.params.notificationId ?? "";
    res.json(await service.makeAsRead(userId,notificationId));

}

// PATCH /api/notifs/makeAllAsRead
//controlleur pour marquer les notifications d'un utilisateur comme lues
export async function makeAllAsRead(req:Request,res:Response) {
    const userId=req.user?.id?? "";
    res.json(await service.makeAllAsRead(userId));
    
}