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
    <header className="mb-6 border-b border-[#DDE7DF] pb-5">
      <Link href="/admin" prefetch={false} className="text-sm font-semibold text-[#397358] hover:underline">
        ← Overview
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#173C31] sm:text-3xl">{title}</h1>
          {description && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#5B6E62]">{description}</p>}
        </div>
        {children}
      </div>
    </header>
  );
}
