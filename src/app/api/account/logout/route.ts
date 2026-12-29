import { answer, open } from "@/backend/accounts/http";
import { endCookie, endSession, tokenOf } from "@/backend/accounts/session";

export const POST = (request: Request) =>
  open(request, async () => {
    await endSession(tokenOf(request));
    return answer({}, { cookie: endCookie() });
  });
