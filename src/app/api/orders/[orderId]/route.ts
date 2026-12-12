import { NextRequest, NextResponse } from "next/server";
import { Prisma, type OrderStatus, type PaymentStatus } from "@prisma/client";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";
import { restoreStock } from "@/services/inventory.service";

import { codPaymentTarget, validReturnQuantity } from "@/lib/cod-flow";
import { queueOrderEmail } from "@/lib/order-email";

// නීති කඩවුණාම යවන error එක (status code එකත් එක්ක)
class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const ORDER_STATUSES: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERY_FAILED",
  "RETURNING",
  "RETURNED",
  "DELIVERED",
  "CANCELLED",
];
const PAYMENT_STATUSES: PaymentStatus[] = [
  "PENDING",
  "PAID",
  "FAILED",
  "REFUNDED",
];

// Order එකට මාරු වෙන්න පුළුවන් ඊළඟ තත්වයන්
const ORDER_FLOW: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "DELIVERY_FAILED"],
  DELIVERY_FAILED: ["SHIPPED", "RETURNING"],
  RETURNING: ["RETURNED"],
  RETURNED: [],
  DELIVERED: [],
  CANCELLED: [],
};

// Payment එකට මාරු වෙන්න පුළුවන් ඊළඟ තත්වයන්
const PAYMENT_FLOW: Record<PaymentStatus, PaymentStatus[]> = {
  PENDING: ["PAID", "FAILED"],
  FAILED: ["PENDING", "PAID"],
  PAID: ["REFUNDED"],
  REFUNDED: [],
};

type Params = Promise<{ orderId: string }>;

