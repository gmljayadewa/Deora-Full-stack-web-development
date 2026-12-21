import AdminPageHeader from "@/components/AdminPageHeader";
import AdminStatCard from "@/components/AdminStatCard";
import { requireAdmin } from "@/lib/require-admin";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { promotion } from "@/lib/promotions";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
export const dynamic = "force-dynamic";
async function save(data: FormData) {
  "use server";
  const auth = await requireAdmin();
  if ("error" in auth) throw new Error("Unauthorized");
  const id = data.get("id"),
    title = data.get("title"),
    description = data.get("description"),
    conditions = data.get("conditions");
  if (
    typeof id !== "string" ||
    !(
      id === "new" ||
      id === "lotus" ||
      id === "bundle" ||
      /^offer-[a-f0-9-]{36}$/.test(id)
    ) ||
    typeof title !== "string" ||
    !title.trim() ||
    title.length > 120 ||
    typeof description !== "string" ||
    !description.trim() ||
    description.length > 1000 ||
    typeof conditions !== "string" ||
    conditions.length > 1500
  )
    throw new Error("Invalid promotion");
  const values = {
    title: title.trim(),
    description: description.trim(),
    conditions: conditions.trim(),
  };
  if (id === "new")
    await prisma.storePromotion.create({
      data: { id: `offer-${randomUUID()}`, ...values },
    });
  else if (id === "lotus" || id === "bundle")
    await prisma.storePromotion.upsert({
      where: { id },
      create: { id, ...values },
      update: values,
    });
  else await prisma.storePromotion.update({ where: { id }, data: values });
  for (const path of [
    "/",
    "/offers",
    "/offers/wellness-bundle",
    "/admin/promotions",
  ])
    revalidatePath(path);
}
async function remove(data: FormData) {
  "use server";
  const auth = await requireAdmin();
  if ("error" in auth) throw new Error("Unauthorized");
  const id = data.get("id");
  if (typeof id !== "string" || !/^offer-[a-f0-9-]{36}$/.test(id))
    throw new Error("Invalid offer");
  await prisma.storePromotion.deleteMany({ where: { id } });
  revalidatePath("/offers");
  revalidatePath("/admin/promotions");
}
const field =
  "mt-1 block w-full rounded-xl border border-gray-200 bg-white p-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-700";
function Editor({
  id,
  label,
  p,
}: {
  id: string;
  label: string;
  p: { title: string; description: string; conditions: string };
}) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <h2 className="mb-4 rounded-xl bg-[#FBE0DC] p-3 font-bold text-[#913D35]">
        {label}
      </h2>
      <form action={save} className="grid gap-4">
        <input type="hidden" name="id" value={id} />
        <label className="text-sm font-medium">
          Title
          <input
            className={field}
            name="title"
            defaultValue={p.title}
            required
            maxLength={120}
          />
        </label>
        <label className="text-sm font-medium">
          Description
          <textarea
            className={field}
            rows={3}
            name="description"
            defaultValue={p.description}
            required
            maxLength={1000}
          />
        </label>
        <label className="text-sm font-medium">
          Conditions
          <textarea
            className={field}
            rows={3}
            name="conditions"
            defaultValue={p.conditions}
            maxLength={1500}
          />
        </label>
        <button className="bg-[#194832] font-semibold text-white inline-flex w-fit max-w-full min-h-11 sm:min-h-10 items-center justify-center rounded-lg px-4 py-2 text-sm">
          {id === "new" ? "Publish Offer" : "Save Changes"}
        </button>
      </form>
      {id.startsWith("offer-") && (
        <form action={remove} className="mt-3">
          <input type="hidden" name="id" value={id} />
          <button className="rounded-lg bg-[#FBE0DC] px-3 py-2 text-sm text-[#913D35]">
            Remove offer
          </button>
        </form>
      )}
    </section>
  );
}
export default async function Page() {
  const auth = await requireAdmin();
  if ("error" in auth) redirect("/admin/login");
  const [lotus, bundle, offers] = await Promise.all([
    promotion("lotus"),
    promotion("bundle"),
    prisma.storePromotion.findMany({
      where: { id: { startsWith: "offer-" } },
      orderBy: { title: "asc" },
    }),
  ]);
  const entries = [lotus, bundle, ...offers];
  return (
    <main className="mx-auto max-w-[1600px] space-y-6 bg-[#F7F8F2] px-4 py-7 sm:px-7 lg:px-9 lg:py-9">
      <AdminPageHeader
        title="Offer Management"
        description="Manage best sellers and special offers."
      >
        <a
          href="#add-offer"
          className="rounded-xl bg-[#194832] px-4 py-3 text-white"
        >
          + Add Offer
        </a>
      </AdminPageHeader>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard title="Promotion Entries" value={entries.length} tone={6} />
        <AdminStatCard title="Custom Offers" value={offers.length} tone={0} />
        <AdminStatCard title="Built-in Placements" value={entries.length - offers.length} tone={4} />
        <AdminStatCard title="With Conditions" value={entries.filter((entry) => Boolean(entry.conditions?.trim())).length} tone={7} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Editor id="lotus" label="Best Seller" p={lotus} />
        <Editor id="bundle" label="Special Offer" p={bundle} />
        {offers.map((p) => (
          <Editor key={p.id} id={p.id} label="Published offer" p={p} />
        ))}
      </div>
      <div id="add-offer" className="scroll-mt-56">
        <p className="mb-3 text-sm text-gray-600">
          New offers appear on the public Offers page. They do not change
          checkout prices.
        </p>
        <Editor
          id="new"
          label="Add New Offer"
          p={{ title: "", description: "", conditions: "" }}
        />
      </div>
    </main>
  );
}
