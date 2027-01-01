import { after } from "next/server";
import { addressOf, answer, open, refuseBots } from "@/backend/accounts/http";
import { requestReset } from "@/backend/accounts/reset";

export const POST = (request: Request) =>
  open(request, async ({ body }) => {
    refuseBots(body);
    await requestReset(body, addressOf(request), after);
    return answer({});
  });
