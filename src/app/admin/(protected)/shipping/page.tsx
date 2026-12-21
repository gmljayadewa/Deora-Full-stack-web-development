import ShippingManagement from "./ShippingManagement";
import { requireAdmin } from "@/lib/require-admin";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ order?: string | string[] }> }) {
  const auth = await requireAdmin();
  if ("error" in auth) redirect("/admin/login");
  const params = await searchParams;
  const initialOrder = typeof params.order === "string" ? params.order.slice(0, 128) : "";
  return <ShippingManagement key={initialOrder} initialOrder={initialOrder} />;
}
