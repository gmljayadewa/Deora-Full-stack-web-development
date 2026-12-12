import { NextResponse } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import { rateLimit, getRetryAfterSeconds, getClientIp } from "@/lib/rate-limit";

const EXPIRY_MS = 60 * 60 * 1000; // 1 hour

const hashToken = (token: string) =>
  crypto.createHash("sha256").update(token).digest("hex");

// Request a password reset.
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email ?? "")
      .trim()
      .toLowerCase();

    if (!email) {
      return NextResponse.json(
        { message: "Email is required" },
        { status: 400 },
      );
    }

    // Limit both client and email to reduce reset abuse.
    const ip = getClientIp(request);
    const ipKey = `forgot-password:ip:${ip}`;
    const emailKey = `forgot-password:email:${email}`;

    // 5 requests / 15 minutes per IP, 3 requests / 15 minutes per email.
    const ipAllowed = rateLimit(ipKey, 5, 15 * 60_000);
    const emailAllowed = rateLimit(emailKey, 3, 15 * 60_000);

    if (!ipAllowed || !emailAllowed) {
      const retryAfter = Math.max(
        getRetryAfterSeconds(ipKey),
        getRetryAfterSeconds(emailKey),
      );
      // Apply the limit before looking up the account.
      return NextResponse.json(
        { message: "Too many reset requests. Please try again later." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } },
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });

    if (user) {
      const token = crypto.randomBytes(32).toString("hex");

      // Replace existing reset tokens for this user.
      await prisma.$transaction([
        prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
        prisma.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash: hashToken(token),
            expiresAt: new Date(Date.now() + EXPIRY_MS),
          },
        }),
      ]);

      const base = process.env.APP_URL ?? "http://localhost:3000";
      const link = `${base}/forgot-password?token=${token}`;

      try {
        await sendEmail({
          to: user.email,
          subject: "Reset your Deora password",
          text: `Hi ${user.name},\n\nUse this link to set a new password (valid for 1 hour):\n${link}\n\nIf you did not ask for this, you can ignore this email.`,
          html: `<p>Hi ${user.name},</p><p>Use this link to set a new password (valid for 1 hour):</p><p><a href="${link}">Reset password</a></p><p>If you did not ask for this, you can ignore this email.</p>`,
        });
      } catch (err) {
        // Keep the public response generic even if email delivery fails.
        console.error("Reset email failed:", err);
      }
    }

    // Avoid disclosing whether the account exists.
    return NextResponse.json({
      message:
        "If an account exists for that email, we have sent a reset link.",
    });
  } catch (error) {
    console.error("POST /api/auth/forgot-password error:", error);
    return NextResponse.json(
      { message: "Something went wrong" },
      { status: 500 },
    );
  }
}

// Complete a password reset.
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const token = String(body.token ?? "");
    const newPassword = String(body.newPassword ?? "");

    if (!token) {
      return NextResponse.json(
        { message: "Invalid reset link" },
        { status: 400 },
      );
    }
    if (newPassword.length < 8) {
      return NextResponse.json(
        { message: "Password must be at least 8 characters" },
        { status: 400 },
      );
    }

    const tokenHash = hashToken(token);

    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.expiresAt < new Date()) {
      return NextResponse.json(
        { message: "This reset link is invalid or has expired." },
        { status: 400 },
      );
    }

    const hashed = await bcrypt.hash(newPassword, 10);

    // Atomically consume the reset token before changing the password.
    // A concurrent request cannot consume the same token twice.
    const result = await prisma.$transaction(async (tx) => {
      const deleted = await tx.passwordResetToken.deleteMany({
        where: {
          id: record.id,
          tokenHash,
          expiresAt: { gt: new Date() },
        },
      });

      if (deleted.count !== 1) {
        // Another request consumed the token. Do not change the password.
        return { consumed: false as const };
      }

      await tx.user.update({
        where: { id: record.userId },
        data: {
          password: hashed,
          sessionVersion: { increment: 1 },
        },
      });

      // Revoke any remaining reset tokens.
      await tx.passwordResetToken.deleteMany({
        where: { userId: record.userId },
      });

      return { consumed: true as const };
    });

    if (!result.consumed) {
      return NextResponse.json(
        { message: "This reset link is invalid or has expired." },
        { status: 400 },
      );
    }

    return NextResponse.json({ message: "Password reset successfully" });
  } catch (error) {
    console.error("PUT /api/auth/forgot-password error:", error);
    return NextResponse.json(
      { message: "Something went wrong" },
      { status: 500 },
    );
  }
}
