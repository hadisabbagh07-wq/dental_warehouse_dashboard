import { describe, expect, it } from 'vitest';

// tests/setup.ts starts MSW 3 with `onUnhandledFrame: 'error'` (v3's name for v2's
// `onUnhandledRequest`). An unhandled request must fail because of MSW, not reach the network.
describe('fake API test setup', () => {
  it('fails a request that no handler answers, by MSW', async () => {
    const error: unknown = await fetch('https://api.example.test/not-handled').then(
      () => null,
      (reason: unknown) => reason,
    );
    expect(error).toBeInstanceOf(TypeError);
    expect(String((error as TypeError).cause)).toContain(
      '"error" strategy for the "onUnhandledFrame" option',
    );
  });
});
