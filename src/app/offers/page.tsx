import Link from "next/link";
import ServicePageLayout from "@/components/ServicePageLayout";

export const metadata = {
  title: "Bundles & Offers | Deora",
};

export default function OffersPage() {
  return (
    <ServicePageLayout
      title="Bundles & Offers"
      description="Discover special promotions and product bundles from Deora."
    >
      <section className="rounded-2xl border border-green-900/10 bg-green-50 px-6 py-14 text-center">
        <span
          aria-hidden="true"
          className="text-4xl"
        >
          %
        </span>

        <h2 className="mt-4 text-2xl font-semibold text-green-950">
          Stay Tuned for Special Offers
        </h2>

        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-gray-600">
          No special bundles are currently listed on this page.
          Explore our range of products in the meantime.
        </p>

        <Link
          href="/shop"
          className="mt-6 inline-flex rounded-lg bg-green-950 px-6 py-3 text-sm font-medium text-white"
        >
          Explore Products
        </Link>
      </section>
    </ServicePageLayout>
  );
}