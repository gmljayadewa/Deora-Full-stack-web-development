import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { publicForm, field, emailField } from "@/lib/public-form";
export async function handleContactSubmission(req: Request) {
  const b = await publicForm(req, "contact");
  if (b instanceof Response) return b;
  try {
    const name = field(b.name, 1, 80),
      email = emailField(b.email),
      message = field(b.message, 10, 2000);
    if (!name || !email || !message)
      return NextResponse.json(
        { message: "Please enter your name, email and message" },
        { status: 400 },
      );
    await prisma.emailJob.create({
      data: {
        recipient: "hello.deoradryfoods@gmail.com",
        subject: "Deora website inquiry",
        body: `Name: ${name}\nReply email: ${email}\n\n${message}`,
      },
    });
    return NextResponse.json(
      { message: "Message received for delivery." },
      { status: 202 },
    );
  } catch {
    return NextResponse.json(
      { message: "Service temporarily unavailable" },
      { status: 503 },
    );
  }
}
