import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET!;

// Fast JWT validation only. API handlers enforce current database roles and session versions.
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const method = request.method;

  const isUsersRoute = path.startsWith("/api/users");
  const isProductsWriteRoute =
    path.startsWith("/api/products") && method !== "GET";

  if (!isUsersRoute && !isProductsWriteRoute) {
    return NextResponse.next();
  }

  const token = request.cookies.get("token")?.value;

  if (!token) {
    return NextResponse.json(
      { message: "Unauthorized — please log in" },
      { status: 401 },
    );
  }

  try {
    jwt.verify(token, JWT_SECRET);
    return NextResponse.next();
  } catch {
    return NextResponse.json(
      { message: "Invalid or expired token" },
      { status: 401 },
    );
  }
}

export const config = {
  matcher: ["/api/users/:path*", "/api/products/:path*"],
};
