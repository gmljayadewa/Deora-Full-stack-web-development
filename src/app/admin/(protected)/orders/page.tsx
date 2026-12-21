import { requireAdminPage } from "@/lib/require-admin-page";
import OrdersClient from "./OrdersClient";

export default async function Page() {
  await requireAdminPage();
  return <OrdersClient />;
}
