import axios, { type AxiosRequestConfig, type AxiosResponse, type Method } from 'axios';
import { z } from 'zod';
import { ar } from '@/core/i18n/ar';
import type { AuthTransport } from './auth-transport';
import { errorEnvelopeSchema, successEnvelopeSchema } from './envelope';
import { ApiError } from './errors';
import { parseJsonExact } from './exact-json';
import { invalidResponseLog } from './invalid-response';

/** Why the server ended the session. */
export type SessionEndReason = 'unauthenticated' | 'account_disabled';

export interface ApiClientOptions {
  /** `VITE_API_BASE_URL`; never hardcoded. */
  baseURL: string;
  transport: AuthTransport;
  /**
   * Called on any 401, and on a 403 `account_disabled` (v14), except for requests that opt out.
   * The session is already cleared.
   */
  onUnauthorized: (reason: SessionEndReason) => void;
  /** Waits before each GET retry; its length is the retry count (max 2, CLAUDE.md). */
  retryDelaysMs?: readonly number[];
  timeoutMs?: number;
}

export interface RequestOptions<T extends z.ZodType> {
  /** Schema of `data` in a success envelope. */
  schema: T;
  params?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  signal?: AbortSignal;
  /** Bearer token for this request only (e.g. logging out a rejected login). */
  token?: string;
  /** The login form handles its own 401 (`invalid_credentials`) and 403 (`account_disabled`). */
  skipUnauthorizedHandler?: boolean;
}

/** A success response's data together with the server's Arabic message (for success toasts). */
export interface WithMessage<T> {
  data: T;
  message: string;
}

export interface ApiClient {
  get<T extends z.ZodType>(path: string, options: RequestOptions<T>): Promise<z.output<T>>;
  /** Like `post`, but also returns the server's `message`. */
  postWithMessage<T extends z.ZodType>(
    path: string,
    options: RequestOptions<T>,
  ): Promise<WithMessage<z.output<T>>>;
  post<T extends z.ZodType>(path: string, options: RequestOptions<T>): Promise<z.output<T>>;
  /** Like `put`, but also returns the server's `message`. */
  putWithMessage<T extends z.ZodType>(
    path: string,
    options: RequestOptions<T>,
  ): Promise<WithMessage<z.output<T>>>;
  /** `PATCH`, returning the server's `message` too. Never retried. */
  patchWithMessage<T extends z.ZodType>(
    path: string,
    options: RequestOptions<T>,
  ): Promise<WithMessage<z.output<T>>>;
  /** Like `delete`, but also returns the server's `message`. */
  deleteWithMessage<T extends z.ZodType>(
    path: string,
    options: RequestOptions<T>,
  ): Promise<WithMessage<z.output<T>>>;
  /** `GET` of a file (v16 Excel export): the bytes on success, the usual `ApiError` otherwise. */
  download(path: string, options?: { signal?: AbortSignal }): Promise<Blob>;
  put<T extends z.ZodType>(path: string, options: RequestOptions<T>): Promise<z.output<T>>;
  delete<T extends z.ZodType>(path: string, options: RequestOptions<T>): Promise<z.output<T>>;
}

const DEFAULT_RETRY_DELAYS_MS = [500, 1500] as const;

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (ms <= 0) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(signal.reason as Error);
      },
      { once: true },
    );
  });
}

function invalidResponse(status: number | null, cause?: unknown): ApiError {
  return new ApiError({ kind: 'invalid_response', status, message: ar.api.invalidResponse, cause });
}

/** Logs which fields broke the schema (paths only), so a parse failure can be traced on the real API. */
function logInvalid(response: AxiosResponse<string>, error: z.ZodError): void {
  // eslint-disable-next-line no-console -- the one diagnostic for unexpected responses; paths only, no values
  console.warn(invalidResponseLog(response.config.method, response.config.url, error));
}

function parseBody(response: AxiosResponse<string>): unknown {
  return parseJsonExact(typeof response.data === 'string' ? response.data : '');
}

/**
 * The one HTTP client (CLAUDE.md, API rules): exact-decimal JSON, envelope + zod on every response,
 * `ApiError` for every failure, 401 → session cleared, GET-only retry on network errors and 5xx.
 */
