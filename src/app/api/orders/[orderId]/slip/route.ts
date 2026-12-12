import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
import { queueOrderEmail, queueAdminEmail } from "@/lib/order-email";
type Context = { params: Promise<{ orderId: string }> };
const error = (message: string, status: number) =>
  NextResponse.json({ message }, { status });
export async function GET(_: NextRequest, { params }: Context) {
  const auth = await requireAuth();
  if ("error" in auth) return error(auth.error, auth.status);
  const { orderId } = await params;
  const slip = await prisma.bankSlip.findFirst({
    where: {
      orderId,
      ...(auth.user.role === "ADMIN"
        ? {}
        : { order: { userId: auth.user.id } }),
    },
  });
  if (!slip) return error("Not found", 404);
  return new Response(new Uint8Array(slip.content), {
    headers: {
      "Content-Type": slip.mime,
      "Content-Disposition":
        "attachment; filename=payment-slip." +
        (slip.mime === "image/png" ? "png" : "jpg"),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export async function POST(req: NextRequest, { params }: Context) {
  const auth = await requireAuth();
  if ("error" in auth) return error(auth.error, auth.status);
  const { orderId } = await params;
  const length = Number(req.headers.get("content-length"));
  if (length > 2100000)
    return error("Your file exceeds 2 MB. Please upload a smaller image.", 413);
  const form = await req.formData().catch(() => null);
  const file = form?.get("slip");
  if (!form) return error("Invalid upload request. Please try again.", 400);
  if (!(file instanceof File) || !file.name)
    return error("Please select a payment slip.", 400);
  if (!file.size)
    return error(
      "The selected file is empty. Please choose another file.",
      400,
    );
  if (file.size > 2000000)
    return error("Your file exceeds 2 MB. Please upload a smaller image.", 413);
  if (!["image/png", "image/jpeg"].includes(file.type))
    return error("Only JPG and PNG images are supported.", 415);
  if (file.size < 8)
    return error("Invalid image. Please upload a valid JPG or PNG file.", 400);
  const content = new Uint8Array(await file.arrayBuffer());
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every(
    (v, i) => content[i] === v,
  );
  const jpg = content[0] === 255 && content[1] === 216 && content[2] === 255;
  if (
    (!png && !jpg) ||
    (png && file.type !== "image/png") ||
    (jpg && file.type !== "image/jpeg")
  )
    return error("Invalid image. Please upload a valid JPG or PNG file.", 400);
  const mime = png ? "image/png" : "image/jpeg";
  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const order = await tx.order.findFirst({
          where: {
            id: orderId,
            userId: auth.user.id,
            status: "PENDING",
            payment: {
              method: "BANK_TRANSFER",
              status: { in: ["PENDING", "FAILED"] },
            },
          },
          include: {
            bankSlip: { select: { status: true } },
            user: { select: { email: true } },
          },
        });
        if (!order) return false;
        if (order.bankSlip && order.bankSlip.status !== "REJECTED")
          return false;
        if (order.bankSlip) {
          const updated = await tx.bankSlip.updateMany({
            where: { orderId, status: "REJECTED" },
            data: {
              content,
              mime,
              status: "PENDING",
              uploadedAt: new Date(),
              reviewedAt: null,
              reviewedBy: null,
              reason: null,
              reference: null,
            },
          });
          if (updated.count !== 1) return false;
        } else await tx.bankSlip.create({ data: { orderId, content, mime } });
        await queueOrderEmail(
          tx,
          order.user.email,
          orderId,
          "payment slip received",
        );
        await queueAdminEmail(
          tx,
          orderId,
          "Payment slip awaiting verification",
        );
        return true;
      },
      { isolationLevel: "Serializable" },
    );
    return result
      ? error("Slip submitted for verification", 201)
      : error("Order unavailable or slip already submitted", 409);
  } catch {
    return error("Upload conflict or unavailable. Please retry.", 409);
  }
}
export async function PATCH(req: NextRequest, { params }: Context) {
  const auth = await requireAuth();
  if ("error" in auth) return error(auth.error, auth.status);
  if (auth.user.role !== "ADMIN") return error("Forbidden", 403);
  const { orderId } = await params;
  const b = await req.json().catch(() => null);
  if (
    !b ||
    !["APPROVED", "REJECTED"].includes(b.status) ||
    typeof b.reference !== "string" ||
    !b.reference.trim() ||
    b.reference.length > 200
  )
    return error("Verification reference or rejection reason required", 400);
  try {
    const ok = await prisma.$transaction(
      async (tx) => {
        const order = await tx.order.findFirst({
          where: {
            id: orderId,
            status: "PENDING",
            payment: {
              method: "BANK_TRANSFER",
              status: { in: ["PENDING", "FAILED"] },
            },
            bankSlip: { status: "PENDING" },
          },
          include: { user: { select: { email: true } } },
        });
        if (!order) return false;
        const approved = b.status === "APPROVED";
        const reference = b.reference.trim();
        const claim = await tx.bankSlip.updateMany({
          where: { orderId, status: "PENDING" },
          data: {
            status: b.status,
            reviewedAt: new Date(),
            reviewedBy: auth.user.id,
            reference: approved ? reference : null,
            reason: approved ? null : reference,
          },
        });
        if (claim.count !== 1) return false;
        if (approved) {
          const p = await tx.payment.updateMany({
            where: { orderId, status: { in: ["PENDING", "FAILED"] } },
            data: {
              status: "PAID",
              paidAt: new Date(),
              transactionId: reference,
            },
          });
          if (p.count !== 1) throw Error("Payment conflict");
          const o = await tx.order.updateMany({
            where: { id: orderId, status: "PENDING" },
            data: { status: "CONFIRMED" },
          });
          if (o.count !== 1) throw Error("Order conflict");
        }
        await tx.paymentAudit.create({
          data: { orderId, actorId: auth.user.id, action: b.status, reference },
        });
        await queueOrderEmail(
          tx,
          order.user.email,
          orderId,
          approved
            ? "payment verified and confirmed"
            : "payment slip rejected; please check your account",
        );
        return true;
      },
      { isolationLevel: "Serializable" },
    );
    return ok
      ? error("Verification saved", 200)
      : error("Order or slip unavailable", 409);
  } catch {
    return error("Verification conflict or duplicate reference", 409);
  }
}
