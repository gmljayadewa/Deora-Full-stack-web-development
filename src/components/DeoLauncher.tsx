"use client";
import {useState} from "react";
import {usePathname} from "next/navigation";
import ChatWidget from "./ChatWidget";
export default function DeoLauncher(){
 const [open,setOpen]=useState(false); const path=usePathname();
 if(path.startsWith("/admin")||path.startsWith("/checkout")||path==="/chat-test") return null;
 return <aside className="fixed bottom-4 right-4 z-50 w-[min(24rem,calc(100vw-2rem))] flex flex-col items-end gap-2">{open&&<ChatWidget/>}<button type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)} className="rounded-full bg-green-800 text-white px-5 py-3 shadow-lg">{open?"Close Deo":"Chat with Deo"}</button></aside>;
}