export async function PATCH(
  request: NextRequest,
  { params }: { params: Params },
) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth)
      return NextResponse.json(
        { message: auth.error },
        { status: auth.status },
      );

    const { orderId } = await params;
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body))
      return NextResponse.json({ message: "Invalid request" }, { status: 400 });

    const orderStatus = body.orderStatus as OrderStatus | undefined;
    const paymentStatus = body.paymentStatus as PaymentStatus | undefined;

    if (!orderStatus && !paymentStatus) {
      return NextResponse.json(
        { message: "Nothing to update" },
        { status: 400 },
      );
    }
    if (orderStatus && !ORDER_STATUSES.includes(orderStatus)) {
      return NextResponse.json(
        { message: "Invalid order status" },
        { status: 400 },
      );
    }
    if (paymentStatus && !PAYMENT_STATUSES.includes(paymentStatus)) {
      return NextResponse.json(
        { message: "Invalid payment status" },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const order = await tx.order.findUnique({
          where: { id: orderId },
          include: {
            items: true,
            payment: true,
            user: { select: { email: true } },
          },
        });
        if (!order) throw new ApiError(404, "Order not found");
        const payment = order.payment;

        // ===== 1) Payment වෙනස්කම පරීක්ෂා කරනවා =====
        if (paymentStatus) {
          if (!payment)
            throw new ApiError(400, "This order has no payment record");

          if (paymentStatus !== payment.status) {
            if (!PAYMENT_FLOW[payment.status].includes(paymentStatus)) {
              throw new ApiError(
                400,
                `Payment cannot change from ${payment.status} to ${paymentStatus}`,
              );
            }
            // Card ගෙවීම් තහවුරු වෙන්නේ PayHere notification එකෙන් විතරයි
            if (
              payment.method === "CARD" &&
              (paymentStatus === "PAID" || paymentStatus === "FAILED")
            ) {
              throw new ApiError(
                400,
                "Card payments are confirmed automatically by PayHere and cannot be changed manually.",
              );
            }
          }
        }

        // ===== 2) Order වෙනස්කම පරීක්ෂා කරනවා =====
        if (
          orderStatus &&
          orderStatus !== order.status &&
          !ORDER_FLOW[order.status].includes(orderStatus)
        ) {
          throw new ApiError(
            400,
            `Order cannot change from ${order.status} to ${orderStatus}`,
          );
        }

        // ===== 3) අවසාන තත්වයන් තීරණය කරනවා =====
        let nextOrder: OrderStatus = orderStatus ?? order.status;
        let nextPayment: PaymentStatus | undefined =
          paymentStatus ?? payment?.status;

        const isCod = payment?.method === "CASH_ON_DELIVERY";
        const changedOrder = nextOrder !== order.status;
        const returnStates = ["DELIVERY_FAILED", "RETURNING", "RETURNED"];
        if (!isCod && returnStates.includes(nextOrder))
          throw new ApiError(400, "This return workflow is for COD only.");
        const reason =
          typeof body.reason === "string" ? body.reason.trim() : "";
        if (isCod) {
          if (changedOrder) {
            const target = codPaymentTarget(
              nextOrder,
              payment.status,
            ) as PaymentStatus;
            if (paymentStatus && paymentStatus !== target)
              throw new ApiError(
                400,
                "Payment status must match COD delivery outcome.",
              );
            if (payment.status === "PAID" && target !== "PAID")
              throw new ApiError(
                400,
                "Already paid COD requires manual reconciliation.",
              );
            if (payment.status === "REFUNDED")
              throw new ApiError(
                400,
                "Refunded COD requires manual reconciliation.",
              );
            nextPayment = target;
          } else if (paymentStatus && paymentStatus !== payment.status) {
            throw new ApiError(400, "Use COD order actions to update payment.");
          }
          if (
            changedOrder &&
            nextOrder === "DELIVERY_FAILED" &&
            (reason.length < 3 || reason.length > 500)
          )
            throw new ApiError(
              400,
              "Enter a delivery failure reason (3–500 characters).",
            );
        }
        if (
          order.status === "CANCELLED" &&
          paymentStatus &&
          paymentStatus !== payment?.status &&
          !(payment?.status === "PAID" && paymentStatus === "REFUNDED")
        )
          throw new ApiError(
            400,
            "Cancelled order payment cannot be reopened.",
          );
        let returnedItems: { productId: string; quantity: number }[] = [];
        if (changedOrder && nextOrder === "RETURNED") {
          const quantities = body.returnQuantities;
          if (
            !quantities ||
            typeof quantities !== "object" ||
            Array.isArray(quantities) ||
            Object.keys(quantities).length !== order.items.length
          )
            throw new ApiError(400, "Enter sellable quantity for every item.");
          returnedItems = order.items.map((item) => {
            const quantity: unknown = quantities[item.id];
            if (!validReturnQuantity(quantity, item.quantity))
              throw new ApiError(400, "Invalid returned quantity.");
            return { productId: item.productId, quantity };
          });
        }

        // Payment PAID කළාම PENDING order එක ඉබේම CONFIRMED
        if (
          !isCod &&
          !orderStatus &&
          paymentStatus === "PAID" &&
          order.status === "PENDING"
        ) {
          nextOrder = "CONFIRMED";
        }
        if (
          paymentStatus === "PAID" &&
          payment?.status !== "PAID" &&
          payment?.method === "BANK_TRANSFER"
        )
          throw new ApiError(400, "Use bank slip verification instead.");
        if (
          nextOrder !== order.status &&
          !["PENDING", "CANCELLED"].includes(nextOrder) &&
          payment?.method !== "CASH_ON_DELIVERY" &&
          payment?.method !== "WHATSAPP" &&
          nextPayment !== "PAID"
        )
          throw new ApiError(400, "Payment must be verified first.");
        if (
          nextOrder === "DELIVERED" &&
          order.status !== "DELIVERED" &&
          nextPayment !== "PAID"
        )
          throw new ApiError(
            400,
            "Confirm receipt of payment before delivery completion.",
          );

        // ===== 4) Order සහ payment එකිනෙකට බලපාන නීති =====
        const cancelling =
          nextOrder === "CANCELLED" && order.status !== "CANCELLED";

        if (nextOrder === "CANCELLED" && paymentStatus === "PAID") {
          throw new ApiError(
            400,
            "A cancelled order cannot be marked as paid. Refund it instead.",
          );
        }
        if (cancelling && nextPayment === "PAID") {
          throw new ApiError(
            400,
            'This order is already paid. To cancel it, also send paymentStatus: "REFUNDED".',
          );
        }

        // ===== 5) Database එකට ලියනවා (වෙන කෙනෙක් ඒ අතරේ වෙනස් කළා නම් 409) =====
        if (payment && nextPayment && nextPayment !== payment.status) {
          const p = await tx.payment.updateMany({
            where: { id: payment.id, status: payment.status },
            data: {
              status: nextPayment,
              ...(nextPayment === "PAID" ? { paidAt: new Date() } : {}),
            },
          });
          if (p.count === 0) {
            throw new ApiError(
              409,
              "Payment was changed by someone else. Refresh and try again.",
            );
          }
        }

        if (nextOrder !== order.status) {
          const o = await tx.order.updateMany({
            where: { id: orderId, status: order.status },
            data: { status: nextOrder },
          });
          if (o.count === 0) {
            throw new ApiError(
              409,
              "Order was changed by someone else. Refresh and try again.",
            );
          }
          // Cancel කළාම stock ආපහු එකතු කරනවා (ඉහළ claim එක ඇතුළේ නිසා එක පාරයි)
          if (cancelling) await restoreStock(tx, order.items);
          if (nextOrder === "RETURNED") {
            for (const item of returnedItems.filter(
              (item) => item.quantity > 0,
            )) {
              const restored = await tx.inventory.updateMany({
                where: { productId: item.productId },
                data: { quantity: { increment: item.quantity } },
              });
              if (restored.count !== 1)
                throw new ApiError(
                  409,
                  "Inventory record missing; return not saved.",
                );
            }
          }
          await tx.paymentAudit.create({
            data: {
              orderId,
              actorId: auth.user.id,
              action: `ORDER_${nextOrder}`,
              reference:
                nextOrder === "DELIVERY_FAILED"
                  ? reason
                  : nextOrder === "RETURNED"
                    ? JSON.stringify(returnedItems)
                    : null,
            },
          });
        }

        if (nextPayment !== payment?.status) {
          await tx.paymentAudit.create({
            data: {
              orderId,
              actorId: auth.user.id,
              action: `PAYMENT_${nextPayment}`,
            },
          });
          await queueOrderEmail(
            tx,
            order.user.email,
            orderId,
            `payment ${nextPayment}`,
          );
        }
        if (nextOrder !== order.status)
          await queueOrderEmail(tx, order.user.email, orderId, nextOrder);
        return tx.order.findUniqueOrThrow({
          where: { id: orderId },
          include: { payment: true },
        });
      },
      { ...TX_OPTIONS, isolationLevel: "Serializable" },
    );

    return NextResponse.json({
      orderId: result.id,
      orderStatus: result.status,
      paymentStatus: result.payment?.status,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status },
      );
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    )
      return NextResponse.json(
        { message: "Concurrent update; refresh and retry." },
        { status: 409 },
      );
    console.error("PATCH /api/orders/[orderId] error:", error);
    return NextResponse.json(
      { message: "Failed to update order" },
      { status: 500 },
    );
  }
}
