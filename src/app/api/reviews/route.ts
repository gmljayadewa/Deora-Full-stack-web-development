import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireAuth } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if ("error" in auth) return NextResponse.json({message: auth.error}, {status: auth.status});
  const body = await req.json().catch(() => null);
  if (!body || typeof body.orderItemId !== "string" || !Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5 || typeof body.comment !== "string" || body.comment.trim().length < 10 || body.comment.trim().length > 500) return NextResponse.json({message:"Invalid review"},{status:400});
  try {
    const item = await prisma.orderItem.findFirst({where:{id:body.orderItemId,order:{userId:auth.user.id,status:"DELIVERED"}}});
    if (!item) return NextResponse.json({message:"Delivered purchase required"},{status:403});
    await prisma.review.create({data:{orderItemId:item.id,rating:body.rating,comment:body.comment.trim()}});
    return NextResponse.json({message:"Review submitted for moderation"},{status:201});
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return NextResponse.json({message:"Already reviewed"},{status:409});
    return NextResponse.json({message:"Review unavailable"},{status:500});
  }
}
