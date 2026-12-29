"use client";

import { ACCOUNT_KEY, parseAccount, type KnownAccount } from "@/shared/lib/account";
import { createStoredValue, useStoredValue } from "./use-stored-value";

/** Who is logged in, as this browser remembers it. The server decides by the session cookie, never by this. */
export const accountStore = createStoredValue<KnownAccount | null>(ACCOUNT_KEY, parseAccount);
export const useAccount = () => useStoredValue(accountStore, (account) => account);
