import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { productDetailError } from "@/lib/product-details";
import { requireAdmin, authErrorResponse } from "@/lib/require-admin";
import { isValidManualStock } from "@/lib/stock-policy";

// GET: public store walata active products witharai
export async function GET() {
  try {
    const products = await prisma.product.findMany({
      where: { isActive: true },
      omit: { detailTranslations: true },
    });
    return NextResponse.json(products, { status: 200 });
  } catch (error) {
    console.error("GET /api/products error:", error);
    return NextResponse.json(
      { message: "Failed to fetch products" },
      { status: 500 },
    );
  }
}

// POST: product ekak hadanawa (ADMIN witharai)
export async function POST(request: Request) {
  // F01 fix: "proxy eken ADMIN witharai" kiyala comment eka tibba — proxy.ts
  // eka hari widiyatama run wenawa, eth eke check eka token eke pana `role`
  // field eka witharak trust kala (database eke role eka pasuwa change
  // unath, token eka expire wenakan pana access eka tibenawa). Dan ADMIN
  // decision eka database eken ma check karana me check ekatama dila.
  const auth = await requireAdmin();
  const errorResponse = authErrorResponse(auth);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ message: "Invalid product data." }, { status: 400 });
    }
    const detailError = productDetailError(body);
    if (detailError) return NextResponse.json({ message: detailError }, { status: 400 });

    if (body.sku !== undefined && body.sku !== null && body.sku !== "") {
      return NextResponse.json({ message: "SKU is generated automatically; leave it blank." }, { status: 400 });
    }
    const name = String(body.name ?? "").trim();
    const price = Number(body.price);
    const categoryId = String(body.categoryId ?? "");
    const stock = body.stock === undefined ? 0 : Number(body.stock);

    if (!name || name.length > 200) {
      return NextResponse.json(
        { message: "A valid name is required" },
        { status: 400 },
      );
    }
    if (!Number.isFinite(price) || price <= 0) {
      return NextResponse.json(
        { message: "Price must be greater than 0" },
        { status: 400 },
      );
    }
    if (!categoryId) {
      return NextResponse.json(
        { message: "categoryId is required" },
        { status: 400 },
      );
    }
    if (!isValidManualStock(stock)) {
      return NextResponse.json(
        { message: "Stock must be a whole number from 0 to 1,000,000" },
        { status: 400 },
      );
    }

    const category = await prisma.category.findUnique({
      where: { id: categoryId },
    });
    if (!category) {
      return NextResponse.json(
        { message: "Category not found" },
        { status: 400 },
      );
    }

    if (!["capsules", "nutrition", "kitchen essentials", "tea", "others"].includes(category.name.trim().toLowerCase())) {
      return NextResponse.json({ message: "This category has no supported SKU prefix." }, { status: 400 });
    }

    // Nested create: product saha inventory row eka ekama atomic operation eke
    const newProduct = await prisma.product.create({
      data: {
        name,
        description:
          typeof body.description === "string" ? body.description : null,
        price,
        categoryId,
        image: typeof body.image === "string" ? body.image : null,
        isActive: typeof body.isActive === "boolean" ? body.isActive : true,
        ingredients:
          typeof body.ingredients === "string" ? body.ingredients : "",
        usage: typeof body.usage === "string" ? body.usage : "",
        safetyInformation: typeof body.safetyInformation === "string" ? body.safetyInformation.trim() || null : null,
        storageInstructions: typeof body.storageInstructions === "string" ? body.storageInstructions.trim() || null : null,
        inventory: { create: { quantity: stock } },
      },
      include: { inventory: true },
    });

    return NextResponse.json(newProduct, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return NextResponse.json({ message: "SKU already exists" }, { status: 409 });
    console.error("POST /api/products error:", error);
    return NextResponse.json(
      { message: "Failed to create product" },
      { status: 500 },
    );
  }
}
