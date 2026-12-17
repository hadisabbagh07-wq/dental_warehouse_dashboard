import { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BearerTransport, CookieTransport, SESSION_KEY, createAuthTransport } from './auth-transport';

const config = (headers: Record<string, string> = {}) =>
  ({ headers: new AxiosHeaders(headers) }) as InternalAxiosRequestConfig;

afterEach(() => {
  // eslint-disable-next-line no-restricted-properties -- asserts that nothing is ever stored there
  window.localStorage.clear();
});

describe('BearerTransport', () => {
  it('keeps the token in memory and sessionStorage, never localStorage', () => {
    const transport = new BearerTransport();
    expect(transport.hasSession()).toBe(false);
    transport.startSession('secret');
    expect(transport.hasSession()).toBe(true);
    expect(window.sessionStorage.getItem(SESSION_KEY)).toBe('secret');
    // eslint-disable-next-line no-restricted-properties -- asserts that nothing is ever stored there
    expect(window.localStorage.length).toBe(0);
  });

  it('restores the token after a reload (new instance) and forgets it on clear', () => {
    new BearerTransport().startSession('secret');
    const restored = new BearerTransport();
    expect(restored.hasSession()).toBe(true);
    restored.clear();
    expect(restored.hasSession()).toBe(false);
    expect(window.sessionStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('adds the Authorization header, but keeps an explicit one', () => {
    const transport = new BearerTransport();
    const none = config();
    transport.applyTo(none);
    expect(none.headers.has('Authorization')).toBe(false);

    transport.startSession('secret');
    const plain = config();
    transport.applyTo(plain);
    expect(plain.headers.get('Authorization')).toBe('Bearer secret');

    const explicit = config({ Authorization: 'Bearer other' });
    transport.applyTo(explicit);
    expect(explicit.headers.get('Authorization')).toBe('Bearer other');
  });

  it('still works in memory when sessionStorage throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const transport = new BearerTransport();
    transport.startSession('secret');
    expect(transport.hasSession()).toBe(true);
    transport.clear();
    expect(transport.hasSession()).toBe(false);
  });
});

describe('CookieTransport', () => {
  it('only keeps a flag and sends credentials with XSRF', () => {
    const transport = new CookieTransport();
    expect(transport.hasSession()).toBe(false);
    transport.startSession();
    expect(transport.hasSession()).toBe(true);
    expect(window.sessionStorage.getItem(SESSION_KEY)).toBe('cookie');
    const request = config();
    transport.applyTo(request);
    expect(request.withCredentials).toBe(true);
    expect(request.withXSRFToken).toBe(true);
    expect(request.headers.has('Authorization')).toBe(false);
    transport.clear();
    expect(transport.hasSession()).toBe(false);
  });

  it('survives storage errors', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const transport = new CookieTransport();
    expect(() => {
      transport.startSession();
      transport.clear();
    }).not.toThrow();
  });
});

describe('createAuthTransport', () => {
  it('picks the transport for VITE_AUTH_MODE', () => {
    expect(createAuthTransport('bearer').mode).toBe('bearer');
    expect(createAuthTransport('cookie').mode).toBe('cookie');
  });
});
