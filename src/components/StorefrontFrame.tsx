"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { isAdminConsolePath } from "@/lib/admin-navigation";

export default function StorefrontFrame({
  children,
  header,
  footer,
  launcher,
}: {
  children: ReactNode;
  header: ReactNode;
  footer: ReactNode;
  launcher: ReactNode;
}) {
  const pathname = usePathname();

  if (isAdminConsolePath(pathname)) return <>{children}</>;

  return (
    <div className="flex min-h-screen flex-col">
      {header}
      <main className="flex-1">{children}</main>
      {footer}
      {launcher}
    </div>
  );
}
