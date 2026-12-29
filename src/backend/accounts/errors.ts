import type { AccountErrorCode } from "@/shared/lib/account";

export class AccountError extends Error {
  constructor(readonly code: AccountErrorCode) {
    super(code);
    this.name = "AccountError";
  }
}
