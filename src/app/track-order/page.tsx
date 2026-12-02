import Link from "next/link";
import ServicePageLayout from "@/components/ServicePageLayout";

export const metadata = {
  title: "Track Your Order | Deora",
};

const stages = [
  { title: "Pending", description: "Your order has been received." },
  { title: "Confirmed", description: "Your order has been confirmed." },
  { title: "Processing", description: "Your order is being prepared." },
  { title: "Shipped", description: "Your order has been dispatched." },
  { title: "Delivered", description: "Your order has been delivered." },
];

export default function TrackOrderPage() {
  return (
    <ServicePageLayout
      title="Track Your Order"
      description="Access your order information through your customer account."
    >
      <section className="rounded-xl border border-gray-200 bg-white p-6">
        <h2 className="text-xl font-semibold text-green-950">
          View Your Orders
        </h2>

        <p className="my-4 text-sm leading-relaxed text-gray-600">
          Sign in to your account to access your order information.
          For additional delivery updates, contact our support team
          with your order reference.
        </p>

        <Link
          href="/account"
          className="inline-flex rounded-lg bg-green-950 px-6 py-3 text-sm font-medium text-white"
        >
          Go to My Account
        </Link>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-6">
        <h2 className="mb-6 text-xl font-semibold text-green-950">
          Understanding Order Status
        </h2>

        <ol className="space-y-6">
          {stages.map((stage, index) => (
            <li key={stage.title} className="flex items-start gap-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-100 font-medium text-green-950">
                {index + 1}
              </span>

              <div>
                <h3 className="font-semibold text-green-950">
                  {stage.title}
                </h3>
                <p className="mt-1 text-sm text-gray-600">
                  {stage.description}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <p className="mt-6 border-t pt-4 text-sm text-gray-600">
          Cancelled: The order has been cancelled. Delivery failed: Delivery was unsuccessful. Returning: The parcel is on its way back. Returned: The parcel has been received back by Deora.
        </p>
      </section>
    </ServicePageLayout>
  );
}