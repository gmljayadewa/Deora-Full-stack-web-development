import { prisma } from "@/lib/prisma";
export async function publicReviews(productId?: string, take = 20) {
  const rows = await prisma.review.findMany({where:{status:"APPROVED",orderItem:{order:{status:"DELIVERED"},...(productId ? {productId}: {})}},orderBy:{createdAt:"desc"},take,select:{id:true,rating:true,comment:true,orderItem:{select:{product:{select:{name:true}},order:{select:{user:{select:{name:true}}}}}}}});
  return rows.map(r=>({id:r.id,rating:r.rating,quote:r.comment,name:r.orderItem.order.user.name.trim().split(/\s+/)[0] || "Customer",product:r.orderItem.product.name}));
}

export async function reviewSummary(productId:string){const result=await prisma.review.aggregate({where:{status:"APPROVED",orderItem:{productId,order:{status:"DELIVERED"}}},_avg:{rating:true},_count:{_all:true}});return {average:result._avg.rating??0,count:result._count._all};}
