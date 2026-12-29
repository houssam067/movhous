import { accountOf } from "@/backend/accounts/accounts";
import { answer, personal } from "@/backend/accounts/http";

/** GET /api/account: who is logged in, and the profiles. */
export const GET = (request: Request) => personal(request, async ({ user }) => answer(await accountOf(user)));
