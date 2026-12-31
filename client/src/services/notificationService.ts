
import { api } from "../lib/api";
import type { NotificationItem } from "../types/api";


export async function listNotifications():Promise<NotificationItem[]>{
    const {data}= await api.get<{notifications: NotificationItem[]}>("/notifs/read");
    return data.notifications;
}

export async function deleteNotif(id:string):Promise<Boolean> {
    const {data}= await api.delete(`/notifs/delete/${id}`);
    return data;
}

export async function deleteAllNotif():Promise<Boolean> {
    const {data}= await api.delete("/notifs/deleteAll");
    return data;
}

export async function makeAsRead(id:string):Promise<Boolean> {
    const {data}= await api.patch(`/notifs/makeAsRead/${id}`);
    return data;
}

export async function makeAllAsRead():Promise<Boolean> {
    const {data}= await api.patch("/notifs/makeAllAsRead");
    return data;
}
