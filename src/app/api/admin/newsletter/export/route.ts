import { requireAdmin, authErrorResponse } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";
function cell(value: string) {
  const safe = /^[=+@\-\t\r\n]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export async function GET() {
  const auth = await requireAdmin();
  const error = authErrorResponse(auth);
  if (error) return error;
  const rows = await prisma.newsletterSubscriber.findMany({
    where: { unsubscribedAt: null },
    orderBy: { email: "asc" },
    take: 10001,
  });
  if (rows.length > 10000)
    return new Response("Export exceeds 10000 rows", { status: 413 });
  return new Response(
    [
      "email,subscribed_at",
      ...rows.map((r) =>
        [cell(r.email), cell(r.createdAt.toISOString())].join(","),
      ),
    ].join("\r\n"),
    {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment; filename=deora-newsletter.csv",
        "Cache-Control": "no-store",
      },
    },
  );
}
