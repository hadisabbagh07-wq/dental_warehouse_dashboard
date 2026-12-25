import { describe, expect, it } from 'vitest';
import { parseJsonExact } from '@/core/api/exact-json';
import { customersReportSchema, salesSeriesSchema, stagnantProductsSchema } from './schemas';

/** A v14 `ReportRow` as JSON text (made-up figures, the shape of the real answer). */
const row = (extra: string) => `{
  ${extra}
  "invoices_count": 3, "units_sold": 10, "units_without_cost": 0,
  "revenue": { "usd": 70.10, "syp": 9320 },
  "list_revenue": { "usd": 79.10, "syp": 10520 },
  "cost": { "usd": 38.60, "syp": 5130 },
  "profit": {
    "from_list_prices": { "usd": 40.50, "syp": 5390 },
    "from_price_adjustments": { "usd": -9.00, "syp": -1200 },
    "total": { "usd": 31.50, "syp": 4190 }
  },
  "margin_percent": 10
}`;

describe('report schemas against v14 answers', () => {
  it('reads the walk-in row of /reports/customers (customer_id null) and keeps amounts exact', () => {
    const data = parseJsonExact(
      `[${row('"customer_id": null, "customer_name": "زبون عابر",')}, ${row('"customer_id": 9, "customer_name": "زبون تجربة",')}]`,
    );
    const parsed = customersReportSchema.parse(data);
    expect(parsed.map((r) => r.customer_id)).toEqual([null, 9]);
    expect(parsed[0]?.profit.from_price_adjustments.usd).toBe('-9.00');
    expect(parsed[0]?.margin_percent).toBe('10');
  });

  it('reads monthly periods ("2026-12") as their first day, days and weeks as sent', () => {
    const data = parseJsonExact(
      `[${row('"period": "2026-11",')}, ${row('"period": "2026-12",')}, ${row('"period": "2026-12-05",')}]`,
    );
    expect(salesSeriesSchema.parse(data).map((r) => r.period)).toEqual([
      '2026-11-01',
      '2026-12-01',
      '2026-12-05',
    ]);
    expect(salesSeriesSchema.safeParse(parseJsonExact(`[${row('"period": "12/2026",')}]`)).success).toBe(
      false,
    );
  });

  it('reads the paged v14 stagnant products, with the server days and stock value', () => {
    const data = parseJsonExact(`{
      "items": [{
        "product_id": 6, "name": "منتج تجربة", "product_code": "T-006", "category_key": null,
        "stock_quantity": 58, "stock_value": { "usd": 261.00, "syp": 34710 },
        "cost_missing": false, "last_sold_at": null, "days_without_sale": 75
      }],
      "pagination": { "current_page": 1, "last_page": 1, "per_page": 15, "total": 1 }
    }`);
    const parsed = stagnantProductsSchema.parse(data);
    expect(parsed.items[0]).toMatchObject({ days_without_sale: 75, last_sold_at: null, category_key: null });
    expect(parsed.items[0]?.stock_value.syp).toBe('34710');
  });
});
