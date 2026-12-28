import { afterEach, describe, expect, it, vi } from 'vitest';

async function load(useFakeData: boolean) {
  vi.resetModules();
  vi.doMock('./env', () => ({ env: { useFakeData } }));
  return import('./capabilities');
}

afterEach(() => {
  vi.doUnmock('./env');
  window.sessionStorage.clear();
});

/** Served by Railway since v15 (28 Dec): on everywhere. */
const V15 = ['needsCompletion', 'allDebtsFilter', 'units'];
const fakeOnly = (caps: Record<string, boolean>) =>
  Object.entries(caps).filter(([name]) => !V15.includes(name));

describe('capabilities', () => {
  it('turns every fake-only feature off on the real API, and keeps the v15 ones on', async () => {
    const { capabilities } = await load(false);
    expect(fakeOnly(capabilities).every(([, on]) => !on)).toBe(true);
    expect(V15.map((name) => capabilities[name as keyof typeof capabilities])).toEqual([true, true, true]);
  });

  it('turns them on with the fake API', async () => {
    const { capabilities } = await load(true);
    expect(Object.values(capabilities).every(Boolean)).toBe(true);
  });

  it('can make the fake API behave like the real one (to see the unavailable states)', async () => {
    window.sessionStorage.setItem('dw:simulate-real-api', '1');
    const { capabilities, SIMULATE_REAL_API_KEY } = await load(true);
    expect(SIMULATE_REAL_API_KEY).toBe('dw:simulate-real-api');
    expect(fakeOnly(capabilities).every(([, on]) => !on)).toBe(true);
  });
});
