import { prisma } from "@/lib/prisma";
import Link from "next/link";
import ServicePageLayout from "@/components/ServicePageLayout";

export const metadata = {
  title: "Bundles & Offers | Deora",
};

export const dynamic = "force-dynamic";
export default async function OffersPage() {
  const offers = await prisma.storePromotion.findMany({
    where: { id: { startsWith: "offer-" } },
    orderBy: { title: "asc" },
  });
  return (
    <ServicePageLayout
      title="Bundles & Offers"
      description="Discover special promotions and product bundles from Deora."
    >
      {offers.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {offers.map((o) => (
            <article
              key={o.id}
              className="rounded-2xl border border-green-900/10 bg-white p-6"
            >
              <h2 className="text-xl font-bold text-green-950">{o.title}</h2>
              <p className="mt-3 whitespace-pre-wrap">{o.description}</p>
              <p className="mt-3 text-sm text-gray-600 whitespace-pre-wrap">
                {o.conditions}
              </p>
              <Link
                href="/contact"
                className="mt-4 inline-block text-green-800 underline"
              >
                Contact us about this offer
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <section className="rounded-2xl border border-green-900/10 bg-green-50 px-6 py-14 text-center">
          <span aria-hidden="true" className="text-4xl">
            %
          </span>

          <h2 className="mt-4 text-2xl font-semibold text-green-950">
            Stay Tuned for Special Offers
          </h2>

          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-gray-600">
            No special bundles are currently listed on this page. Explore our
            range of products in the meantime.
          </p>

          <Link
            href="/shop"
            className="mt-6 inline-flex rounded-lg bg-green-950 px-6 py-3 text-sm font-medium text-white"
          >
            Explore Products
          </Link>
        </section>
      )}
    </ServicePageLayout>
  );
}
