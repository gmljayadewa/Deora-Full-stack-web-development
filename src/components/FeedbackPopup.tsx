"use client";
import { useEffect, useRef } from "react";
export default function FeedbackPopup({title,message,onClose}:{title:string;message:string;onClose:()=>void}) {
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;if(dialog&&!dialog.open)dialog.showModal();return ()=>{if(dialog?.open)dialog.close();};},[]);
 return <dialog ref={ref} onCancel={onClose} className="m-auto w-[90%] max-w-sm rounded-2xl bg-white p-7 text-center shadow-xl backdrop:bg-black/50"><h2 className="text-xl font-bold text-emerald-900">{title}</h2><p className="my-4 text-sm text-gray-700">{message}</p><button autoFocus onClick={onClose} className="bg-emerald-900 text-white inline-flex w-fit max-w-full min-h-11 sm:min-h-10 items-center justify-center rounded-lg px-4 py-2 text-sm">Done</button></dialog>;
}
