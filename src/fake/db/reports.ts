import {
  addPair,
  FAKE_RATE,
  marginPercent,
  type MoneyPairMinor,
  pairJson,
  raw,
  subPair,
  usdToSyp,
  zeroPair,
} from '../money';

/**
 * Fake sales figures. Every calendar day gets the same deterministic numbers (seeded by its
 * date), so any `from`/`to` works and screenshots never change. Fridays have no sales.
 * The fake server converts at a fixed FAKE_RATE (133 SYP per USD).
 */

interface DayFigures {
  invoices: number;
  units: number;
  revenue: MoneyPairMinor;
  listRevenue: MoneyPairMinor;
  cost: MoneyPairMinor;
}

/** FNV-1a over a text → a small deterministic generator. */
export function seeded(text: string): () => number {
  let h = 0x811c9dc5;
  for (const char of text) {
    h ^= char.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return () => {
    h = (Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) >>> 0;
    return h / 0x1_0000_0000;
  };
}

const pairOf = (usdCents: bigint): MoneyPairMinor => ({ usd: usdCents, syp: usdToSyp(usdCents, FAKE_RATE) });

function dayFigures(isoDate: string): DayFigures | null {
  const weekday = new Date(`${isoDate}T12:00:00Z`).getUTCDay();
  if (weekday === 5) return null; // Friday: closed
  const next = seeded(isoDate);
  const invoices = 8 + Math.floor(next() * 17);
  const revenueCents = BigInt(25_000 + Math.floor(next() * 65_000)); // $250 – $900
  const costPct = BigInt(74 + Math.floor(next() * 9)); // 74 – 82 %
  // List price vs invoice price: −1.5 % (sold above list) to +2.4 % (discounts), so the
  // price-adjustment difference shows both signs across days.
  const discountPermille = BigInt(Math.floor(next() * 40) - 15);
  const cost = (revenueCents * costPct) / 100n;
  const list = revenueCents + (revenueCents * discountPermille) / 1000n;
  return {
    invoices,
    units: invoices * 3 + Math.floor(next() * 10),
    revenue: pairOf(revenueCents),
    listRevenue: pairOf(list),
    cost: pairOf(cost),
  };
}

function* daysBetween(from: string, to: string): Generator<string> {
  const day = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (day <= end) {
    yield day.toISOString().slice(0, 10);
    day.setUTCDate(day.getUTCDate() + 1);
  }
}

interface Totals {
  invoices: number;
  units: number;
  revenue: MoneyPairMinor;
  listRevenue: MoneyPairMinor;
  cost: MoneyPairMinor;
}

const emptyTotals = (): Totals => ({
  invoices: 0,
  units: 0,
  revenue: zeroPair(),
  listRevenue: zeroPair(),
  cost: zeroPair(),
});

function add(totals: Totals, day: DayFigures): Totals {
  return {
    invoices: totals.invoices + day.invoices,
    units: totals.units + day.units,
    revenue: addPair(totals.revenue, day.revenue),
    listRevenue: addPair(totals.listRevenue, day.listRevenue),
    cost: addPair(totals.cost, day.cost),
  };
}

/** A `ReportRow` (docs/api_contract.md §8) with money as bare JSON numbers. */
function reportRow(t: Totals) {
  const profit = subPair(t.revenue, t.cost);
  const margin = marginPercent(profit.usd, t.revenue.usd);
  return {
    invoices_count: t.invoices,
    units_sold: t.units,
    revenue: pairJson(t.revenue),
    list_revenue: pairJson(t.listRevenue),
    cost: pairJson(t.cost),
    profit: {
      from_list_prices: pairJson(subPair(t.listRevenue, t.cost)),
      from_price_adjustments: pairJson(subPair(t.revenue, t.listRevenue)),
      total: pairJson(profit),
    },
    margin_percent: margin === null ? null : raw(margin),
    // The fake knows every cost (no product misses one), like a fully set-up catalogue.
    units_without_cost: 0,
  };
}

/** Days in an inclusive range up to today (0 when the range is in the future). */
function openDays(from: string, to: string, today: string): number {
  let n = 0;
  for (const day of daysBetween(from, to < today ? to : today)) if (dayFigures(day)) n += 1;
  return n;
}

export interface ProductSales {
  product_id: number;
  product_name: string;
}

/**
 * Per-product totals for a range: each product sells a steady, seeded amount per open day at
 * its `first` price, with its cost price. Enough for "الأكثر مبيعاً" / "الأكثر ربحاً".
 */
function productTotals(
  product: { id: number; name: string; firstUsdCents: bigint; costUsdCents: bigint },
  days: number,
): Totals {
  const next = seeded(`product-${String(product.id)}`);
  const perDay = 1 + Math.floor(next() * 30);
  const units = perDay * days;
  const revenue = product.firstUsdCents * BigInt(units);
  return {
    invoices: Math.ceil(units / 4),
    units,
    revenue: pairOf(revenue),
    listRevenue: pairOf(revenue),
    cost: pairOf(product.costUsdCents * BigInt(units)),
  };
}

export type SeriesGroup = 'day' | 'week' | 'month';

/** First day of the period holding `isoDate` (weeks start on Saturday, decision Q4). */
function periodStart(isoDate: string, group: SeriesGroup): string {
  if (group === 'day') return isoDate;
  if (group === 'month') return `${isoDate.slice(0, 7)}-01`;
  const date = new Date(`${isoDate}T00:00:00Z`);
  const back = (date.getUTCDay() + 1) % 7; // Saturday → 0
  date.setUTCDate(date.getUTCDate() - back);
  return date.toISOString().slice(0, 10);
}

/** Fake workers: share of the month in percent (weights) and price edits (BF-06). */
const SELLERS = [
  { id: 2, name: 'سامر الخطيب', weight: 43, priceEdits: 6 },
  { id: 3, name: 'لين حداد', weight: 34, priceEdits: 21 },
  { id: 4, name: 'محمد العلي', weight: 16, priceEdits: 2 },
  { id: 5, name: 'رنا يوسف', weight: 7, priceEdits: 0 },
] as const;

function part(t: Totals, weight: number, rest: Totals | null): Totals {
  const w = BigInt(weight);
  const scale = (p: MoneyPairMinor) => ({ usd: (p.usd * w) / 100n, syp: (p.syp * w) / 100n });
  return {
    invoices: rest ? t.invoices - rest.invoices : Math.floor((t.invoices * weight) / 100),
    units: rest ? t.units - rest.units : Math.floor((t.units * weight) / 100),
    revenue: rest ? subPair(t.revenue, rest.revenue) : scale(t.revenue),
    listRevenue: rest ? subPair(t.listRevenue, rest.listRevenue) : scale(t.listRevenue),
    cost: rest ? subPair(t.cost, rest.cost) : scale(t.cost),
  };
}

/** Fake top customers (weights of the period's sales; they add up to 100). */
const CUSTOMERS = [
  { id: 103, name: 'عيادة النور', weight: 20 },
  { id: 101, name: 'د. ليلى حداد', weight: 19 },
  { id: 107, name: 'مخبر الشفاء', weight: 17 },
  { id: 110, name: 'صيدلية الحياة', weight: 15 },
  { id: 104, name: 'مركز الابتسامة', weight: 13 },
  { id: 111, name: 'صيدلية الشام', weight: 8 },
  { id: 100, name: 'أحمد الخطيب', weight: 4 },
  // v14: walk-in sales are one row with `customer_id: null` (Saleh's real answer, 25 Dec).
  { id: null, name: 'زبون عابر', weight: 4 },
] as const;

/** Fake sales per main category key (BF-41); weights add up to 100. */
const CATEGORIES = [
  { id: 3, key: 'dental', name: 'أسنان', weight: 38 },
  { id: 1, key: 'human', name: 'بشري', weight: 21 },
  { id: 2, key: 'labs', name: 'مخابر', weight: 16 },
  { id: 4, key: 'pharmacists', name: 'صيادلة', weight: 11 },
  { id: 6, key: 'medical_devices', name: 'أجهزة طبية', weight: 9 },
  { id: 5, key: 'braces', name: 'مشدات', weight: 5 },
] as const;

function periodTotals(from: string, to: string, today: string): Totals {
  let totals = emptyTotals();
  for (const day of daysBetween(from, to < today ? to : today)) {
    const figures = dayFigures(day);
    if (figures) totals = add(totals, figures);
  }
  return totals;
}

/** Splits the range's totals by weight; the last part takes the rest, so the parts add up exactly. */
function split<T extends { weight: number }>(totals: Totals, parts: readonly T[]) {
  let others = emptyTotals();
  return parts.map((item, index) => {
    const last = index === parts.length - 1;
    const t = part(totals, item.weight, last ? others : null);
    if (!last) {
      others = {
        invoices: others.invoices + t.invoices,
        units: others.units + t.units,
        revenue: addPair(others.revenue, t.revenue),
        listRevenue: addPair(others.listRevenue, t.listRevenue),
        cost: addPair(others.cost, t.cost),
      };
    }
    return { item, totals: t };
  });
}

export const reportsDb = {
  /**
   * `GET /reports/sellers` rows: the range's totals split between four workers, so their sales
   * add up to the period's, with `sales_share_percent` (v14).
   */
  sellers(from: string, to: string, today: string) {
    const totals = periodTotals(from, to, today);
    return split(totals, SELLERS).map(({ item: seller, totals: t }) => {
      const share = marginPercent(t.revenue.usd, totals.revenue.usd);
      return {
        ...reportRow(t),
        seller_id: seller.id,
        seller_name: seller.name,
        sales_share_percent: share === null ? null : raw(share),
      };
    });
  },
  /**
   * `GET /reports/price-edits` (v14): only workers who sold a line off the list price, with a
   * fixed count per worker. The dashboard shows only `edited_lines`, so the fake amounts are zero.
   */
  priceEdits(from: string, to: string, today: string) {
    const totals = periodTotals(from, to, today);
    if (totals.invoices === 0) return [];
    return SELLERS.filter((seller) => seller.priceEdits > 0).map((seller) => {
      const increased = Math.ceil(seller.priceEdits / 3);
      return {
        seller_id: seller.id,
        seller_name: seller.name,
        invoices_count: Math.min(seller.priceEdits, totals.invoices),
        edited_lines: seller.priceEdits,
        increased_lines: increased,
        decreased_lines: seller.priceEdits - increased,
        increase: pairJson(zeroPair()),
        decrease: pairJson(zeroPair()),
        net: pairJson(zeroPair()),
      };
    });
  },
  /** `GET /reports/customers`: biggest buyers first (they add up to the period's sales). */
  customers(from: string, to: string, today: string, limit: number) {
    return split(periodTotals(from, to, today), CUSTOMERS)
      .filter(({ totals: t }) => t.invoices > 0 || t.revenue.usd > 0n)
      .slice(0, limit)
      .map(({ item, totals: t }) => ({ ...reportRow(t), customer_id: item.id, customer_name: item.name }));
  },
  /** v14 `GET /reports/categories`: sales per main category (BF-41 done). */
  categories(from: string, to: string, today: string) {
    return split(periodTotals(from, to, today), CATEGORIES).map(({ item, totals: t }) => ({
      ...reportRow(t),
      category_id: item.id,
      category_key: item.key,
      category_name: item.name,
    }));
  },
  topProducts(
    products: readonly { id: number; name: string; firstUsdCents: bigint; costUsdCents: bigint }[],
    range: { from: string; to: string; today: string },
    sort: 'quantity' | 'profit',
    limit: number,
  ) {
    const days = openDays(range.from, range.to, range.today);
    const totals = products
      .map((product) => ({ product, totals: productTotals(product, days) }))
      .filter(({ totals }) => totals.units > 0);
    const profitOf = (t: Totals) => t.revenue.usd - t.cost.usd;
    totals.sort((a, b) =>
      sort === 'quantity'
        ? b.totals.units - a.totals.units
        : profitOf(b.totals) > profitOf(a.totals)
          ? 1
          : profitOf(b.totals) < profitOf(a.totals)
            ? -1
            : 0,
    );
    return totals.slice(0, limit).map(({ product, totals: t }) => ({
      ...reportRow(t),
      product_id: product.id,
      product_name: product.name,
    }));
  },
  /** Totals over an inclusive range, as a ReportRow. Days after `today` have no sales yet. */
  row(from: string, to: string, today: string) {
    let totals = emptyTotals();
    for (const day of daysBetween(from, to < today ? to : today)) {
      const figures = dayFigures(day);
      if (figures) totals = add(totals, figures);
    }
    return reportRow(totals);
  },
  /** Sales series; periods without sales are left out, like the real API's daily sample. */
  series(from: string, to: string, group: SeriesGroup, today: string) {
    const periods = new Map<string, Totals>();
    for (const day of daysBetween(from, to < today ? to : today)) {
      const figures = dayFigures(day);
      if (!figures) continue;
      const key = periodStart(day, group);
      periods.set(key, add(periods.get(key) ?? emptyTotals(), figures));
    }
    // v14 names a month "2026-12" (days and weeks by their first day, "2026-12-05").
    return [...periods.entries()].map(([period, totals]) => ({
      ...reportRow(totals),
      period: group === 'month' ? period.slice(0, 7) : period,
    }));
  },
};
