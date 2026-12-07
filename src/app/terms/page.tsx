import ServicePageLayout from "@/components/ServicePageLayout";

export const metadata = {
  title: "Terms & Conditions | Deora",
};

const sections = [
    {
        "body":  "Customers are expected to use this website lawfully and provide accurate information when creating accounts or placing orders.",
        "heading":  "Website Use"
    },
    {
        "body":  "Please review product ingredients, usage instructions and packaging information before purchasing.",
        "heading":  "Product Information"
    },
    {
        "body":  "Product prices are displayed in Sri Lankan Rupees. Product availability and applicable charges should be confirmed before placing an order.",
        "heading":  "Pricing and Availability"
    },
    {
        "body":  "Orders are subject to availability and confirmation. Use the payment methods presented at checkout. Cancellation may be requested before dispatch. Offers are subject to their stated conditions and availability.",
        "heading":  "Orders and Payments"
    },
    {
        "body":  "Website content is provided for general product information and is not a substitute for professional medical advice.",
        "heading":  "Health Information"
    },
    {
        "body":  "Please refer to our Returns and Refunds page. Nothing in these terms removes rights available under applicable law.",
        "heading":  "Returns and Consumer Rights"
    }
];

export default function PolicyPage() {
  return (
    <ServicePageLayout
      title="Terms & Conditions"
      description="General information about using the Deora online store."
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