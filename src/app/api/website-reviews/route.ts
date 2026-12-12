import { NextResponse } from "next/server";
export async function POST() {
  return NextResponse.json(
    { message: "Please refresh the page to use the new review form." },
    { status: 410 },
  );
}
export async function PATCH() {
  return POST();
}
