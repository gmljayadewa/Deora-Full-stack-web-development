import {prisma} from "@/lib/prisma";
import type {BlogSection} from "@/lib/blog-posts";
function sections(value:unknown):BlogSection[]{if(!Array.isArray(value))return [];return value.filter((v):v is BlogSection=>!!v&&typeof v==="object"&&(!("heading" in v)||typeof v.heading==="string")&&(!("paragraphs" in v)||(Array.isArray(v.paragraphs)&&v.paragraphs.every((x:unknown)=>typeof x==="string")))&&(!("list" in v)||(Array.isArray(v.list)&&v.list.every((x:unknown)=>typeof x==="string"))));}
export async function publicPosts(take?:number){return prisma.blogPost.findMany({where:{published:true},orderBy:{date:"desc"},take});}
export async function publicPost(slug:string){const p=await prisma.blogPost.findFirst({where:{slug,published:true}});return p?{...p,sections:sections(p.sections)}:null;}
