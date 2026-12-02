import { prisma } from "@/lib/prisma";
export async function getProductContext(): Promise<string> {
  const products = await prisma.product.findMany({where:{isActive:true}, orderBy:{name:"asc"}, take:100, select:{name:true,price:true,description:true,ingredients:true,usage:true,category:{select:{name:true}},inventory:{select:{quantity:true}}}});
  return JSON.stringify(products.map(p=>({name:p.name,price:p.price.toString(),category:p.category.name,description:p.description?.slice(0,250),ingredients:p.ingredients.slice(0,500),usage:p.usage.slice(0,500),stock:(p.inventory?.quantity??0)>0?"in stock":"out of stock"})));
}
