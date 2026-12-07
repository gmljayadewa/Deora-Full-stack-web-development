import ServicePageLayout from "@/components/ServicePageLayout";

export const metadata = {
  title: "Privacy Policy | Deora",
};

const sections = [
    {
        "body":  "When using our services, you may provide information such as your name, email address, phone number, delivery address and order details.",
        "heading":  "Information You Provide"
    },
    {
        "body":  "Customer information may be used to manage accounts, process orders, arrange deliveries, provide support and protect our services. Newsletter emails are collected with consent; contact us to withdraw consent. Approved website reviews may publicly display your chosen name, rating and feedback. Contact messages are queued for delivery to our support team. Bank transfer evidence is restricted to authorized users.",
        "heading":  "Use of Information"
    },
    {
        "body":  "The website uses authentication cookies to support account access and maintain login sessions.",
        "heading":  "Cookies and Sessions"
    },
    {
        "body":  "Relevant information may be processed by hosting, database, payment, communication and delivery service providers to support website operations.",
        "heading":  "Service Providers"
    },
    {
        "body":  "Keep your account credentials confidential. Contact us if you suspect unauthorized access to your account.",
        "heading":  "Account Security"
    },
    {
        "body":  "Contact hello.deoradryfoods@gmail.com regarding access, correction, newsletter withdrawal or other applicable privacy requests.",
        "heading":  "Privacy Requests"
    }
];

export default function PolicyPage() {
  return (
    <ServicePageLayout
      title="Privacy Policy"
      description="Information about customer data and privacy at Deora."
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