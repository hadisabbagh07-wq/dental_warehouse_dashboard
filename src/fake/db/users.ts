/**
 * Fake users (dev, e2e and tests only). Shapes follow the Postman samples. All passwords are the
 * fake value "password". Scenario: `slow@example.com` never gets an answer (loading screenshots).
 */
export interface FakeUser {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: string;
  role_label: string;
  is_active: boolean;
}

export const FAKE_PASSWORD = 'password';
export const SLOW_LOGIN_EMAIL = 'slow@example.com';
/** Laravel throttles login to 5 attempts a minute. */
export const LOGIN_ATTEMPTS_PER_MINUTE = 5;

export const fakeUsers: readonly FakeUser[] = [
  {
    id: 1,
    name: 'المدير العام',
    email: 'superadmin@example.com',
    phone: '0933000001',
    role: 'super_admin',
    role_label: 'سوبر أدمن',
    is_active: true,
  },
  {
    id: 2,
    name: 'ريم (الريسبشن)',
    email: 'admin@example.com',
    phone: '0933000002',
    role: 'admin',
    role_label: 'أدمن (ريسبشن)',
    is_active: true,
  },
  {
    id: 3,
    name: 'سامر (وركر)',
    email: 'field@example.com',
    phone: '0933000003',
    role: 'worker',
    role_label: 'وركر (بائع)',
    is_active: true,
  },
  {
    id: 4,
    name: 'لين (وركر)',
    email: 'worker2@example.com',
    phone: '0933000004',
    role: 'worker',
    role_label: 'وركر (بائع)',
    is_active: true,
  },
];

const state = { loginAttempts: 0, revoked: new Set<string>() };

export const authDb = {
  findByEmail: (email: string) => fakeUsers.find((u) => u.email === email.trim().toLowerCase()),
  /** Tokens embed the user id so a page reload (fresh memory) still restores the session. */
  issueToken: (user: FakeUser) => `fake|${String(user.id)}|${Math.random().toString(36).slice(2)}`,
  userForToken(token: string | null): FakeUser | undefined {
    if (token === null || state.revoked.has(token)) return undefined;
    const match = /^fake\|(\d+)\|/.exec(token);
    return match ? fakeUsers.find((u) => String(u.id) === match[1]) : undefined;
  },
  revoke: (token: string) => state.revoked.add(token),
  /** Counts failed logins; true once the limit is reached. */
  failedAttempt(): boolean {
    state.loginAttempts += 1;
    return state.loginAttempts > LOGIN_ATTEMPTS_PER_MINUTE;
  },
  isThrottled: () => state.loginAttempts >= LOGIN_ATTEMPTS_PER_MINUTE,
  reset() {
    state.loginAttempts = 0;
    state.revoked.clear();
  },
};
