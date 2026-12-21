import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireAuth } from "@/lib/require-admin";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import { generatePayHereHash } from "@/lib/payhere";
import { DELIVERY_FEE } from "@/lib/shipping";
import { enforceShippingMode, legacyShippingSnapshot, resolveZoneOrder } from "@/lib/shipping-server";
import { parseShippingSelection, ShippingError } from "@/lib/shipping-policy";
import { formatDeliveryAddress, validateDeliveryAddress } from "@/lib/postal-address";
import { decrementStock, OutOfStockError } from "@/services/inventory.service";
import { CARD_PAYMENTS_ENABLED } from "@/lib/features";

import { isCheckoutEnabled } from "@/lib/checkout-availability";

const MAX_LINES = 50;
const MAX_QTY = 99;

type CartLine = { productId: string; quantity: number };

export async function POST(request: NextRequest) {
  try {
    if (!CARD_PAYMENTS_ENABLED || !isCheckoutEnabled()) {
      return NextResponse.json(
        { message: "Card payments are not available yet." },
        { status: 403 },
      );
    }

    const auth = await requireAuth();

    if ("error" in auth) {
      return NextResponse.json(
        { message: auth.error },
        { status: auth.status },
      );
    }

    const userId = auth.user.id;

    // PayHere settings must exist before we create any order
    const merchantId = process.env.PAYHERE_MERCHANT_ID;
    const merchantSecret = process.env.PAYHERE_MERCHANT_SECRET;

    if (!merchantId || !merchantSecret) {
      console.error("PayHere env variables are missing");
      return NextResponse.json(
        { message: "Payment is not configured" },
        { status: 500 },
      );
    }

    const { shippingAddress, deliveryAddress, items, shippingSelection: rawSelection } = await request.json();
    const shippingSelection = rawSelection == null ? null : parseShippingSelection(rawSelection);
    if (rawSelection != null && !shippingSelection) {
      return NextResponse.json({ message: "Invalid shipping selection" }, { status: 400 });
    }
    const zones = enforceShippingMode(shippingSelection);
    if (typeof shippingAddress !== "string" || !shippingAddress.trim() || shippingAddress.length > 2000) {
      return NextResponse.json(
        { message: "Shipping Address is required" },
        { status: 400 },
      );
    }

    let canonicalAddress = shippingAddress.trim();
    if (shippingSelection) {
      const result = validateDeliveryAddress(deliveryAddress, shippingSelection.district);
      if (!result.ok) return NextResponse.json({ message: result.message }, { status: 400 });
      canonicalAddress = formatDeliveryAddress(result.address);
    } else if (deliveryAddress != null) {
      return NextResponse.json({ message: "Delivery settings changed. Refresh checkout." }, { status: 409 });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ message: "Cart is empty" }, { status: 400 });
    }
    if (items.length > MAX_LINES) {
      return NextResponse.json({ message: "Too many items" }, { status: 400 });
    }

    // Clean the cart lines: same product twice becomes one line
    const wanted = new Map<string, number>();
    for (const line of items as CartLine[]) {
      const qty = Number(line?.quantity);
      if (
        typeof line?.productId !== "string" ||
        !Number.isInteger(qty) ||
        qty < 1
      ) {
        return NextResponse.json(
          { message: "Invalid cart item" },
          { status: 400 },
        );
      }
      wanted.set(line.productId, (wanted.get(line.productId) ?? 0) + qty);
    }
    for (const qty of wanted.values()) {
      if (qty > MAX_QTY) {
        return NextResponse.json(
          { message: "Quantity is too large" },
          { status: 400 },
        );
      }
    }

    // Prices always come from the database, never from the browser
    const products = await prisma.product.findMany({
      where: { id: { in: [...wanted.keys()] } },
    });

    if (products.length !== wanted.size) {
      return NextResponse.json(
        {
          message:
            "Some products are no longer available. Please refresh your cart.",
        },
        { status: 400 },
      );
    }

    const hidden = products.find((p) => !p.isActive);
    if (hidden) {
      return NextResponse.json(
        { message: `${hidden.name} is not available right now` },
        { status: 400 },
      );
    }

    const lines = products.map((p) => ({
      product: p,
      quantity: wanted.get(p.id)!,
    }));

    const itemsTotal = lines.reduce(
      (sum, l) => sum + Number(l.product.price) * l.quantity,
      0,
    );
    const legacyTotal = itemsTotal + DELIVERY_FEE;

    // Creating the order in the database
    let order;
    try {
      order = await prisma.$transaction(async (tx) => {
        const zoneOrder = zones && shippingSelection
          ? await resolveZoneOrder(tx, "CARD", [...wanted].map(([productId, quantity]) => ({ productId, quantity })), shippingSelection)
          : null;
        const orderLines = zoneOrder?.lines ?? lines;
        const totalAmount = zoneOrder?.totalAmount ?? legacyTotal;
        const shipping = zoneOrder?.shipping ?? legacyShippingSnapshot();
        // Stock adu karanna (COD / Bank wage hama method ekatama ekama rule eka)
        for (const l of orderLines) {
          await decrementStock(tx, l.product.id, l.quantity, l.product.name);
        }

        return tx.order.create({
          data: {
            userId,
            totalAmount,
            shippingAddress: canonicalAddress,
            ...shipping,
            status: "PENDING",
            items: {
              create: orderLines.map((l) => ({
                productId: l.product.id,
                quantity: l.quantity,
                price: l.product.price,
              })),
            },
            payment: {
              create: {
                amount: totalAmount,
                method: "CARD",
                status: "PENDING",
              },
            },
          },
        });
      }, zones ? { ...TX_OPTIONS, isolationLevel: Prisma.TransactionIsolationLevel.Serializable } : TX_OPTIONS);
    } catch (e) {
      if (e instanceof OutOfStockError) {
        return NextResponse.json({ message: e.message }, { status: 400 });
      }
      throw e;
    }

    // Generate the payment hash from the persisted total.
    const totalAmount = Number(order.totalAmount);
    const currency = "LKR";

    const hash = generatePayHereHash({
      params: {
        merchantId,
        orderId: order.id,
        amount: totalAmount,
        currency,
        merchantSecret,
      },
    });

    return NextResponse.json({
      merchantId,
      orderId: order.id,
      amount: totalAmount.toFixed(2),
      currency,
      hash,
    });
  } catch (error) {
    if (error instanceof ShippingError) return NextResponse.json({ message: error.message }, { status: error.status });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ message: "Concurrent order conflict. Please retry." }, { status: 503 });
    }
    console.error("POST /api/payment/initiate error:", error);
    return NextResponse.json(
      { message: "Failed to initiate payment" },
      { status: 500 },
    );
  }
}
