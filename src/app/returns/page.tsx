import ServicePageLayout from "@/components/ServicePageLayout";

export const metadata = {
  title: "Returns & Refunds | Deora",
};

const sections = [
    {
        "body":  "If you receive a damaged, defective or incorrect product, please contact our customer support team promptly.",
        "heading":  "Damaged or Incorrect Products"
    },
    {
        "body":  "Provide your order reference, product details and photographs where applicable. Our team will explain the next steps.",
        "heading":  "Requesting a Return"
    },
    {
        "body":  "Opened or used products may require additional assessment for hygiene and safety reasons. This does not limit applicable consumer rights.",
        "heading":  "Food and Herbal Product Safety"
    },
    {
        "body":  "Refund eligibility, payment method and processing arrangements will be communicated after reviewing your request.",
        "heading":  "Refund Requests"
    },
    {
        "body":  "Contact us promptly if you need to cancel an order. Cancellation arrangements depend on the order status and applicable consumer rights.",
        "heading":  "Order Cancellation"
    }
];

export default function PolicyPage() {
  return (
    <ServicePageLayout
      title="Returns & Refunds"
      description="Information about product concerns, returns and refund requests."
    >
      {sections.map((section) => (
        <section
          key={section.heading}
          className="rounded-xl border border-gray-200 bg-white p-5 md:p-7"
        >
          <h2 className="mb-3 text-lg font-semibold text-green-950">
            {section.heading}
          </h2>

          <p className="text-sm leading-7 text-gray-700">
            {section.body}
          </p>
        </section>
      ))}
    </ServicePageLayout>
  );
}