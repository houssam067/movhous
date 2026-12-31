import { NextRequest, NextResponse } from "next/server";

const ALLOWED_HOSTS = new Set([
  "sub.wyzie.io",
  "wyzie.io",
  "opensubtitles.org",
  "www.opensubtitles.org",
  "dl.opensubtitles.org",
  "static.opensubtitles.org",
]);

function isAllowedHost(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return (
    ALLOWED_HOSTS.has(host) ||
    host.endsWith(".wyzie.io") ||
    host.endsWith(".opensubtitles.org")
  );
}

function srtToVtt(raw: string): string {
  const normalized = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  if (normalized.startsWith("WEBVTT")) return normalized;
  const converted = normalized.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2");
  return `WEBVTT\n\n${converted}`;
}

export async function GET(req: NextRequest) {
  const target = req.nextUrl.searchParams.get("url")?.trim();
  if (!target) {
    return new NextResponse("Missing url", { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(target);
  } catch {
    return new NextResponse("Invalid url", { status: 400 });
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return new NextResponse("Unsupported protocol", { status: 400 });
  }

  if (!isAllowedHost(parsed)) {
    return new NextResponse("Disallowed subtitle host", { status: 403 });
  }

  const upstream = await fetch(parsed.toString(), {
    headers: {
      "User-Agent": "Mozilla/5.0",
      Accept: "text/vtt,text/plain,*/*",
    },
    next: { revalidate: 3600 },
  });

  if (!upstream.ok) {
    return new NextResponse("Upstream subtitle fetch failed", { status: upstream.status });
  }

  const text = await upstream.text();
  const isSrt = parsed.pathname.toLowerCase().endsWith(".srt") || !text.trimStart().startsWith("WEBVTT");
  const body = isSrt ? srtToVtt(text) : text;

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/vtt; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
