export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
import BankSlipForm from "@/components/BankSlipForm";
import ReviewForm from "@/components/ReviewForm";
import LogoutButton from "@/components/LogoutButton";
export default async function AccountPage(){
 const auth=await requireAuth();if("error" in auth){if(auth.status===401)redirect("/login?next=/account");return <p>Account temporarily unavailable.</p>;}
 const user=await prisma.user.findUniqueOrThrow({where:{id:auth.user.id},select:{name:true,email:true,phone:true,address:true}});
 const orders=await prisma.order.findMany({where:{userId:auth.user.id},orderBy:{createdAt:"desc"},take:100,include:{items:{include:{product:{select:{name:true}},review:{select:{status:true}}}},payment:{select:{status:true,method:true}},bankSlip:{select:{status:true,reason:true}}}});
 return <main className="mx-auto max-w-5xl p-6 space-y-6"><h1 className="text-2xl font-bold">My Account</h1><section className="border rounded p-4"><p>{user.name}</p><p>{user.email}</p><p>{user.phone}</p><p>{user.address}</p><LogoutButton/></section><h2 className="text-xl font-bold">Order History</h2>{!orders.length&&<p>No orders yet.</p>}{orders.map(o=><article key={o.id} className="border rounded p-4 space-y-3"><p>Order #{o.id}</p><p>{o.createdAt.toISOString().slice(0,10)} · {o.status.replaceAll("_", " ")} · Rs. {o.totalAmount.toFixed(2)}</p><p>Payment: {o.payment?.status ?? "Unknown"}</p>{o.payment?.method==="BANK_TRANSFER" && o.status==="PENDING" && <><p>Slip: {o.bankSlip?.status ?? "Not uploaded"} {o.bankSlip?.reason}</p>{(!o.bankSlip||o.bankSlip.status==="REJECTED")&&<BankSlipForm orderId={o.id}/>}</>}{o.items.map(i=><div key={i.id} className="border-t pt-3"><p>{i.product.name} × {i.quantity}</p>{i.review?<p>Review: {i.review.status}</p>:o.status==="DELIVERED"?<ReviewForm id={i.id}/>:null}</div>)}</article>)}</main>;
}
