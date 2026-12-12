import Link from "next/link";
import type { ReactNode } from "react";
export default function AdminPageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <header className="mb-6 rounded-2xl bg-[#BFE5CE] p-5 text-[#20583B] sm:p-6">
      <Link
        href="/admin"
        className="text-sm font-semibold hover:underline focus-visible:ring-2"
      >
        ← Back to Dashboard
      </Link>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
          {description && <p className="mt-1 text-sm">{description}</p>}
        </div>
        {children}
      </div>
    </header>
  );
}
