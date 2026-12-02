import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { setAuthCookie } from "@/lib/auth-cookie";
import { rateLimit, getRetryAfterSeconds, getClientIp } from "@/lib/rate-limit";

import {
  isTransientDbError,
  withDbReadRetry,
} from "../../../../lib/db-resilience";

export async function POST(request: Request) {
  try {
    const { email: rawEmail, password } = await request.json();

    const email =
      typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";

    if (!email || typeof password !== "string" || password.length === 0) {
      return NextResponse.json(
        { message: "email and password are required!" },
        { status: 400 },
      );
    }

    const ip = getClientIp(request);
    const ipKey = `login:ip:${ip}`;
    const emailKey = `login:email:${email}`;

    const ipAllowed = rateLimit(ipKey, 10, 10 * 60_000);

    const emailAllowed = rateLimit(emailKey, 5, 10 * 60_000);

    if (!ipAllowed || !emailAllowed) {
      const retryAfter = Math.max(
        getRetryAfterSeconds(ipKey),
        getRetryAfterSeconds(emailKey),
      );

      return NextResponse.json(
        {
          message: "Too many login attempts. Please try again later.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(retryAfter),
          },
        },
      );
    }

    const existingUser = await withDbReadRetry(() =>
      prisma.user.findUnique({
        where: { email },
      }),
    );

    if (!existingUser) {
      return NextResponse.json(
        { message: "Invalid email or password" },
        { status: 401 },
      );
    }

    const isPasswordValid = await bcrypt.compare(
      password,
      existingUser.password,
    );

    if (!isPasswordValid) {
      return NextResponse.json(
        { message: "Invalid email or password" },
        { status: 401 },
      );
    }

    if (!existingUser.emailVerified) {
      return NextResponse.json(
        {
          message: "Please verify your email before logging in.",
          code: "EMAIL_NOT_VERIFIED",
        },
        { status: 403 },
      );
    }

    const response = NextResponse.json(
      {
        message: "Login successfully",
        user: {
          id: existingUser.id,
          role: existingUser.role,
        },
      },
      { status: 200 },
    );

    setAuthCookie(response, {
      id: existingUser.id,
      role: existingUser.role,
      sessionVersion: existingUser.sessionVersion,
    });

    return response;
  } catch (error) {
    if (isTransientDbError(error)) {
      console.error("[Login] Database unavailable");

      return NextResponse.json(
        {
          message:
            "Our service is temporarily unavailable. Please try again shortly.",
        },
        {
          status: 503,
          headers: {
            "Retry-After": "5",
          },
        },
      );
    }

    console.error("login error:", error);

    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 },
    );
  }
}
