/**
 * Fake users (dev, e2e and tests only). Shapes follow the Postman samples. All passwords are the
 * fake value "password". Scenarios: `slow@example.com` never gets an answer (loading screenshots); `unreachable@example.com`
 * fails like an unreachable server.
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
/** Scenario: the request gets no answer at all, as when the server is down or CORS blocks it. */
export const UNREACHABLE_LOGIN_EMAIL = 'unreachable@example.com';
/** Laravel throttles login to 5 attempts a minute. */
export const LOGIN_ATTEMPTS_PER_MINUTE = 5;

const SEED: readonly FakeUser[] = [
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

/** The users table (mutable: the users page adds and edits users). `reset()` restores the seed. */
export const fakeUsers: FakeUser[] = SEED.map((user) => ({ ...user }));

export const ROLE_LABEL: Readonly<Record<string, string>> = {
  super_admin: 'سوبر أدمن',
  admin: 'أدمن (ريسبشن)',
  worker: 'وركر (بائع)',
};

const state = {
  loginAttempts: 0,
  revoked: new Set<string>(),
  /** Passwords set by the super admin (BF-20); everyone else uses FAKE_PASSWORD. */
  passwords: new Map<number, string>(),
  /** Bumped when a user's password is reset (v14): their older tokens stop working. */
  generation: new Map<number, number>(),
};

const generationOf = (id: number) => state.generation.get(id) ?? 0;
/** The user id and token generation inside a fake token, or undefined. */
function tokenUser(token: string): FakeUser | undefined {
  // `fake|<id>|<generation>|<random>`; a token without a generation (tests) counts as 0.
  const match = /^fake\|(\d+)\|(?:(\d+)\|)?/.exec(token);
  const user = match ? fakeUsers.find((u) => String(u.id) === match[1]) : undefined;
  return user && (match?.[2] ?? '0') === String(generationOf(user.id)) ? user : undefined;
}

export const usersDb = {
  all: () => fakeUsers,
  find: (id: number) => fakeUsers.find((user) => user.id === id),
  create(user: Omit<FakeUser, 'id'>, password: string): FakeUser {
    const created = { id: Math.max(0, ...fakeUsers.map((row) => row.id)) + 1, ...user };
    fakeUsers.push(created);
    state.passwords.set(created.id, password);
    return created;
  },
  /** v14: a new password signs the user out on every device. */
  setPassword(id: number, password: string) {
    state.passwords.set(id, password);
    state.generation.set(id, generationOf(id) + 1);
  },
  passwordOf: (user: FakeUser) => state.passwords.get(user.id) ?? FAKE_PASSWORD,
};

export const authDb = {
  findByEmail: (email: string) => fakeUsers.find((u) => u.email === email.trim().toLowerCase()),
  /** Tokens embed the user id so a page reload (fresh memory) still restores the session. */
  issueToken: (user: FakeUser) =>
    `fake|${String(user.id)}|${String(generationOf(user.id))}|${Math.random().toString(36).slice(2)}`,
  userForToken(token: string | null): FakeUser | undefined {
    if (token === null || state.revoked.has(token)) return undefined;
    const user = tokenUser(token);
    // A deactivated user's tokens no longer work (v14: 403 account_disabled, see disabledForToken).
    return user?.is_active ? user : undefined;
  },
  /** v14: a token of a deactivated account (not revoked) answers 403 `account_disabled`. */
  disabledForToken(token: string | null): boolean {
    if (token === null || state.revoked.has(token)) return false;
    const user = tokenUser(token);
    return user !== undefined && !user.is_active;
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
    state.passwords.clear();
    state.generation.clear();
    fakeUsers.splice(0, fakeUsers.length, ...SEED.map((user) => ({ ...user })));
  },
};
