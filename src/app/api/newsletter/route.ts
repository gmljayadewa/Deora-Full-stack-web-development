import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { publicForm, emailField } from "@/lib/public-form";
export async function POST(req: Request) {
  const b = await publicForm(req, "newsletter");
  if (b instanceof Response) return b;
  try {
    const email = emailField(b.email);
    if (!email || b.consent !== true)
      return NextResponse.json(
        { message: "Valid email and consent required" },
        { status: 400 },
      );
    const existing = await prisma.newsletterSubscriber.findUnique({
      where: { email },
    });
    if (existing?.unsubscribedAt)
      return NextResponse.json(
        { message: "Please contact us to restore your subscription." },
        { status: 409 },
      );
    await prisma.newsletterSubscriber.upsert({
      where: { email },
      create: { email },
      update: {},
    });
    return NextResponse.json({
      message: "Thank you! Your subscription request has been received.",
    });
  } catch {
    return NextResponse.json(
      { message: "Service temporarily unavailable" },
      { status: 503 },
    );
  }
}
