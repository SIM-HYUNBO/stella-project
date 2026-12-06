import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
export function GET() { return NextResponse.json({ enabled: process.env.MODERATION_ENABLED === "true" }, { headers: { "Cache-Control": "no-store" } }); }
