import { toGoogle } from "@/backend/accounts/google";

export const GET = (request: Request) => toGoogle(request);
