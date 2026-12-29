import { deleteAccount } from "@/backend/accounts/accounts";
import { answer, personal } from "@/backend/accounts/http";
import { endCookie } from "@/backend/accounts/session";

export const POST = (request: Request) =>
  personal(request, async ({ user, body }) => {
    await deleteAccount(user, body);
    return answer({}, { cookie: endCookie() });
  });
