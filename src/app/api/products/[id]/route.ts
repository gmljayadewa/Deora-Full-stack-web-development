import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { productDetailError } from "@/lib/product-details";
import { requireAdmin, authErrorResponse } from "@/lib/require-admin";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin();
  const errorResponse = authErrorResponse(auth);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await params;
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { message: "Invalid product data." },
        { status: 400 },
      );
    }
    const detailError = productDetailError(body);
    if (detailError)
      return NextResponse.json({ message: detailError }, { status: 400 });

    // Allowlist editable product fields.
    const data: Record<string, unknown> = {};
    // Never allow an assigned SKU or its original category to be changed.
    const current = await prisma.product.findUnique({
      where: { id },
      select: { sku: true, categoryId: true },
    });
    if (!current) {
      return NextResponse.json(
        { message: "Product not found" },
        { status: 404 },
      );
    }
    if (body.sku !== undefined && body.sku !== current.sku) {
      return NextResponse.json(
        { message: "SKU cannot be changed." },
        { status: 409 },
      );
    }
    if (
      body.categoryId !== undefined &&
      body.categoryId !== current.categoryId
    ) {
      return NextResponse.json(
        { message: "Product category is locked to its SKU." },
        { status: 409 },
      );
    }
    if (typeof body.name === "string" && body.name.trim())
      data.name = body.name.trim();
    if (typeof body.description === "string")
      data.description = body.description;
    if (typeof body.ingredients === "string")
      data.ingredients = body.ingredients;
    if (typeof body.usage === "string") data.usage = body.usage;
    if (typeof body.safetyInformation === "string")
      data.safetyInformation = body.safetyInformation.trim() || null;
    if (typeof body.storageInstructions === "string")
      data.storageInstructions = body.storageInstructions.trim() || null;
    if (typeof body.image === "string") data.image = body.image;
    if (typeof body.isActive === "boolean") data.isActive = body.isActive;
    if (body.price !== undefined) {
      const price = Number(body.price);
      if (!Number.isFinite(price) || price <= 0) {
        return NextResponse.json({ message: "Invalid price" }, { status: 400 });
      }
      data.price = price;
    }
    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { message: "Nothing to update" },
        { status: 400 },
      );
    }

    // Allow inactive products to be reactivated.
    const updatedProduct = await prisma.product.update({ where: { id }, data });
    return NextResponse.json(updatedProduct, { status: 200 });
  } catch (error: unknown) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    )
      return NextResponse.json(
        { message: "SKU already exists" },
        { status: 409 },
      );
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        { message: "Product not found" },
        { status: 404 },
      );
    }
    console.error("PUT /api/products/[id] error:", error);
    return NextResponse.json(
      { message: "Failed to update product" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin();
  const errorResponse = authErrorResponse(auth);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await params;

    await prisma.product.delete({
      where: { id, isActive: false },
    });

    return new NextResponse(null, { status: 204 });
  } catch (error: unknown) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        { message: "Product not found" },
        { status: 404 },
      );
    }
    console.error("DELETE /api/products/[id] error:", error);
    return NextResponse.json(
      { message: "Failed to delete product" },
      { status: 500 },
    );
  }
}
