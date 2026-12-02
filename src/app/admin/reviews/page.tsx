export const dynamic = "force-dynamic";
import {requireAdmin} from "@/lib/require-admin";
import {prisma} from "@/lib/prisma";
import {redirect} from "next/navigation";
import ReviewModeration from "@/components/ReviewModeration";
export default async function Reviews(){const auth=await requireAdmin();if("error" in auth)redirect("/admin/login");const rows=await prisma.review.findMany({orderBy:{createdAt:"desc"},take:100,include:{orderItem:{include:{product:{select:{name:true}}}}}});return <main className="mx-auto max-w-5xl p-6 space-y-4"><h1 className="text-2xl font-bold">Review Management</h1>{!rows.length&&<p>No reviews yet.</p>}{rows.map(r=><article key={r.id} className="border rounded p-4"><p>{r.orderItem.product.name} · {r.rating}/5 · {r.status}</p><p>{r.comment}</p><ReviewModeration id={r.id}/></article>)}</main>}
