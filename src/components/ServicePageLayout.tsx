import Link from "next/link";
import type { ReactNode } from "react";

type Props = {
  title: string;
  description: string;
  children: ReactNode;
};

export default function ServicePageLayout({
  title,
  description,
  children,
}: Props) {
  return (
    <main className="min-h-[60vh] px-4 py-10 sm:px-6 md:py-16">
      <div className="mx-auto max-w-4xl">
        <nav
          aria-label="Breadcrumb"
          className="mb-6 text-sm text-gray-600"
        >
          <Link href="/" className="hover:underline">
            Home
          </Link>
          <span className="mx-2">/</span>
          <span aria-current="page">{title}</span>
        </nav>

        <header className="mb-8 border-b border-gray-200 pb-6">
          <h1
            className="text-3xl font-bold md:text-4xl"
            style={{ color: "var(--color-brand-dark)" }}
          >
            {title}
          </h1>

          <p className="mt-3 leading-relaxed text-gray-600">
            {description}
          </p>
        </header>

        <div className="space-y-5">
          {children}
        </div>

        <aside className="mt-10 rounded-xl border border-green-900/10 bg-green-50 p-5">
          <h2 className="font-semibold text-green-950">
            Need more help?
          </h2>

          <p className="mt-2 text-sm text-gray-700">
            Contact our customer support team.
          </p>

          <div className="mt-4 flex flex-wrap gap-4 text-sm">
            <Link
              href="/contact"
              className="font-medium text-green-900 underline"
            >
              Contact Us
            </Link>

            <a
              href="https://wa.me/94775769353"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-green-900 underline"
            >
              WhatsApp
            </a>
          </div>
        </aside>
      </div>
    </main>
  );
}