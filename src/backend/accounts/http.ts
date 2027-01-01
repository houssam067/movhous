import "server-only";
import { TRAP, type AccountErrorCode } from "@/shared/lib/account";
import { alertLater, kindOf } from "@/backend/alert";
import { AccountError } from "./errors";
import { tokenOf, userOf, type User } from "./session";

const STATUS: Record<AccountErrorCode, number> = {
  email: 400, password: 400, name: 400, "bad-request": 400, wrong: 401, "signed-out": 401, missing: 404, taken: 409, full: 409, last: 409, limit: 429, off: 503, link: 410, "no-mail": 503, google: 502, exists: 409,
};
/** Enough for every list of a profile at its limit. */
const BODY_LIMIT = 2_000_000;

export function answer(body: unknown, { status = 200, cookie, headers }: { status?: number; cookie?: string; headers?: Record<string, string> } = {}) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...(cookie !== undefined && { "Set-Cookie": cookie }), ...headers } });
}

/** A changing request must come from a page of this site. Browsers always say where one comes from. */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  try {
    return origin !== null && new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

async function readBody(request: Request): Promise<Record<string, unknown>> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new AccountError("bad-request");
  const reader = request.body?.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (let part = await reader?.read(); part && !part.done; part = await reader?.read()) {
    size += part.value.length;
    if (size > BODY_LIMIT) {
      await reader?.cancel();
      throw new AccountError("bad-request");
    }
    parts.push(part.value);
  }
  try {
    const body: unknown = JSON.parse(Buffer.concat(parts).toString("utf8"));
    if (typeof body === "object" && body !== null && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {}
  throw new AccountError("bad-request");
}

/** For forms that anyone can send. People never see the field TRAP, but programs that fill in every field do. */
export function refuseBots(body: Record<string, unknown>) {
  if (body[TRAP]) throw new AccountError("bad-request");
}

/** The address the request came from. Next.js writes it when no proxy did; the last one is the nearest and hardest to invent. */
export const addressOf = (request: Request) => request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";

interface Context { request: Request; body: Record<string, unknown> }

async function guarded(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof AccountError) return answer({ error: error.code }, { status: STATUS[error.code] });
    // The whole error may hold an email or a hash, so only its kind is written down.
    console.error(`[accounts] ${(error as { code?: string }).code ?? (error as Error).name}`);
    alertLater("accounts", kindOf(error));
    return answer({ error: "off" }, { status: STATUS.off });
  }
}

/** For everyone: checks the origin and reads the body. */
export const open = (request: Request, run: (context: Context) => Promise<Response>) =>
  guarded(async () => {
    if (!sameOrigin(request)) throw new AccountError("bad-request");
    return run({ request, body: await readBody(request) });
  });

/** For the person who is logged in. Reading needs no origin, because no other site can see the answer. */
export const personal = (request: Request, run: (context: Context & { user: User }) => Promise<Response>) =>
  guarded(async () => {
    const reading = request.method === "GET";
    if (!reading && !sameOrigin(request)) throw new AccountError("bad-request");
    const user = await userOf(tokenOf(request));
    if (!user) throw new AccountError("signed-out");
    return run({ request, user, body: reading ? {} : await readBody(request) });
  });
