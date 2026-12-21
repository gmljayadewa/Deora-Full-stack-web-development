import { requireAdminPage } from "@/lib/require-admin-page";
import InventoryClient from "./InventoryClient";

export default async function Page() {
  await requireAdminPage();
  return <InventoryClient />;
}
