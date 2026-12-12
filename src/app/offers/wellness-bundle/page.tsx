import Image from "next/image";
import Link from "next/link";
import { promotion } from "@/lib/promotions";
export const dynamic = "force-dynamic";
export default async function WellnessBundle() {
  const p = await promotion("bundle");
  return (
    <main className="mx-auto max-w-4xl p-6 space-y-4">
      <h1 className="text-2xl font-bold">{p.title}</h1>
      <Image
        src="/images/wellness-bundle.jpg"
        alt="Deora Wellness Bundle"
        width={640}
        height={400}
        className="rounded-xl object-contain"
      />
      <p>{p.description}</p>
      <h2 className="font-bold">Offer conditions</h2>
      <p>{p.conditions}</p>
      <p>This bundle is not available for online purchase yet.</p>
      <Link href="/contact" className="underline">
        Contact us
      </Link>
    </main>
  );
}
