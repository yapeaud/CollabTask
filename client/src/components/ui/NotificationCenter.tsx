
import { Bell, BellOff, CheckCheck, Trash, X } from "lucide-react"
import { useEffect, useState, type Dispatch, type SetStateAction } from "react"
import { EmptyState } from "../../pages/app/DashboardPage"
import * as notificationService from "../../services/notificationService"
import { NotificationCard } from "./NotificationCard"
import type { NotificationItem } from "../../types/api"
import { toApiError } from "../../lib/errors"
import { Alert } from "./Alert"
import toast from "react-hot-toast"
import { useNavigate } from "react-router-dom"


interface NotificationProps{
    isVisible:Boolean
    setIsVisible:Dispatch<SetStateAction<boolean>>
    setUnreadNotifications:Dispatch<SetStateAction<number>>
    
}


export function NotificationCenter({isVisible,setIsVisible,setUnreadNotifications}:NotificationProps){
    const [tabSelected,setTabSelected]=useState(1);
    const [loading,setLoading]=useState(true);
    const [notifications,setNotifications]=useState<NotificationItem[]>([])
    const [filtereddNotifications,setFilteredNotifications]=useState<NotificationItem[]>([])
    const [loadError,setLoadError]=useState<string>("")
    const navigate=useNavigate()

    const TAB =[
        {id:1,name:"Toutes les notifications"},
        {id:2,name:"Non lues"}
    ]
    useEffect(()=>{

        notificationService.listNotifications()
            .then((list)=>setNotifications(list))
            .catch(error=>setLoadError(toApiError(error).message))
            .finally(()=>setLoading(false))
       
    },[])

    const unread=notifications.filter(n=>!n.isRead).length;
    useEffect(()=>{
        if(unread>0)setUnreadNotifications(unread)
    },[unread])

    useEffect(()=>{
        if(tabSelected==1){
                setFilteredNotifications(notifications)
        }else{
            setFilteredNotifications(notifications.filter(n=>!n.isRead))
        }
        
    },[tabSelected,notifications])

    const DeleteNotif = async (id:string)=>{
        notificationService.deleteNotif(id)
            .then(res=>{
                if(res){
                    setNotifications(prev=>prev.filter(n=>n.id!=id))
                    toast.success("Notification supprimé.")
                }
            })
            .catch(error=>toApiError(error).message)

    }
    const DeleteAllNotif = async ()=>{
        notificationService.deleteAllNotif()
            .then(res=>{
                if(res){
                    setNotifications([])
                    toast.success("Toutes les notifications ont été supprimés.")
                }
            })
            .catch(error=>toApiError(error).message)
    }
    const makeAsRead = async (id:string)=>{
            notificationService.makeAsRead(id)
                .then(res=>{
                    if(res){
                        setNotifications((prev)=>prev.map((el)=>el.id===id? {...el ,isRead:true} : el))
                        toast.success("Notification marquer comme lue.")
                    }
                })
                .catch(error=>toApiError(error).message)
    }
    const makeAllAsRead = async ()=>{
            notificationService.makeAllAsRead()
                .then(res=>{
                    if(res){
                        setNotifications((prev)=>prev.map((el)=>({...el ,isRead:true})))
                        toast.success("Toutes les notifications ont été marquer comme lues.")
                        
                    }
                }).catch(error=>toApiError(error).message)
    }

    const open= (Notifification:NotificationItem)=>{
       if(!Notifification.isRead) makeAsRead(Notifification.id);
        navigate(`/project/${Notifification.id}`,{replace:true});
    }
    if(loadError) return <Alert tone="error">{loadError}</Alert>

    return(<div className={` duration-25 transition-all   ${isVisible ? "visible ":"invisible opacity-0 -translate-y-2 scale-95 "}`}>
            <div className="fixed inset-0 z-10  bg-black opacity-50 backdrop-blur-3xl  " onClick={()=>{setIsVisible(false)}}/>
            <div className=" flex flex-col absolute bg-white  z-50 right-1.5 mt-2 w-87 sm:w-95 h-[85vh]   border border-slate-300 rounded-lg">
                <section
                    className=" flex-1 flex justify-between items-center mx-2.5 mt-5"
                >
                    <div
                        className="flex "
                    >
                        <Bell fill="currentColor" className="size-8 text-navy-900" />
                        <h1
                            className="mx-0.5 text-navy-900 font-bold text-xl"
                        >
                            Centre de notifications
                        </h1>
                    </div>
                    <button
                        onClick={()=>setIsVisible(false)}
                        aria-label="Fermer le menu"
                        className="text-navy-600 cursor-pointer hover:text-navy-800"
                    >
                        <X  className=" size-6 " />
                    </button>
                </section>
                <section
                    className=" flex-1 flex justify-start mx-3 mt-4 gap-2.5"
                >
                    {
                        TAB.map((el)=>(
                            <button
                                key={el.id}
                                className={` text-sm text-navy-400 cursor-pointer duration-200 ${tabSelected===el.id ? "text-navy-900 font-bold  border-b border-navy-700 pb-0.5 ":""}`}
                                onClick={()=>setTabSelected(el.id)}
                            >
                                {el.name}
                                {el.id==2 && <span
                                    className={`  px-1 mx-1 text-white rounded-md ${tabSelected==el.id ? "bg-navy-900":"bg-slate-400" }`}
                                >
                                    {unread}
                                </span>
                                }
                            </button>
                        ))
                    }
                </section>

                <section
                    className=" flex-12 mt-5 mx-2.5 h-[70%] max-h-[70%] md:h-[77%] md:max-h-[77%] lg:h-[85%] lg:max-h-[85%] overflow-y-auto scroll-smooth"
                >
                    

                    
                    {filtereddNotifications.length===0?(
                        <EmptyState
                            icon={<BellOff className="size-6 text-navy-600"/>}
                            title="Aucune notification pour l'instant."
                            text="Les notifications seront affichées ici lorsqu'un évènement vous concernant se produira."
                        />
                    ):(
                        filtereddNotifications.map((notification)=>(
                            <NotificationCard 
                                key={notification.id}
                                Notification={notification}
                                MakeAsRead={makeAsRead}
                                DeleteNotif={DeleteNotif}
                                Open={open}
                            />
                        ))
                        
                    )
                    }
                    { loading &&
                        <section
                            className="flex justify-center flex-col items-center h-full "
                        >
                            <div className="h-12.5 w-12.5 border-4 border-t-4 border-t-white border-slate-500 rounded-3xl animate-spin "/>
                            <span
                                className=" font-bold text-slate-500 animate-pulse"
                            >
                                Chargement...
                            </span>
                        </section>
                    }
                </section>
                <section
                    className=" flex-1 flex justify-start mt-4 mx-2.5 gap-3 min-h-8 mb-1.5 "
                >
                    <button
                        hidden={unread===0}
                        onClick={makeAllAsRead}
                        className="flex h-7 gap-1.5 cursor-pointer items-center bg-brand-600 px-1.5 py-1 rounded-md text-white"
                    >
                        <CheckCheck className="size-4" />
                        <span
                            className="text-xs"
                        >
                            Marquer tout comme lu
                        </span>
                    </button>
                    <button
                        hidden={notifications.length===0}
                        onClick={()=>DeleteAllNotif}
                        className="flex h-7 gap-1.5 cursor-pointer border border-red-600  hover:bg-red-200 px-1.5 py-1  rounded-md text-red-700"
                    >
                        <Trash className="size-4" />
                        <span
                            className="text-xs"
                        >
                             Tout supprimer
                        </span>
                    </button>
                </section>
            </div>
        </div>
    )
}