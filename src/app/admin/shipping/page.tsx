import AdminStatCard from "@/components/AdminStatCard";
import AdminPageHeader from "@/components/AdminPageHeader";
import { requireAdmin } from "@/lib/require-admin";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function Page() {
  const auth = await requireAdmin();
  if ("error" in auth) redirect("/admin/login");
  return (
    <main className="mx-auto max-w-7xl space-y-5 bg-[#F7F8F2] p-6">
      <AdminPageHeader title="Shipping Zone Management" />
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["Country", "1"],
          ["Provinces", "9"],
          ["Districts", "25"],
        ].map(([label, value], i) => (
          <div
            key={label}
            className={`${["bg-emerald-800", "bg-blue-800", "bg-amber-800"][i]} rounded-xl p-5 text-white`}
          >
            {label}
            <p className="text-3xl font-bold">{value}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {["Private Courier", "Normal Post", "Speed Post"].map((title, i) => (
          <AdminStatCard
            key={title}
            title={title}
            value="Coming soon"
            tone={[7, 3, 5][i]}
          />
        ))}
      </div>
      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="text-xl font-bold">Coming Soon</h2>
        <p className="my-3">
          Advanced shipping configuration is not enabled. Existing checkout
          delivery charges remain unchanged.
        </p>
        <fieldset disabled className="grid gap-3 opacity-60">
          {[
            "Country — Sri Lanka",
            "Province",
            "District",
            "Delivery Method",
            "Weight & Pricing",
            "Courier Tracking",
          ].map((label) => (
            <label key={label}>
              {label}
              <input
                className="block w-full rounded-lg border border-gray-200 p-2"
                placeholder="Coming soon"
              />
            </label>
          ))}
          <button className="bg-gray-500 text-white inline-flex w-fit max-w-full min-h-11 sm:min-h-10 items-center justify-center rounded-lg px-4 py-2 text-sm">
            Save Configuration
          </button>
        </fieldset>
      </section>
    </main>
  );
}
