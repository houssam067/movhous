import { addressOf, answer, open } from "@/backend/accounts/http";
import { resetPassword } from "@/backend/accounts/reset";
import { endCookie } from "@/backend/accounts/session";

export const POST = (request: Request) =>
  open(request, async ({ body }) => {
    await resetPassword(body, addressOf(request));
    return answer({}, { cookie: endCookie() });
  });
