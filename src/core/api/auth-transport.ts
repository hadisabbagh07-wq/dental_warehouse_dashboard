import type { InternalAxiosRequestConfig } from 'axios';

/**
 * How requests are authenticated (ADR-0003). `bearer` ships now; `cookie` (Sanctum SPA) is ready
 * for when the dashboard and the API share a domain (BF-24).
 */
export interface AuthTransport {
  readonly mode: 'bearer' | 'cookie';
  /** True when a session may exist and should be checked with `GET /auth/me`. */
  hasSession(): boolean;
  /** Called after a successful super-admin login. */
  startSession(token: string): void;
  /** Forgets the session (logout, 401, rejected role). */
  clear(): void;
  /** Adds credentials to an outgoing request. An explicit `Authorization` header is kept. */
  applyTo(config: InternalAxiosRequestConfig): void;
}

/** sessionStorage key. Never localStorage (CLAUDE.md, Auth). */
export const SESSION_KEY = 'dw.session';

/** Storage that never throws (private mode, disabled storage): memory still works. */
function safeStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/** Bearer token in memory + sessionStorage (per tab). Never logged, never in URLs. */
export class BearerTransport implements AuthTransport {
  readonly mode = 'bearer' as const;
  #token: string | null;

  constructor() {
    this.#token = safeStorage()?.getItem(SESSION_KEY) ?? null;
  }

  hasSession(): boolean {
    return this.#token !== null;
  }

  startSession(token: string): void {
    this.#token = token;
    try {
      safeStorage()?.setItem(SESSION_KEY, token);
    } catch {
      // Storage full or blocked: the session lives in memory for this page only.
    }
  }

  clear(): void {
    this.#token = null;
    try {
      safeStorage()?.removeItem(SESSION_KEY);
    } catch {
      // Nothing to remove.
    }
  }

  applyTo(config: InternalAxiosRequestConfig): void {
    if (this.#token !== null && !config.headers.has('Authorization')) {
      config.headers.set('Authorization', `Bearer ${this.#token}`);
    }
  }
}

/** Sanctum SPA cookie session: the browser holds the httpOnly cookie; we only keep a "maybe signed in" flag. */
export class CookieTransport implements AuthTransport {
  readonly mode = 'cookie' as const;

  hasSession(): boolean {
    return safeStorage()?.getItem(SESSION_KEY) === 'cookie';
  }

  startSession(): void {
    try {
      safeStorage()?.setItem(SESSION_KEY, 'cookie');
    } catch {
      // The cookie still works; restore just won't be attempted after a reload.
    }
  }

  clear(): void {
    try {
      safeStorage()?.removeItem(SESSION_KEY);
    } catch {
      // Nothing to remove.
    }
  }

  applyTo(config: InternalAxiosRequestConfig): void {
    config.withCredentials = true;
    config.withXSRFToken = true;
  }
}

export function createAuthTransport(mode: 'bearer' | 'cookie'): AuthTransport {
  return mode === 'bearer' ? new BearerTransport() : new CookieTransport();
}
