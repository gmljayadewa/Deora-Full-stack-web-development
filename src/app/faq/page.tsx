import ServicePageLayout from "@/components/ServicePageLayout";

export const metadata = {
  title: "Frequently Asked Questions | Deora",
};

const questions = [
  {
    question: "How do I place an order?",
    answer:
      "Browse our shop, select your products, add them to your cart and follow the checkout instructions.",
  },
  {
    question: "What payment methods are available?",
    answer:
      "Cash on Delivery, Bank Transfer and WhatsApp ordering are available, subject to the options shown at checkout.",
  },
  {
    question: "Do you deliver islandwide?",
    answer:
      "We offer islandwide delivery in Sri Lanka. Contact us to confirm delivery arrangements for your location.",
  },
  {
    question: "How much does delivery cost?",
    answer:
      "Please check the applicable delivery charges before confirming your order or contact our support team.",
  },
  {
    question: "How can I track my order?",
    answer:
      "Sign in to your customer account to access your order information. Contact us if you need further assistance.",
  },
  {
    question: "Can I cancel my order?",
    answer:
      "Contact us as soon as possible. Cancellation availability depends on the current order status.",
  },
  {
    question: "What if I receive a damaged or incorrect product?",
    answer:
      "Contact our support team with your order reference and photographs of the product and packaging.",
  },
  {
    question: "How do I use Deora herbal products?",
    answer:
      "Follow the product label and usage instructions. Consult a qualified healthcare professional if you are pregnant, breastfeeding, taking medication or have a medical condition.",
  },
  {
    question: "How should I store my products?",
    answer:
      "Follow the storage instructions on the product packaging.",
  },
  {
    question: "How can I contact Deora?",
    answer:
      "Contact our team through the Contact Us page or WhatsApp.",
  },
];

export default function FAQPage() {
  return (
    <ServicePageLayout
      title="Frequently Asked Questions"
      description="Everything you need to know about shopping with Deora."
    >
      {questions.map((item) => (
        <details
          key={item.question}
          className="group rounded-xl border border-gray-200 bg-white p-5"
        >
          <summary className="cursor-pointer font-medium text-green-950">
            {item.question}
          </summary>

          <p className="mt-4 text-sm leading-relaxed text-gray-600">
            {item.answer}
          </p>
        </details>
      ))}
    </ServicePageLayout>
  );
}