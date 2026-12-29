export type TmdbErrorKind =
  | "missing-credentials"
  | "invalid-credentials"
  | "not-found"
  | "rate-limited"
  | "unavailable"
  | "bad-request";

export class TmdbError extends Error {
  constructor(
    readonly kind: TmdbErrorKind,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "TmdbError";
  }
}

export function isTmdbError(error: unknown, kind?: TmdbErrorKind): error is TmdbError {
  return error instanceof TmdbError && (kind === undefined || error.kind === kind);
}