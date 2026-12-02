import {NextRequest,NextResponse} from "next/server";
import {requireAdmin} from "@/lib/require-admin";
import {prisma} from "@/lib/prisma";
export async function PATCH(req:NextRequest){const auth=await requireAdmin();if("error" in auth)return NextResponse.json({message:auth.error},{status:auth.status});const b=await req.json().catch(()=>null);if(!b||typeof b.id!=="string"||!["APPROVED","REJECTED","PENDING"].includes(b.status))return NextResponse.json({message:"Invalid review status"},{status:400});const result=await prisma.review.updateMany({where:{id:b.id},data:{status:b.status}});return NextResponse.json({message:result.count?"Updated":"Not found"},{status:result.count?200:404});}
