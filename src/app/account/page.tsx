import AccountOrders, { type AccountOrderParams } from "@/components/AccountOrders";
import MyReviewCard from "@/components/MyReviewCard";
export const dynamic = "force-dynamic";

import AccountEdit from "@/components/AccountEdit";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
import LogoutButton from "@/components/LogoutButton";

const actionButton =
  "inline-flex min-h-11 sm:min-h-9 w-fit max-w-full items-center justify-center rounded-md !border !border-[#285B40] !bg-white px-3 text-center text-sm !font-medium !text-[#285B40] transition-colors hover:!bg-[#EDF3E7] active:!bg-[#285B40] active:!text-white focus-visible:ring-2 focus-visible:ring-[#285B40]";

const card = "rounded-lg border border-[#DFE5DC] bg-white p-4 sm:p-5";

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<AccountOrderParams>;
}) {
  const auth = await requireAuth();

  if ("error" in auth) {
    if (auth.status === 401) {
      redirect("/login?next=/account");
    }

    return <p>Account temporarily unavailable.</p>;
  }

  const user = await prisma.user.findUniqueOrThrow({
    where: {
      id: auth.user.id,
    },
    select: {
      name: true,
      email: true,
      phone: true,
      address: true,
      emailVerified: true,
    },
  });

  const reviews = await prisma.unifiedReview.findMany({where:{userId:auth.user.id},include:{product:{select:{name:true,image:true}}},orderBy:{createdAt:"desc"}});
  const reviewedProducts = new Map(reviews.flatMap(r => r.productId ? [[r.productId, r.status] as const] : []));
  const params = await searchParams;

  const tab = ["orders", "reviews", "profile"].includes(params.tab ?? "")
    ? params.tab
    : "orders";

  return (
    <main className="bg-[#F6F7F2] px-4 py-6">
      <div className="mx-auto max-w-4xl space-y-5">
        {/* Account header */}

        <header
          className={`${card} flex flex-wrap items-center justify-between gap-3`}
        >
          <div>
            <h1 className="text-2xl font-bold text-[#285B40]">My Account</h1>

            <p className="mt-2 font-semibold">Welcome back, {user.name}</p>

            <p className="break-all text-sm text-gray-600">{user.email}</p>

            <p className="mt-1 text-sm text-[#285B40]">
              {user.emailVerified ? "✓ Email verified" : "Email not verified"}
            </p>
          </div>

          <LogoutButton />
        </header>

        {/* Equal-size account navigation */}

        <nav
          aria-label="Account sections"
          className="flex flex-wrap gap-5 border-b border-gray-200"
        >
          {[
            { id: "profile", name: "Profile" },
            { id: "orders", name: "My Orders" },
            { id: "reviews", name: "My Reviews" },
          ].map((t) => (
            <Link
              key={t.id}
              href={`/account?tab=${t.id}`}
              aria-current={tab === t.id ? "page" : undefined}
              className={`inline-flex min-h-11 items-center border-b-2 px-1 text-sm font-medium ${tab === t.id ? "border-[#285B40] text-[#194832]" : "border-transparent text-gray-600 hover:text-[#194832]"}`}
            >
              {t.name}
            </Link>
          ))}
        </nav>

        {/* My Orders */}

        {tab === "orders" && <AccountOrders userId={auth.user.id} params={params} reviewed={reviewedProducts} />}

        {/* My Reviews */}

        {tab === "reviews" && (
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#285B40]">My Reviews</h2>
            {!reviews.length&&<p>No reviews yet.</p>}
            {reviews.map(r => <MyReviewCard key={r.id} review={{
              id: r.id, productId: r.productId, title: r.product?.name ?? "Website feedback",
              image: r.product?.image ?? null, rating: r.rating, comment: r.comment,
              status: r.status, date: r.createdAt.toLocaleDateString("en-GB", { timeZone: "Asia/Colombo" }),
            }}/>) }
          </section>
        )}

        {/* Profile */}

        {tab === "profile" && (
          <section className={`${card} space-y-4`}>
            <h2 className="text-xl font-bold text-[#285B40]">Profile</h2>

            <dl className="space-y-3">
              {[
                { name: "Name", value: user.name },
                {
                  name: "Email (read-only)",
                  value: user.email,
                },
                { name: "Phone", value: user.phone },
                {
                  name: "Address",
                  value: user.address,
                },
              ].map((f) => (
                <div
                  key={f.name}
                  className="rounded-md border border-[#DFE5DC] bg-[#F6F7F2] p-3"
                >
                  <dt className="text-xs text-gray-600">{f.name}</dt>

                  <dd className="mt-1 break-words font-medium">
                    {f.value || "Not provided"}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="border-t border-[#E5E9E1] pt-4">
              <AccountEdit profile={user} />
            </div>

            <div className="flex justify-center">
              <Link href="/forgot-password" className={`${actionButton} max-[400px]:!w-[180px]`}>
                Reset password
              </Link>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
