import { cache } from "react";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/require-admin";

// Request-scoped React cache shares the check between a page and its layout.
// Do not use this as a replacement for API or Server Action authorization.
export const requireAdminPage = cache(async () => {
  const auth = await requireAdmin();

  if ("error" in auth) {
    if (auth.status >= 500) {
      throw new Error("Authentication service temporarily unavailable.");
    }
    redirect("/admin/login");
  }

  return auth.user;
});
