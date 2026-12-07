import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth();

  if ("error" in auth) {
    return NextResponse.json(
      { message: auth.error },
      { status: auth.status },
    );
  }

  if (!rateLimit(`profile:${auth.user.id}`, 10, 60_000)) {
    return NextResponse.json(
      { message: "Please try again in a minute." },
      { status: 429 },
    );
  }

  const body = await req.json().catch(() => null);

  if (
    !body ||
    typeof body.name !== "string" ||
    typeof body.phone !== "string" ||
    typeof body.address !== "string"
  ) {
    return NextResponse.json(
      { message: "Invalid profile details." },
      { status: 400 },
    );
  }

  const name = body.name.trim();
  const phone = body.phone.trim();
  const address = body.address.trim();

  if (
    name.length < 2 ||
    name.length > 100 ||
    phone.length > 30 ||
    address.length > 500
  ) {
    return NextResponse.json(
      { message: "Invalid profile details." },
      { status: 400 },
    );
  }

  try {
    await prisma.user.update({
      where: { id: auth.user.id },
      data: {
        name,
        phone: phone || null,
        address: address || null,
      },
    });

    return NextResponse.json({
      message: "Profile updated successfully.",
    });
  } catch (error) {
    console.error("Profile update failed:", error);

    return NextResponse.json(
      { message: "Unable to update profile." },
      { status: 500 },
    );
  }
}