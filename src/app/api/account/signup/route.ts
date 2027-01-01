import { signUp } from "@/backend/accounts/accounts";
import { addressOf, answer, open, refuseBots } from "@/backend/accounts/http";
import { endSession, tokenOf } from "@/backend/accounts/session";

export const POST = (request: Request) =>
  open(request, async ({ body }) => {
    refuseBots(body);
    const { account, cookie } = await signUp(body, addressOf(request));
    await endSession(tokenOf(request));
    return answer(account, { status: 201, cookie });
  });
