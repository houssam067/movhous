import { logIn } from "@/backend/accounts/accounts";
import { addressOf, answer, open } from "@/backend/accounts/http";
import { endSession, tokenOf } from "@/backend/accounts/session";

export const POST = (request: Request) =>
  open(request, async ({ body }) => {
    const { account, cookie } = await logIn(body, addressOf(request));
    await endSession(tokenOf(request));
    return answer(account, { cookie });
  });
