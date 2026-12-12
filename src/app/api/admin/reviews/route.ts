import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
export async function PATCH(req: Request) {
  const auth = await requireAdmin();
  if ("error" in auth)
    return NextResponse.json({ message: auth.error }, { status: auth.status });
  const b = await req.json().catch(() => null);
  if (
    !b ||
    typeof b.id !== "string" ||
    !["APPROVED", "REJECTED", "PENDING", "WITHDRAWN"].includes(b.status)
  )
    return NextResponse.json({ message: "Invalid status." }, { status: 400 });
  try {
    const r = await prisma.unifiedReview.updateMany({
      where: {
        id: b.id,
        ...(b.status === "WITHDRAWN"
          ? { type: "PRODUCT", status: "APPROVED" as const }
          : {}),
      },
      data: { status: b.status },
    });
    if (!r.count)
      return NextResponse.json(
        { message: "Review not found or invalid transition." },
        { status: 404 },
      );
    revalidatePath("/");
    revalidatePath("/products/[id]", "page");
    revalidatePath("/account");
    revalidatePath("/admin/reviews");
    return NextResponse.json({ message: "Updated" });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { message: "Unable to update review." },
      { status: 500 },
    );
  }
}
