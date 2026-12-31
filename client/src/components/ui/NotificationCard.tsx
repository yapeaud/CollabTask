import { CheckCheck, Circle, Trash } from "lucide-react";
import type { NotificationItem } from "../../types/api";

interface NotificationCardProps{
    Notification :NotificationItem
    DeleteNotif:(id:string)=>void
    MakeAsRead:(id:string)=>void
    Open:(Notification:NotificationItem)=>void
}

export function NotificationCard({
    Notification,
    DeleteNotif,
    MakeAsRead,
    Open
}:NotificationCardProps){
    return <main
            onClick={()=>Open(Notification)}
            key={Notification.id}
            className=" flex  gap-1 border h-25 border-slate-300 pb-2 mb-3 cursor-pointer hover:bg-slate-300 duration-50 p-1 rounded-md shadow-sm"
        >
            <div
                className=" flex items-center justify-center shrink-0 h-12.5 w-12.5 bg-navy-900 rounded-4xl font-bold text-center text-white text-lg"
            >
                {Notification.author[0].toUpperCase()}
            </div>
            <div
                className="text-xs text-balance flex flex-col"
            >
                <div
                    className="flex-2"
                >
                    <b
                        className=" text-navy-900 "
                    >
                        {Notification.author} 
                    </b>
                    <span className="font-medium"> 
                        {Notification.message}
                    </span>
                    <b className=" text-navy-900 text-pretty"> {Notification.projectName}</b> 
                </div>
                
                <div className="flex-1 flex justify-between items-center mt-1">
                    <span className="text-xs text-slate-500">
                        {`  ${new Date(Notification.createdAt).toLocaleDateString("fr-FR",{day:"numeric",month:"short",year:"numeric"})} à  
                            ${new Date(Notification.createdAt).toLocaleTimeString("fr-FR",{timeStyle:"short"})}
                        `}
                    </span>
                    <div
                        className="flex justify-end gap-2"
                    >
                        {   !Notification.isRead &&
                            <button
                                onClick={(e)=>{
                                    e.stopPropagation();
                                    MakeAsRead(Notification.id)
                                }}
                                className="flex transition duration-200  bg-brand-500  hover:bg-brand-700 text-white rounded px-1 py-0.5 cursor-pointer"
                            >
                                <CheckCheck className="size-4" />
                            </button>
                        }
                        <button
                            onClick={(e)=>{
                                e.stopPropagation();
                                DeleteNotif(Notification.id)
                            }}
                            className="flex transition duration-200 border border-red-800 hover:bg-red-200 text-red-500 rounded px-1 py-0.5 cursor-pointer"
                        >
                            <Trash className="size-4" />
                        </button>
                    </div>
                </div>
            </div>
            <div
                className="text-xs "
            >
                <Circle fill="currentColor" className={`size-3 ${Notification.isRead ? "text-transparent" :"text-brand-500"}`}/>
            </div>
    </main>
}