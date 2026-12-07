import ServicePageLayout from "@/components/ServicePageLayout";

export const metadata = {
  title: "Returns & Refunds | Deora",
};

const sections = [
    {
        "body":  "If you receive a damaged, defective or incorrect product, please contact hello.deoradryfoods@gmail.com within 7 days of delivery.",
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
        "body":  "Approved refunds are processed within 7–14 working days of approval. We will confirm the refund method after reviewing your request.",
        "heading":  "Refund Requests"
    },
    {
        "body":  "You may request cancellation before dispatch by contacting hello.deoradryfoods@gmail.com. Applicable consumer rights remain unaffected.",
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