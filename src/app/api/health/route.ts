import { NextResponse } from "next/server";
import { connection } from "next/server";
import { apiError } from "@/backend/api";
import { tmdb } from "@/backend/tmdb/client";

/** Confirms the live TMDB connection. It returns no credentials: GET /api/health */
export async function GET() {
  await connection();
  try {
    const config = await tmdb<{ images?: { secure_base_url?: string } }>("/configuration", {}, 60);
    return NextResponse.json({ tmdb: "connected", images: config.images?.secure_base_url ?? null }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
