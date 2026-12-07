import { prisma } from "@/lib/prisma";
export async function publicReviews(productId?:string,take?:number){
 const rows=await prisma.unifiedReview.findMany({where:{status:"APPROVED",...(productId?{type:"PRODUCT",productId}:{})},orderBy:[{createdAt:"desc"},{id:"desc"}],...(take===undefined?{}:{take}),include:{product:{select:{name:true}}}});
 return rows.map(r=>({id:r.id,rating:r.rating,quote:r.comment,name:r.type==="WEBSITE"?`${r.name} (Website feedback)`:r.id.startsWith("legacy:")?r.name.trim().split(/\s+/)[0]:r.name,product:r.product?.name??"Website feedback",verified:r.verified,createdAt:r.createdAt}));
}
export async function reviewSummary(productId:string){const a=await prisma.unifiedReview.aggregate({where:{type:"PRODUCT",productId,status:"APPROVED"},_avg:{rating:true},_count:{_all:true}});return {count:a._count._all,average:a._avg.rating??0};}
