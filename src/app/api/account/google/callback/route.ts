import { fromGoogle } from "@/backend/accounts/google";

export const GET = (request: Request) => fromGoogle(request);
