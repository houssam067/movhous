import { exportAccount } from "@/backend/accounts/accounts";
import { answer, personal } from "@/backend/accounts/http";

export const GET = (request: Request) =>
  personal(request, async ({ user }) => answer(await exportAccount(user), { headers: { "Content-Disposition": 'attachment; filename="movhous-account.json"' } }));