export function createApiClient(options: ApiClientOptions): ApiClient {
  const { transport, onUnauthorized } = options;
  const retryDelays = options.retryDelaysMs ?? DEFAULT_RETRY_DELAYS_MS;

  const http = axios.create({
    baseURL: options.baseURL,
    timeout: options.timeoutMs ?? 15_000,
    headers: { Accept: 'application/json', 'Accept-Language': 'ar' },
    // Raw text in, exact parsing by us: numbers must never pass through JSON.parse's floats.
    responseType: 'text',
    transformResponse: [(data: unknown) => data],
    validateStatus: () => true,
  });
  http.interceptors.request.use((config) => {
    transport.applyTo(config);
    return config;
  });

  function toResult<T extends z.ZodType>(
    response: AxiosResponse<string>,
    request: RequestOptions<T>,
  ): WithMessage<z.output<T>> {
    let body: unknown;
    try {
      body = parseBody(response);
    } catch (error) {
      throw invalidResponse(response.status, error);
    }

    if (response.status >= 200 && response.status < 300) {
      const envelope = successEnvelopeSchema.safeParse(body);
      if (!envelope.success) {
        logInvalid(response, envelope.error);
        throw invalidResponse(response.status, envelope.error);
      }
      const data = request.schema.safeParse(envelope.data.data);
      if (!data.success) {
        logInvalid(response, data.error);
        throw invalidResponse(response.status, data.error);
      }
      return { data: data.data, message: envelope.data.message };
    }

    const parsed = errorEnvelopeSchema.safeParse(body);
    const disabled = response.status === 403 && parsed.data?.data?.error_code === 'account_disabled';
    if ((response.status === 401 || disabled) && request.skipUnauthorizedHandler !== true) {
      transport.clear();
      onUnauthorized(disabled ? 'account_disabled' : 'unauthenticated');
    }
    if (!parsed.success) logInvalid(response, parsed.error);
    if (!parsed.success || parsed.data.data === null) throw invalidResponse(response.status, parsed.error);
    throw new ApiError({
      kind: 'http',
      status: response.status,
      errorCode: parsed.data.data.error_code,
      message: parsed.data.message,
      fieldErrors: parsed.data.data.errors ?? {},
    });
  }

  /** Sends the request; retries GETs only. Network failures become an `ApiError`. */
  async function send<Body>(
    method: Method,
    path: string,
    request: Omit<RequestOptions<z.ZodType>, 'schema'>,
    config: Pick<AxiosRequestConfig, 'responseType' | 'timeout'> = {},
  ): Promise<AxiosResponse<Body>> {
    // Never auto-retry writes: there is no Idempotency-Key yet (handoff "Also open": Idempotency-Key).
    const maxRetries = method === 'GET' ? retryDelays.length : 0;
    for (let attempt = 0; ; attempt += 1) {
      let response: AxiosResponse<Body>;
      try {
        response = await http.request<Body>({
          ...config,
          method,
          url: path,
          params: request.params,
          data: request.body,
          ...(request.signal === undefined ? {} : { signal: request.signal }),
          ...(request.token === undefined ? {} : { headers: { Authorization: `Bearer ${request.token}` } }),
        });
      } catch (error) {
        if (axios.isCancel(error)) throw error;
        if (attempt < maxRetries) {
          await sleep(retryDelays[attempt] ?? 0, request.signal);
          continue;
        }
        throw new ApiError({ kind: 'network', message: ar.api.network, cause: error });
      }
      if (response.status >= 500 && attempt < maxRetries) {
        await sleep(retryDelays[attempt] ?? 0, request.signal);
        continue;
      }
      return response;
    }
  }

  async function request<T extends z.ZodType>(
    method: Method,
    path: string,
    request: RequestOptions<T>,
  ): Promise<WithMessage<z.output<T>>> {
    return toResult(await send<string>(method, path, request), request);
  }

  async function download(path: string, options: { signal?: AbortSignal } = {}): Promise<Blob> {
    const response = await send<Blob>('GET', path, options, { responseType: 'blob', timeout: 60_000 });
    const isFile = response.status >= 200 && response.status < 300 && !response.data.type.includes('json');
    if (isFile) return response.data;
    // Errors keep the JSON envelope: read it as text, then handle it like any other answer.
    toResult({ ...response, data: await response.data.text() }, { schema: z.never() });
    throw invalidResponse(response.status);
  }

  return {
    get: async (path, o) => (await request('GET', path, o)).data,
    post: async (path, o) => (await request('POST', path, o)).data,
    postWithMessage: (path, o) => request('POST', path, o),
    download,
    put: async (path, o) => (await request('PUT', path, o)).data,
    putWithMessage: (path, o) => request('PUT', path, o),
    deleteWithMessage: (path, o) => request('DELETE', path, o),
    patchWithMessage: (path, o) => request('PATCH', path, o),
    delete: async (path, o) => (await request('DELETE', path, o)).data,
  };
}
