import type { CurrentRate, ExchangeRate, SetRateRequest } from '../api/schemas';

export interface SetRateResult {
  rate: ExchangeRate;
  /** The server's Arabic message (explains that prices were repriced). */
  message: string;
}

export interface ExchangeRatesRepo {
  current(signal?: AbortSignal): Promise<CurrentRate>;
  set(request: SetRateRequest): Promise<SetRateResult>;
}
