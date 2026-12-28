

import { Router } from "express"
import * as ctrl from "../controllers/notificationController.ts"
import { authenticate } from "../middlewares/auth.middleware.ts";
import { validate } from "../middlewares/validate.ts";
import { 
    createNotifcationSchema ,
    deleteNotificationSchema,
    updateNotificationSchema
} from "../validators/notification.schemas.ts";

const router=Router();

router.use(authenticate);


// Route pour crée une notification
router.post("/create",validate({body:createNotifcationSchema}),ctrl.createNotification);

// Route pour lire les notifications d'un utilisateur
router.get("/read",ctrl.readNotification);

//Route pour supprimer une notification d'un utilisateur
router.delete("/delete/:notificationId",validate({params:deleteNotificationSchema}),ctrl.deleteNotification);

//Route pour supprimer toutes les  notifications d'un utilisateur
router.delete("/deleteAll",ctrl.deleteAllNotifications);

//Route pour marquer une notification d'un utilisateur comme lue
router.patch("/makeAsRead/:notificationId",validate({params:updateNotificationSchema}),ctrl.makeAsRead);

//Route pour marquer toutes les  notifications d'un utilisateur comme lues
router.patch("/makeAllAsRead",ctrl.makeAllAsRead);



export default router;