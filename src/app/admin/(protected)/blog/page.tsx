import { requireAdminPage } from "@/lib/require-admin-page";
import BlogClient from "./BlogClient";

export default async function Page() {
  await requireAdminPage();
  return <BlogClient />;
}
