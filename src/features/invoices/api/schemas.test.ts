import { describe, expect, it } from 'vitest';
import { parseJsonExact } from '@/core/api/exact-json';
import { invoiceSchema } from './schemas';

/** `POST /invoices/{id}/cancel` answer from the v14 collection (a cancelled invoice, with its history). */
const V14_CANCELLED = `{"id": 16, "invoice_number": "INV-202612-00016", "status": "cancelled", "status_label": "ملغاة", "price_tier": "first", "price_tier_label": "السعر الأول", "exchange_rate": 133, "customer": {"id": 9, "name": "محمود درويش", "shop_name": null, "price_tier": "first", "price_tier_label": "السعر الأول", "phone": "0988777666"}, "seller": {"id": 3, "name": "سامر (وركر)"}, "totals": {"adjusted": {"usd": 0.0, "syp": 0}}, "payment_status": "unpaid", "payment_status_label": "دين", "payment": {"status": "unpaid", "status_label": "دين", "paid": {"usd": 0.0, "syp": 0}, "due": {"usd": 0.0, "syp": 0}, "summary": "دفع 0 من 0 $ (0 من 0 ل.س)", "due_date": null, "is_overdue": false}, "returns": {"window_days": 30, "deadline": null, "is_window_open": false, "returned": {"usd": 0.0, "syp": 0}}, "reissue": {"reason": null, "reason_label": null, "replaces": null, "replaced_by": null}, "notes": null, "items": [], "payments": [], "history": [{"action": "cancel", "action_label": "إلغاء الفاتورة", "reason": "الزبون ما بدو", "user": {"id": 3, "name": "سامر (وركر)"}, "payment_id": null, "at": "2026-12-24T18:55:14+00:00"}], "expires_at": "2026-12-24T20:55:14+00:00", "finalized_at": null, "created_at": "2026-12-24T18:55:14+00:00"}`;

describe('invoiceSchema (v14)', () => {
  it('reads history and payment_status with its label', () => {
    const result = invoiceSchema.safeParse(parseJsonExact(V14_CANCELLED));
    if (!result.success) throw result.error;
    expect(result.data.payment_status).toBe('unpaid');
    expect(result.data.payment_status_label).toBe('دين');
    expect(result.data.history).toEqual([
      {
        action: 'cancel',
        action_label: 'إلغاء الفاتورة',
        reason: 'الزبون ما بدو',
        user: { id: 3, name: 'سامر (وركر)' },
        payment_id: null,
        at: '2026-12-24T18:55:14+00:00',
      },
    ]);
  });

  it('reads a history entry done by the system (user null)', () => {
    const json = V14_CANCELLED.replace('"user": {"id": 3, "name": "سامر (وركر)"}', '"user": null');
    const result = invoiceSchema.safeParse(parseJsonExact(json));
    if (!result.success) throw result.error;
    expect(result.data.history[0]?.user).toBeNull();
  });

  it('keeps an unknown payment_status as "unknown" with the server label', () => {
    const json = V14_CANCELLED.replace('"payment_status": "unpaid"', '"payment_status": "written_off"');
    const result = invoiceSchema.safeParse(parseJsonExact(json));
    if (!result.success) throw result.error;
    expect(result.data.payment_status).toBe('unknown');
    expect(result.data.payment_status_label).toBe('دين');
  });

  it('v17: reads an invoice without the draft field expires_at', () => {
    const invoice = parseJsonExact(V14_CANCELLED) as Record<string, unknown>;
    delete invoice['expires_at'];
    expect(invoiceSchema.safeParse(invoice).success).toBe(true);
  });

  it('v17: draft is not an invoice status any more (unknown, with the server label)', () => {
    const json = V14_CANCELLED.replace('"status": "cancelled"', '"status": "draft"');
    const result = invoiceSchema.safeParse(parseJsonExact(json));
    if (!result.success) throw result.error;
    expect(result.data.status).toBe('unknown');
  });
});
