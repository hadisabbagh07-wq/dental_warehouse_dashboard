import { SIMULATE_REAL_API_KEY } from '@/app/capabilities';

/**
 * Whether the fake answers with fields that are new in backend v15 (debt-aging `share_percent`,
 * dashboard `exchange_rate.change_30d`). Railway doesn't serve v15 yet (27 Dec), so while the fake
 * simulates the real API it leaves them out, as the real server does today.
 */
export function servesV15(): boolean {
  try {
    return globalThis.sessionStorage.getItem(SIMULATE_REAL_API_KEY) !== '1';
  } catch {
    return true;
  }
}
