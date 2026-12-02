"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
export default function ReviewForm({id}:{id:string}) {
 const [rating,setRating]=useState(5),[comment,setComment]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const router=useRouter();
 async function submit(e:FormEvent){e.preventDefault();setBusy(true);try{const res=await fetch("/api/reviews",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderItemId:id,rating,comment})});const data=await res.json();setMessage(data.message);if(res.ok)router.refresh();}catch{setMessage("Please try again");}finally{setBusy(false);}}
 return <form onSubmit={submit} className="mt-3 grid gap-2"><label>Rating <select value={rating} onChange={e=>setRating(Number(e.target.value))}>{[5,4,3,2,1].map(n=><option key={n}>{n}</option>)}</select></label><textarea className="border rounded p-2" required minLength={10} maxLength={500} value={comment} onChange={e=>setComment(e.target.value)} placeholder="Your experience"/><button disabled={busy} className="rounded bg-green-900 text-white p-2">Submit review</button><p role="status">{message}</p></form>;
}
