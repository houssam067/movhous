import { changeAccountAvatar, removeAccountProfile } from "@/backend/accounts/accounts";
import { answer, personal } from "@/backend/accounts/http";

type Context = { params: Promise<{ id: string }> };

export const PATCH = (request: Request, { params }: Context) =>
  personal(request, async ({ user, body }) => answer(await changeAccountAvatar(user, (await params).id, body)));

export const DELETE = (request: Request, { params }: Context) =>
  personal(request, async ({ user }) => {
    await removeAccountProfile(user, (await params).id);
    return answer({});
  });
