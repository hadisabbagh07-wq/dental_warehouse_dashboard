/** Fake exchange-rate history (dev, e2e and tests). New Syrian pound (~133 per USD); the last entry is FAKE_RATE. */
export interface FakeExchangeRate {
  id: number;
  usd_to_syp: string;
  set_by: { id: number; name: string };
  created_at: string;
}

const SUPER_ADMIN = { id: 1, name: 'المدير العام' };
const RAMI = { id: 4, name: 'رامي' };

const seed: readonly FakeExchangeRate[] = [
  { id: 1, usd_to_syp: '127', set_by: SUPER_ADMIN, created_at: '2026-11-16T08:00:00+00:00' },
  { id: 2, usd_to_syp: '128', set_by: SUPER_ADMIN, created_at: '2026-11-19T08:10:00+00:00' },
  { id: 3, usd_to_syp: '129', set_by: RAMI, created_at: '2026-11-21T09:30:00+00:00' },
  { id: 4, usd_to_syp: '130', set_by: SUPER_ADMIN, created_at: '2026-11-24T07:45:00+00:00' },
  { id: 5, usd_to_syp: '131', set_by: RAMI, created_at: '2026-11-26T10:05:00+00:00' },
  { id: 6, usd_to_syp: '132', set_by: SUPER_ADMIN, created_at: '2026-12-03T08:20:00+00:00' },
  { id: 7, usd_to_syp: '133', set_by: SUPER_ADMIN, created_at: '2026-12-10T08:00:00+00:00' },
];

const state = { rates: [...seed] };

export const exchangeRatesDb = {
  /** Newest first, like the API. */
  list: (): FakeExchangeRate[] => [...state.rates].reverse(),
  /** The rate in effect at a moment (the latest set at or before it), or null. */
  at(timestamp: string): FakeExchangeRate | null {
    const t = Date.parse(timestamp);
    return [...state.rates].reverse().find((r) => Date.parse(r.created_at) <= t) ?? null;
  },
  current(): FakeExchangeRate {
    const latest = state.rates.at(-1);
    if (!latest) throw new Error('fake: no exchange rate');
    return latest;
  },
  add(usdToSyp: string, setBy: { id: number; name: string }, now: Date): FakeExchangeRate {
    const rate: FakeExchangeRate = {
      id: state.rates.length + 1,
      usd_to_syp: usdToSyp,
      set_by: setBy,
      created_at: now.toISOString().replace(/\.\d{3}Z$/, '+00:00'),
    };
    state.rates.push(rate);
    return rate;
  },
  reset() {
    state.rates = [...seed];
  },
};
