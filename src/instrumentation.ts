import type { Instrumentation } from "next";

/** Errors that no page or route caught. Only the pattern of the route goes along, never the address someone opened. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { alertOwner, kindOf } = await import("@/backend/alert");
  await alertOwner(context.routePath, kindOf(error));
};
