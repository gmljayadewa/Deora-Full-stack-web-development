import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if ("error" in auth) {
      return NextResponse.json(
        { message: auth.error },
        { status: auth.status },
      );
    }

    const userId = auth.user.id;

    const { productId, quantity } = await request.json();
    if (!productId || !quantity || quantity < 1) {
      return NextResponse.json(
        { message: "productId and a valid quantity are required" },
        { status: 400 },
      );
    }

    const cart = await prisma.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });

    // Keep one cart item per product and increase its quantity on repeats.
    const cartItem = await prisma.cartItem.upsert({
      where: { cartId_productId: { cartId: cart.id, productId } },
      update: { quantity: { increment: quantity } },
      create: { cartId: cart.id, productId, quantity },
    });

    return NextResponse.json(cartItem, { status: 201 });
  } catch (error) {
    console.error("POST/api/cart error:", error);
    return NextResponse.json(
      { message: "Failed to add item to cart" },
      { status: 500 },
    );
  }
}
