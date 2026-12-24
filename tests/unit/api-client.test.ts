// Lives outside src/core because it drives the client through the shared MSW server (src/fake).
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { server } from '@/fake/node';
import { decimalSchema } from '@/core/money';
import { BearerTransport } from '@/core/api/auth-transport';
import { createApiClient } from '@/core/api/client';
import { ApiError } from '@/core/api/errors';

// Same origin as jsdom, so the XHR needs no CORS preflight.
const BASE = `${window.location.origin}/api/v1`;

function setup(retryDelaysMs: readonly number[] = [0, 0]) {
  const transport = new BearerTransport();
  const onUnauthorized = vi.fn();
  const client = createApiClient({ baseURL: BASE, transport, onUnauthorized, retryDelaysMs });
  return { client, transport, onUnauthorized };
}

const okBody = (data: unknown) => ({ success: true, code: 200, message: 'تم.', data });
const failBody = (code: number, errorCode: string, message: string, errors?: Record<string, string[]>) => ({
  success: false,
  code,
  message,
  data: { error_code: errorCode, ...(errors ? { errors } : {}) },
});

async function caught(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error('expected an ApiError');
}

describe('createApiClient', () => {
  it('parses the envelope and the data schema, keeping money exact', async () => {
    server.use(
      http.get(`${BASE}/thing`, () =>
        HttpResponse.text('{"success":true,"code":200,"message":"ok","data":{"total":1903.0800000000001}}', {
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );
    const { client } = setup();
    const data = await client.get('/thing', { schema: z.object({ total: decimalSchema }) });
    expect(String(data.total)).toBe('1903.0800000000001');
  });

  it('sends Accept, Accept-Language and the bearer token; an explicit token wins', async () => {
    const seen: (string | null)[][] = [];
    server.use(
      http.post(`${BASE}/echo`, ({ request }) => {
        seen.push([
          request.headers.get('Accept'),
          request.headers.get('Accept-Language'),
          request.headers.get('Authorization'),
        ]);
        return HttpResponse.json(okBody(null));
      }),
    );
    const { client, transport } = setup();
    transport.startSession('stored');
    await client.post('/echo', { schema: z.null() });
    await client.post('/echo', { schema: z.null(), token: 'explicit' });
    expect(seen[0]).toEqual(['application/json', 'ar', 'Bearer stored']);
    expect(seen[1]?.[2]).toBe('Bearer explicit');
  });

  it('postWithMessage returns the data and the server message', async () => {
    server.use(http.post(`${BASE}/save`, () => HttpResponse.json({ ...okBody(1), message: 'تم الحفظ.' })));
    const { client } = setup();
    await expect(client.postWithMessage('/save', { schema: z.unknown() })).resolves.toEqual({
      data: expect.anything() as unknown,
      message: 'تم الحفظ.',
    });
  });

  it('turns an error envelope into an http ApiError with field errors', async () => {
    server.use(
      http.post(`${BASE}/form`, () =>
        HttpResponse.json(failBody(422, 'validation_error', 'البيانات غير صالحة.', { email: ['مطلوب.'] }), {
          status: 422,
        }),
      ),
    );
    const { client, onUnauthorized } = setup();
    const error = await caught(client.post('/form', { schema: z.null() }));
    expect(error.kind).toBe('http');
    expect(error.is(422, 'validation_error')).toBe(true);
    expect(error.is(422, 'other')).toBe(false);
    expect(error.message).toBe('البيانات غير صالحة.');
    expect(error.fieldErrors).toEqual({ email: ['مطلوب.'] });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('reports invalid JSON, a wrong envelope and a wrong data shape as invalid_response', async () => {
    server.use(
      http.get(`${BASE}/html`, () => HttpResponse.text('<html>', { status: 200 })),
      http.get(`${BASE}/envelope`, () => HttpResponse.json({ ok: true })),
      http.get(`${BASE}/shape`, () => HttpResponse.json(okBody({ id: 'x' }))),
      http.get(`${BASE}/bad-error`, () => HttpResponse.json({ nope: 1 }, { status: 400 })),
    );
    const { client } = setup();
    const schema = z.object({ id: z.string().min(2) });
    for (const path of ['/html', '/envelope', '/shape', '/bad-error']) {
      const error = await caught(client.get(path, { schema }));
      expect(error.kind, path).toBe('invalid_response');
    }
  });

  it('logs the path of each field that broke the schema, never its value', async () => {
    server.use(
      http.get(`${BASE}/products`, () =>
        HttpResponse.json(
          okBody({
            items: [
              { name: 'شاش', manufacturer: 'سري-123' },
              { name: 'قطن', manufacturer: null },
            ],
          }),
        ),
      ),
    );
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { client } = setup();
    const schema = z.object({ items: z.array(z.object({ name: z.string(), manufacturer: z.string() })) });
    const error = await caught(client.get('/products', { schema, params: { search: 'سري-123' } }));
    expect(error.kind).toBe('invalid_response');
    expect(warn).toHaveBeenCalledTimes(1);
    const line = String(warn.mock.calls[0]?.[0]);
    expect(line).toBe('API: unexpected response for GET /products: items.1.manufacturer (invalid_type)');
    expect(line).not.toContain('سري-123');
    warn.mockRestore();
  });

  it('retries a GET on 5xx at most twice', async () => {
    let calls = 0;
    server.use(
      http.get(`${BASE}/flaky`, () => {
        calls += 1;
        return calls < 3
          ? HttpResponse.json(failBody(503, 'unavailable', 'الخادم مشغول.'), { status: 503 })
          : HttpResponse.json(okBody(1));
      }),
    );
    const { client } = setup();
    await expect(client.get('/flaky', { schema: z.unknown() })).resolves.toBeDefined();
    expect(calls).toBe(3);
  });

  it('gives up after two GET retries and reports the last 5xx', async () => {
    let calls = 0;
    server.use(
      http.get(`${BASE}/down`, () => {
        calls += 1;
        return HttpResponse.json(failBody(500, 'server_error', 'خطأ في الخادم.'), { status: 500 });
      }),
    );
    const { client } = setup();
    const error = await caught(client.get('/down', { schema: z.unknown() }));
    expect(error.is(500, 'server_error')).toBe(true);
    expect(calls).toBe(3);
  });

  it('retries a GET on network errors, then reports kind network', async () => {
    let calls = 0;
    server.use(
      http.get(`${BASE}/offline`, () => {
        calls += 1;
        return HttpResponse.error();
      }),
    );
    const { client } = setup();
    const error = await caught(client.get('/offline', { schema: z.unknown() }));
    expect(error.kind).toBe('network');
    expect(calls).toBe(3);
  });

  it.each(['post', 'put', 'delete'] as const)('never retries %s', async (method) => {
    let calls = 0;
    server.use(
      http[method](`${BASE}/write`, () => {
        calls += 1;
        return HttpResponse.json(failBody(503, 'unavailable', 'الخادم مشغول.'), { status: 503 });
      }),
    );
    const { client } = setup();
    const error = await caught(client[method]('/write', { schema: z.unknown() }));
    expect(error.status).toBe(503);
    expect(calls).toBe(1);
  });

  it('never retries a PATCH and returns its message', async () => {
    let calls = 0;
    server.use(
      http.patch(`${BASE}/write`, () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json(failBody(503, 'unavailable', 'الخادم مشغول.'), { status: 503 })
          : HttpResponse.json({ ...okBody(1), message: 'تم التعديل.' });
      }),
    );
    const { client } = setup();
    expect((await caught(client.patchWithMessage('/write', { schema: z.unknown() }))).status).toBe(503);
    expect(calls).toBe(1);
    await expect(client.patchWithMessage('/write', { schema: z.unknown() })).resolves.toMatchObject({
      message: 'تم التعديل.',
    });
  });

  it('never retries a write after a network error', async () => {
    let calls = 0;
    server.use(
      http.post(`${BASE}/write`, () => {
        calls += 1;
        return HttpResponse.error();
      }),
    );
    const { client } = setup();
    expect((await caught(client.post('/write', { schema: z.unknown() }))).kind).toBe('network');
    expect(calls).toBe(1);
  });

  it('on 401 clears the session and calls onUnauthorized', async () => {
    server.use(
      http.get(`${BASE}/me`, () =>
        HttpResponse.json(failBody(401, 'unauthenticated', 'انتهت الجلسة.'), { status: 401 }),
      ),
    );
    const { client, transport, onUnauthorized } = setup();
    transport.startSession('t');
    const error = await caught(client.get('/me', { schema: z.unknown() }));
    expect(error.is(401)).toBe(true);
    expect(transport.hasSession()).toBe(false);
    expect(onUnauthorized).toHaveBeenCalledOnce();
    expect(onUnauthorized).toHaveBeenCalledWith('unauthenticated');
  });

  it('ends the session on a 403 account_disabled, but not on any other 403 (v14)', async () => {
    server.use(
      http.get(`${BASE}/me`, () =>
        HttpResponse.json(failBody(403, 'account_disabled', 'هذا الحساب موقوف، راجع المدير.'), {
          status: 403,
        }),
      ),
      http.get(`${BASE}/users`, () =>
        HttpResponse.json(failBody(403, 'forbidden', 'ليس لديك صلاحية لتنفيذ هذا الإجراء.'), { status: 403 }),
      ),
    );
    const { client, transport, onUnauthorized } = setup();
    transport.startSession('t');
    const forbidden = await caught(client.get('/users', { schema: z.unknown() }));
    expect(forbidden.is(403, 'forbidden')).toBe(true);
    expect(transport.hasSession()).toBe(true);
    expect(onUnauthorized).not.toHaveBeenCalled();

    const disabled = await caught(client.get('/me', { schema: z.unknown() }));
    expect(disabled.is(403, 'account_disabled')).toBe(true);
    expect(disabled.message).toBe('هذا الحساب موقوف، راجع المدير.');
    expect(transport.hasSession()).toBe(false);
    expect(onUnauthorized).toHaveBeenCalledWith('account_disabled');
  });

  it('leaves the session alone on a 401 when the caller handles it', async () => {
    server.use(
      http.post(`${BASE}/login`, () =>
        HttpResponse.json(failBody(401, 'invalid_credentials', 'بيانات الدخول غير صحيحة.'), { status: 401 }),
      ),
    );
    const { client, transport, onUnauthorized } = setup();
    transport.startSession('t');
    const error = await caught(client.post('/login', { schema: z.unknown(), skipUnauthorizedHandler: true }));
    expect(error.is(401, 'invalid_credentials')).toBe(true);
    expect(transport.hasSession()).toBe(true);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('passes an abort through without retrying', async () => {
    let calls = 0;
    server.use(
      http.get(`${BASE}/slow`, async () => {
        calls += 1;
        await new Promise((resolve) => setTimeout(resolve, 200));
        return HttpResponse.json(okBody(1));
      }),
    );
    const { client } = setup();
    const controller = new AbortController();
    const promise = client.get('/slow', { schema: z.unknown(), signal: controller.signal });
    controller.abort();
    await expect(promise).rejects.not.toBeInstanceOf(ApiError);
    expect(calls).toBeLessThanOrEqual(1);
  });

  it('waits between GET retries with the given delays', async () => {
    const times: number[] = [];
    server.use(
      http.get(`${BASE}/wait`, () => {
        times.push(performance.now());
        return times.length === 1
          ? HttpResponse.json(failBody(502, 'bad_gateway', 'خطأ.'), { status: 502 })
          : HttpResponse.json(okBody(1));
      }),
    );
    const { client } = setup([80]);
    await client.get('/wait', { schema: z.unknown() });
    expect(times).toHaveLength(2);
    expect((times[1] ?? 0) - (times[0] ?? 0)).toBeGreaterThanOrEqual(75);
  });
});
