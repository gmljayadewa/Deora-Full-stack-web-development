import { requireAdminPage } from "@/lib/require-admin-page";
import ProductsClient from "./ProductsClient";

export default async function Page() {
  await requireAdminPage();
  return <ProductsClient />;
}
