import ServicePageLayout from "@/components/ServicePageLayout";

export const metadata = {
  title: "Shipping Policy | Deora",
};

const sections = [
    {
        "body":  "Deora offers islandwide delivery within Sri Lanka, subject to delivery service availability.",
        "heading":  "Delivery Coverage"
    },
    {
        "body":  "Orders are processed after confirmation and applicable payment arrangements.",
        "heading":  "Order Processing"
    },
    {
        "body":  "Delivery times may vary depending on your location, product availability, holidays and courier operations. Contact us for an estimate.",
        "heading":  "Delivery Time"
    },
    {
        "body":  "Applicable delivery charges should be confirmed before completing your order.",
        "heading":  "Shipping Charges"
    },
    {
        "body":  "Please provide accurate contact details and a complete delivery address to help avoid delivery delays.",
        "heading":  "Delivery Address"
    },
    {
        "body":  "Contact our support team if your order is delayed, missing or damaged during delivery.",
        "heading":  "Delivery Assistance"
    }
];

export default function PolicyPage() {
  return (
    <ServicePageLayout
      title="Shipping Policy"
      description="Delivery information for Deora customers in Sri Lanka."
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