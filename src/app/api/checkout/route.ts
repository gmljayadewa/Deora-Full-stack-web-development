import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const auth = await requireAuth();
    if ("error" in auth) {
      return NextResponse.json(
        { message: auth.error },
        { status: auth.status },
      );
    }

    const userId = auth.user.id;

    const cart = await prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      return NextResponse.json({ message: "Cart is empty" }, { status: 400 });
    }

    const itemWithSubtotal = cart.items.map((item) => {
      const unitPrice = Number(item.product.price);
      const subtotal = unitPrice * item.quantity;

      return {
        productId: item.productId,
        name: item.product.name,
        quantity: item.quantity,
        unitPrice,
        subtotal,
      };
    });

    const total = itemWithSubtotal.reduce(
      (sum, item) => sum + item.subtotal,
      0,
    );

    return NextResponse.json(
      {
        items: itemWithSubtotal,
        total,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("GET/api/checkout error:", error);
    return NextResponse.json(
      { message: "Failed to load checkout" },
      { status: 500 },
    );
  }
}
