import { describe, expect, it } from 'vitest';
import { parseJsonExact } from '@/core/api/exact-json';
import { paymentSchema } from './schemas';

/** `POST /invoices/{id}/payments` answer from the v14 collection: no `customer`, no `received_by`. */
const V14_PAY_ANSWER = `{"id": 11, "currency": "syp", "amount": 1000, "value": {"usd": 7.53, "syp": 1000},
  "exchange_rate": 133, "method": "cash", "note": null, "paid_at": "2026-12-24T18:55:15+00:00", "is_voided": false,
  "voided_at": null, "void_reason": null,
  "allocations": [{"invoice_id": 19, "invoice_number": "INV-202612-00019", "amount_usd": 7.53, "amount_syp": 1000}]}`;

describe('paymentSchema (v14)', () => {
  it('reads the pay answer, which leaves out received_by', () => {
    const result = paymentSchema.safeParse(parseJsonExact(V14_PAY_ANSWER));
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.received_by).toBeUndefined();
  });
});
