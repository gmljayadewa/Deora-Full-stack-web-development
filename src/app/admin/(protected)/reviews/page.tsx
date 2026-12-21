import { requireAdmin } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import ReviewModeration from "@/components/ReviewModeration";
import AdminPageHeader from "@/components/AdminPageHeader";
import AdminStatCard from "@/components/AdminStatCard";
export const dynamic = "force-dynamic";
export default async function Reviews() {
  const auth = await requireAdmin();
  if ("error" in auth) redirect("/admin/login");
  const rows = await prisma.unifiedReview.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      product: { select: { name: true } },
      user: { select: { name: true, email: true } },
      orderItem: { select: { orderId: true } },
    },
  });
  const groups = [
    {
      id: "website",
      title: "Website feedback",
      items: rows.filter((r) => r.type === "WEBSITE"),
    },
    {
      id: "verified",
      title: "Verified product reviews",
      items: rows.filter((r) => r.type === "PRODUCT" && r.verified),
    },
    {
      id: "other",
      title: "Other product reviews",
      items: rows.filter((r) => r.type === "PRODUCT" && !r.verified),
    },
  ];
  return (
    <main className="mx-auto max-w-[1600px] px-4 py-7 sm:px-7 lg:px-9 lg:py-9 space-y-5 bg-[#F7F8F2]">
      <AdminPageHeader
        title="Review Management"
        description="Manage all product and website reviews."
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard title="Total reviews" value={rows.length} tone={6} />
        <AdminStatCard
          title="Approved"
          value={rows.filter((r) => r.status === "APPROVED").length}
          tone={0}
        />
        <AdminStatCard
          title="Pending"
          value={rows.filter((r) => r.status === "PENDING").length}
          tone={2}
        />
        <AdminStatCard
          title="Rejected / Withdrawn"
          value={
            rows.filter(
              (r) => r.status === "REJECTED" || r.status === "WITHDRAWN",
            ).length
          }
          tone={5}
        />
      </div>
      <nav className="flex flex-wrap gap-3">
        {groups.map((g) => (
          <a
            key={g.id}
            href={`#${g.id}`}
            className="rounded-lg bg-[#BFE5CE] p-3 text-[#20583B]"
          >
            {g.title} ({g.items.length})
          </a>
        ))}
      </nav>
      {groups.map((g) => (
        <section key={g.id} id={g.id} className="scroll-mt-56 space-y-3">
          <h2 className="text-xl font-bold text-[#194832]">{g.title}</h2>
          {!g.items.length && (
            <p className="rounded-xl bg-white p-4 text-gray-600">
              No reviews yet.
            </p>
          )}
          {g.items.map((r) => (
            <article
              key={r.id}
              className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-[#194832]">
                    {r.product?.name ?? "Website feedback"}
                  </h3>
                  <p
                    className="text-amber-700"
                    aria-label={`${r.rating} out of 5`}
                  >
                    {"★".repeat(r.rating)}
                    {"☆".repeat(5 - r.rating)}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${r.status === "APPROVED" ? "bg-[#BFE5CE] text-[#20583B]" : r.status === "PENDING" ? "bg-[#FFE0A3] text-[#80540F]" : "bg-[#FBE0DC] text-[#913D35]"}`}
                >
                  {r.status}
                </span>
              </div>
              <div className="rounded-md bg-[#F3F6F0] p-3 text-sm">
                <p className="font-semibold">
                  {r.name} ·{" "}
                  {r.verified
                    ? "Verified purchase"
                    : r.userId
                      ? "Registered customer"
                      : "Guest"}
                </p>
                {r.user && (
                  <p className="break-all">
                    {r.user.name} · {r.user.email}
                  </p>
                )}
                {r.orderItem && (
                  <p className="break-all">Order #{r.orderItem.orderId}</p>
                )}
              </div>
              <p className="break-words text-sm text-gray-700">{r.comment}</p>
              <p className="text-xs text-gray-500">
                {r.createdAt.toISOString().slice(0, 10)}
              </p>
              <ReviewModeration
                id={r.id}
                website={r.type === "WEBSITE"}
                currentStatus={r.status}
              />
            </article>
          ))}
        </section>
      ))}
    </main>
  );
}
