import AdminStatCard from "@/components/AdminStatCard";
import AdminPageHeader from "@/components/AdminPageHeader";
import { requireAdmin } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import Link from "next/link";
export const dynamic = "force-dynamic";
async function unsubscribe(data: FormData) {
  "use server";
  const auth = await requireAdmin();
  if ("error" in auth) throw new Error("Unauthorized");
  const email = data.get("email");
  if (typeof email !== "string" || email.length > 254)
    throw new Error("Invalid email");
  await prisma.newsletterSubscriber.updateMany({
    where: { email, unsubscribedAt: null },
    data: { unsubscribedAt: new Date() },
  });
  revalidatePath("/admin/newsletter");
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const auth = await requireAdmin();
  if ("error" in auth) redirect("/admin/login");
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.slice(0, 254) : "";
  const page = Math.min(
    10000,
    Math.max(1, Math.floor(Number(params.page) || 1)),
  );
  const where = { email: { contains: q } };
  // eslint-disable-next-line react-hooks/purity -- Server-side database query requires a request-time cutoff.
  const recentCutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [rows, total, active, matched, recent] = await Promise.all([
    prisma.newsletterSubscriber.findMany({
      where,
      orderBy: { email: "asc" },
      skip: (page - 1) * 50,
      take: 50,
    }),
    prisma.newsletterSubscriber.count(),
    prisma.newsletterSubscriber.count({ where: { unsubscribedAt: null } }),
    prisma.newsletterSubscriber.count({ where }),
    prisma.newsletterSubscriber.count({
      where: { createdAt: { gte: recentCutoff } },
    }),
  ]);
  return (
    <main className="mx-auto max-w-[1600px] px-4 py-7 sm:px-7 lg:px-9 lg:py-9 bg-[#F7F8F2] space-y-4">
      <AdminPageHeader title="Newsletter Management" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total", value: total, tone: 6 },
          { label: "Active", value: active, tone: 0 },
          { label: "Unsubscribed", value: total - active, tone: 5 },
          { label: "New (last 30 days)", value: recent, tone: 7 },
        ].map((s) => (
          <AdminStatCard
            key={s.label}
            title={s.label}
            value={s.value}
            tone={s.tone}
          />
        ))}
      </div>
      <form className="flex gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search email"
          className="min-w-0 flex-1 rounded-lg border border-gray-200 bg-white p-3"
        />
        <button className="rounded bg-emerald-900 px-4 text-white">
          Search
        </button>
      </form>
      <a
        href="/api/admin/newsletter/export"
        className="rounded-lg bg-[#BFDDEC] px-3 py-2 text-sm font-semibold text-[#28566D]"
      >
        Export active subscribers CSV
      </a>
      <p>
        Unsubscribe on customer request. Suppressed addresses cannot be
        reactivated here.
      </p>
      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white p-3">
        <table className="w-full text-left">
          <thead className="bg-emerald-50">
            <tr>
              <th className="p-3">Email</th>
              <th className="p-3">Subscribed</th>
              <th className="p-3">Status</th>
              <th className="p-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.email} className="border-t border-gray-200">
                <td className="p-2">{r.email}</td>
                <td className="p-3">
                  {r.createdAt.toISOString().slice(0, 10)}
                </td>
                <td className="p-3">
                  {r.unsubscribedAt ? "Unsubscribed" : "Active"}
                </td>
                <td className="p-3">
                  {!r.unsubscribedAt && (
                    <form action={unsubscribe}>
                      <input type="hidden" name="email" value={r.email} />
                      <button className="underline">Unsubscribe</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Page {page} · {matched} matches
      </p>
      {page > 1 && (
        <Link href={`?q=${encodeURIComponent(q)}&page=${page - 1}`}>
          Previous{" "}
        </Link>
      )}
      {page * 50 < matched && (
        <Link href={`?q=${encodeURIComponent(q)}&page=${page + 1}`}>Next</Link>
      )}
    </main>
  );
}
