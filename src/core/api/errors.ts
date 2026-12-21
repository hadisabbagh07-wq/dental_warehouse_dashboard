/**
 * Every API failure becomes an `ApiError` (CLAUDE.md, API rules). Pages decide what to show by
 * `kind`, `status` and `errorCode`, never by comparing `message`.
 */
export type ApiErrorKind = 'http' | 'network' | 'invalid_response';

export type FieldErrors = Readonly<Record<string, readonly string[]>>;

interface ApiErrorInit {
  kind: ApiErrorKind;
  /** Arabic, user-facing: the server's message when there is one. */
  message: string;
  status?: number | null;
  errorCode?: string | null;
  fieldErrors?: FieldErrors;
  cause?: unknown;
}

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;
  readonly errorCode: string | null;
  readonly fieldErrors: FieldErrors;

  constructor(init: ApiErrorInit) {
    super(init.message, init.cause === undefined ? undefined : { cause: init.cause });
    this.name = 'ApiError';
    this.kind = init.kind;
    this.status = init.status ?? null;
    this.errorCode = init.errorCode ?? null;
    this.fieldErrors = init.fieldErrors ?? {};
  }

  /** True for an HTTP error with this status (and `error_code`, when given). */
  is(status: number, errorCode?: string): boolean {
    return (
      this.kind === 'http' &&
      this.status === status &&
      (errorCode === undefined || this.errorCode === errorCode)
    );
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
