import type  { Request,Response } from "express";
import * as service from "../services/notifservice.ts"
import { success } from "zod";



//Controlleur pour la créqtion dùune nouvelle notification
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

//Controlleur por lire les notification d'un utilisateur
export async function readNotification(req:Request,res:Response) {
    const userId=req.user?.id ?? "";
    res.json(await service.readNotif(userId));
}

//controleur pour supprimer une notification d'un utilisateur
export async function deleteNotification(req:Request <{notificationId:string}>,res:Response) {
    const userId=req.user?.id?? "";
    const notificationId = req.params.notificationId ?? "";
    res.json(await service.deleteNotif(userId,notificationId))
}

//controleur pour supprimer les notifications d'un utilisateur
export async function deleteAllNotifications(req:Request,res:Response) {
    const userId=req.user?.id?? "";
    res.json(await service.deleteAllNotif(userId));
}

//controlleur pour marquer une notification d'un utilisateur comme lue
export async function makeAsRead(req:Request<{notificationId:string}>,res:Response) {
    const userId=req.user?.id?? "";
    const notificationId=req.params.notificationId ?? "";
    res.json(await service.makeAsRead(userId,notificationId));

}

//controlleur pour marquer les notifications d'un utilisateur comme lues
export async function makeAllAsRead(req:Request,res:Response) {
    const userId=req.user?.id?? "";
    res.json(await service.makeAllAsRead(userId));
    
}