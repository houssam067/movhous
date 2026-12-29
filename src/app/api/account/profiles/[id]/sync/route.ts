import { syncProfile } from "@/backend/accounts/accounts";
import { answer, personal } from "@/backend/accounts/http";

/** Takes the changes of this browser and answers with what the profile holds now. */
export const POST = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  personal(request, async ({ user, body }) => answer({ entries: await syncProfile(user, (await params).id, body) }));
