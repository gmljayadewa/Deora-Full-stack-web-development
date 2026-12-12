import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/require-admin";
import { publicForm, field } from "@/lib/public-form";
import { websiteReviewStatus } from "@/lib/website-review-moderation";
import { prisma } from "@/lib/prisma";
function refresh() {
  revalidatePath("/");
  revalidatePath("/products/[id]", "page");
  revalidatePath("/account");
  revalidatePath("/admin/reviews");
}
export async function POST(req: Request) {
  const b = await publicForm(req, "unified-review");
  if (b instanceof Response) return b;
  const name = field(b.name, 1, 80),
    comment = field(b.comment, 10, 500),
    rating = b.rating;
  if (
    !name ||
    !comment ||
    typeof rating !== "number" ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    b.consent !== true ||
    b.website
  )
    return NextResponse.json(
      { message: "Invalid review details." },
      { status: 400 },
    );
  const type = b.type === "WEBSITE" ? "WEBSITE" : "PRODUCT";
  const auth = await requireAuth();
  if ("error" in auth && auth.status !== 401)
    return NextResponse.json({ message: auth.error }, { status: auth.status });
  const userId = "user" in auth ? auth.user.id : null;
  try {
    const productId = type === "PRODUCT" ? field(b.productId, 1, 200) : null;
    if (
      type === "PRODUCT" &&
      (!productId ||
        !(await prisma.product.findFirst({
          where: { id: productId, isActive: true },
          select: { id: true },
        })))
    )
      return NextResponse.json(
        { message: "Product not found." },
        { status: 404 },
      );
    const item =
      userId && productId
        ? await prisma.orderItem.findFirst({
            where: { productId, order: { userId, status: "DELIVERED" } },
            select: { id: true },
            orderBy: { id: "desc" },
          })
        : null;
    const ownerKey = userId && productId ? `${userId}:${productId}` : null;
    const existing = ownerKey
      ? await prisma.unifiedReview.findFirst({
          where: { userId, productId, type },
          orderBy: { createdAt: "desc" },
        })
      : null;
    if (existing) {
      if (existing.status !== "WITHDRAWN" && existing.status !== "REJECTED")
        return NextResponse.json(
          {
            message:
              "You already reviewed this product. Edit it in My Account.",
          },
          { status: 409 },
        );
      const updated = await prisma.unifiedReview.updateMany({
        where: { id: existing.id, userId, status: existing.status },
        data: { name, comment, rating, status: "PENDING" },
      });
      if (!updated.count)
        return NextResponse.json(
          { message: "Review changed. Please try again." },
          { status: 409 },
        );
      refresh();
      return NextResponse.json({
        status: "PENDING",
        message: "Your review was resubmitted for moderation.",
      });
    }
    const fingerprint = !userId
      ? createHash("sha256")
          .update(
            JSON.stringify([
              type,
              productId,
              name.toLowerCase(),
              comment.toLowerCase(),
              rating,
            ]),
          )
          .digest("hex")
      : null;
    const status =
      type === "WEBSITE" ? websiteReviewStatus(name, comment) : "APPROVED";
    await prisma.unifiedReview.create({
      data: {
        type,
        userId,
        productId,
        orderItemId: item?.id,
        name,
        comment,
        rating,
        verified: !!item,
        ownerKey,
        fingerprint,
        status,
      },
    });
    refresh();
    return NextResponse.json(
      {
        status,
        message:
          status === "APPROVED"
            ? "Your review has been published successfully."
            : "Your review is awaiting moderation.",
      },
      { status: 201 },
    );
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return NextResponse.json(
        { message: "Review already submitted." },
        { status: 409 },
      );
    console.error("Review create failed", e);
    return NextResponse.json(
      { message: "Unable to submit review." },
      { status: 500 },
    );
  }
}
export async function PATCH(req: Request) {
  const auth = await requireAuth();
  if ("error" in auth)
    return NextResponse.json({ message: auth.error }, { status: auth.status });
  const b = await publicForm(req, "unified-edit");
  if (b instanceof Response) return b;
  if (b.action === "withdraw") {
    if (typeof b.id !== "string" || !b.id || b.id.length > 200)
      return NextResponse.json({ message: "Invalid review." }, { status: 400 });
    try {
      const removed = await prisma.unifiedReview.updateMany({
        where: { id: b.id, userId: auth.user.id },
        data: { status: "WITHDRAWN" },
      });
      if (!removed.count)
        return NextResponse.json(
          { message: "Review not found." },
          { status: 404 },
        );
      refresh();
      return NextResponse.json({
        status: "WITHDRAWN",
        message: "Review removed from the public website.",
      });
    } catch (e) {
      console.error(e);
      return NextResponse.json(
        { message: "Unable to remove review." },
        { status: 500 },
      );
    }
  }
  const comment = field(b.comment, 10, 500),
    rating = b.rating;
  if (
    typeof b.id !== "string" ||
    !comment ||
    typeof rating !== "number" ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5
  )
    return NextResponse.json({ message: "Invalid review." }, { status: 400 });
  try {
    const existing = await prisma.unifiedReview.findFirst({
      where: { id: b.id, userId: auth.user.id },
    });
    if (!existing)
      return NextResponse.json(
        { message: "Review not found." },
        { status: 404 },
      );
    const status =
      existing.status === "WITHDRAWN" || existing.status === "REJECTED"
        ? "PENDING"
        : existing.type === "WEBSITE" && existing.status === "APPROVED"
          ? websiteReviewStatus(existing.name, comment)
          : existing.status;
    const r = await prisma.unifiedReview.updateMany({
      where: { id: b.id, userId: auth.user.id, status: existing.status },
      data: { rating, comment, status },
    });
    if (!r.count)
      return NextResponse.json(
        { message: "Review not found." },
        { status: 404 },
      );
    refresh();
    return NextResponse.json({
      status,
      message:
        status === "PENDING"
          ? "Review saved for moderation."
          : "Review updated successfully.",
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { message: "Unable to update review." },
      { status: 500 },
    );
  }
}
