import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";

import { prisma } from "@/lib/prisma";
import { sendVerificationEmail } from "@/lib/email-verification";
import { getClientIp, getRetryAfterSeconds, rateLimit } from "../../../../lib/rate-limit";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  try {
    const key = `register:ip:${getClientIp(request)}`;
    if (!rateLimit(key, 10, 10 * 60_000)) {
      return NextResponse.json(
        { message: "Too many registration attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(getRetryAfterSeconds(key)) } },
      );
    }

    // Bound the body before parsing, including requests without Content-Length.
    const reader = request.body?.getReader();
    if (!reader) {
      return NextResponse.json({ message: "Invalid request" }, { status: 400 });
    }
    let raw = "";
    let bytes = 0;
    const decoder = new TextDecoder();
    let body: Record<string, unknown>;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > 8192) {
          await reader.cancel().catch(() => {});
          return NextResponse.json({ message: "Request too large" }, { status: 413 });
        }
        raw += decoder.decode(value, { stream: true });
      }
      const parsed: unknown = JSON.parse(raw + decoder.decode());
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return NextResponse.json({ message: "Invalid request" }, { status: 400 });
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return NextResponse.json({ message: "Invalid request" }, { status: 400 });
    }

    if (
      typeof body.name !== "string" ||
      typeof body.email !== "string" ||
      typeof body.password !== "string" ||
      (body.phone != null && typeof body.phone !== "string")
    ) {
      return NextResponse.json({ message: "Invalid registration details" }, { status: 400 });
    }

    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "")
      .trim()
      .toLowerCase();
    const password = String(body.password ?? "");
    const phone = String(body.phone ?? "").trim() || null;

    if (!name || !email || !password) {
      return NextResponse.json(
        { message: "Name, email and password are required!" },
        { status: 400 },
      );
    }
    if (!EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { message: "Invalid email format!" },
        { status: 400 },
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { message: "Password must be at least 8 characters!" },
        { status: 400 },
      );
    }

    if (name.length > 200 || email.length > 254 || (phone && phone.length > 50)) {
      return NextResponse.json({ message: "Registration details are too long" }, { status: 400 });
    }
    // bcrypt ignores bytes after its 72-byte input limit.
    if (Buffer.byteLength(password, "utf8") > 72) {
      return NextResponse.json({ message: "Password must not exceed 72 UTF-8 bytes" }, { status: 400 });
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });

    // Never overwrite credentials through registration.
    if (existingUser) {
      return NextResponse.json(
        {
          message:
            "An account with this email already exists. If you have not verified your email, please request a new verification link.",
        },
        { status: 409 },
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        phone,
      },
    });

    // Email යන්නේ නැති වුණත් account එක හැදෙනවා (user ට resend කරන්න පුළුවන්)
    try {
      await sendVerificationEmail(user);
    } catch (err) {
      console.error("Verification email failed:", err);
    }

    return NextResponse.json(
      {
        message:
          "Account created. Please check your email to verify your account.",
        user: { id: user.id, name: user.name, email: user.email },
      },
      { status: 201 },
    );
  } catch (error) {
    if ((error as { code?: string })?.code === "P2002") {
      return NextResponse.json(
        { message: "User with this email already exists!" },
        { status: 409 },
      );
    }
    console.error("Registration error:", error);
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 },
    );
  }
}
