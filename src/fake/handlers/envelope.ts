import { HttpResponse } from 'msw';
import { stringifyWithRawNumbers } from '../money';

/** Every fake response uses the real envelope (docs/api_contract.md). Paths match any base URL. */
export const API = '*';

/** Success envelope. Money built with `raw()` is written as bare JSON numbers, like the real API. */
export function ok(data: unknown, message = 'تم جلب البيانات بنجاح.', status = 200) {
  return new HttpResponse(stringifyWithRawNumbers({ success: true, code: status, message, data }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function fail(status: number, errorCode: string, message: string, errors?: Record<string, string[]>) {
  return HttpResponse.json(
    { success: false, code: status, message, data: { error_code: errorCode, ...(errors ? { errors } : {}) } },
    { status },
  );
}

export function bearerToken(request: Request): string | null {
  const header = request.headers.get('Authorization');
  return header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : null;
}
