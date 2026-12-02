import Image from "next/image";
import Link from "next/link";
export default function WellnessBundle(){return <main className="mx-auto max-w-4xl p-6 space-y-4"><h1 className="text-2xl font-bold">Deora Wellness Bundle</h1><Image src="/images/wellness-bundle.jpg" alt="Deora Wellness Bundle" width={640} height={400} className="rounded-xl object-contain"/><p>Beetroot and Carrot Capsules. This bundle is not available for purchase yet.</p><Link href="/contact" className="underline">Contact us</Link></main>}
