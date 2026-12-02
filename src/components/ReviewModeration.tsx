"use client";
import {useRouter} from "next/navigation";
import {useState} from "react";
export default function ReviewModeration({id}:{id:string}){const router=useRouter();const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);return <div className="flex flex-wrap gap-2">{["APPROVED","REJECTED","PENDING"].map(status=><button key={status} disabled={busy} className="border rounded p-2" onClick={async()=>{setBusy(true);try{const r=await fetch("/api/admin/reviews",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,status})});setMessage((await r.json()).message);if(r.ok)router.refresh();}catch{setMessage("Update failed");}finally{setBusy(false);}}}>{status}</button>)}<p role="status">{message}</p></div>}
