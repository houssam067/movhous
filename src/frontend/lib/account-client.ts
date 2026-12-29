import type { AccountErrorCode } from "@/shared/lib/account";

export type Answer<T> = { ok: true; data: T } | { ok: false; error: AccountErrorCode };

/** Asks this site's own server. No answer at all counts as accounts being off. */
export async function accountRequest<T = unknown>(path: string, { method = "POST", body = {}, keepalive }: { method?: "GET" | "POST" | "PATCH" | "DELETE"; body?: unknown; keepalive?: boolean } = {}): Promise<Answer<T>> {
  try {
    const response = await fetch(`/api/account${path}`, method === "GET" ? { cache: "no-store" } : { method, keepalive, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await response.json();
    return response.ok ? { ok: true, data } : { ok: false, error: data.error ?? "off" };
  } catch {
    return { ok: false, error: "off" };
  }
}
