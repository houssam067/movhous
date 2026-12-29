import { addAccountProfile } from "@/backend/accounts/accounts";
import { answer, personal } from "@/backend/accounts/http";

export const POST = (request: Request) => personal(request, async ({ user, body }) => answer(await addAccountProfile(user, body), { status: 201 }));
