import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
export function GET() {
  return NextResponse.json({
    google: process.env.GOOGLE_SIGN_IN_ENABLED !== "false",
    apple: process.env.APPLE_SIGN_IN_ENABLED === "true",
  }, { headers: { "Cache-Control": "no-store" } });
}
