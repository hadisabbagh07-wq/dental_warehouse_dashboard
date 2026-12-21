import type { CurrentRate, ExchangeRate, SetRateRequest } from '../api/schemas';

export interface SetRateResult {
  rate: ExchangeRate;
  /** The server's Arabic message (explains that prices were repriced). */
  message: string;
}

export interface ExchangeRatesRepo {
  current(signal?: AbortSignal): Promise<CurrentRate>;
  set(request: SetRateRequest): Promise<SetRateResult>;
  /**
   * Rates newest first, back to the first one set before `since` (the rate in effect then).
   * No date filter exists (BF-08), so this pages through `GET /exchange-rates`, at most 3 pages.
   */
  history(since: Date, signal?: AbortSignal): Promise<ExchangeRate[]>;
}
