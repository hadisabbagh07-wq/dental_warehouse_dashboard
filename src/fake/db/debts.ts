import { cents, marginPercent, pairJson, raw, usdToSyp } from '../money';

/**
 * Fake debts (dev, e2e and tests only). Numbers match the approved Option B design
 * (12 debtors, 12 overdue invoices, $2,140.50 total debt). Converted at 13,000 SYP per USD.
 */
const RATE = 13_000n;
const pair = (usd: string) => {
  const c = cents(usd);
  return pairJson({ usd: c, syp: usdToSyp(c, RATE) });
};

const TOTAL_USD = '2140.50';

/** BF-22 (fake-only): debt aging buckets with the server's share of the total. */
const aging = (
  [
    ['lt30', '1180.50', 7],
    ['30to60', '610.00', 3],
    ['gt60', '350.00', 2],
  ] as const
).map(([bucket, usd, customers]) => ({
  bucket,
  amount: pair(usd),
  customers_count: customers,
  share_percent: raw(marginPercent(cents(usd), cents(TOTAL_USD)) ?? '0'),
}));

export const fakeDebtsSummary = {
  debtors_count: 12,
  open_invoices: 31,
  overdue_invoices: 12,
  total_debt: pair(TOTAL_USD),
  overdue_debt: pair('960.00'),
  aging,
};

/** Target customer type (handoff [10]); v12 customers still have `price_tier` only. */
type CustomerType = 'student' | 'doctor' | 'pharmacist' | 'public' | 'lab';
const TYPE_LABELS: Record<CustomerType, string> = {
  student: 'طالب',
  doctor: 'طبيب',
  pharmacist: 'صيدلي',
  public: 'عموم',
  lab: 'مخبر',
};

/** Debtors, largest debt first. `oldest_invoice_at` is zone-less like the real API (BF-13). */
const debtorRows: [string, string, CustomerType, string, number, string][] = [
  ['صيدلية الحياة', '0933 111 222', 'pharmacist', '420.00', 3, '2026-10-03 09:15:00'],
  ['د. ليلى حداد', '0944 222 333', 'doctor', '312.50', 2, '2026-11-05 11:40:00'],
  ['مركز الابتسامة', '0955 333 444', 'doctor', '280.00', 4, '2026-11-28 08:05:00'],
  ['عيادة النور', '0966 444 555', 'doctor', '195.00', 1, '2026-12-07 12:30:00'],
  ['مخبر الشفاء', '0977 555 666', 'lab', '160.00', 2, '2026-11-12 10:00:00'],
  ['صيدلية الأمل', '0988 666 777', 'pharmacist', '145.00', 3, '2026-11-30 09:20:00'],
  ['د. سامر يوسف', '0911 777 888', 'doctor', '130.00', 2, '2026-12-01 13:10:00'],
  ['أحمد الخطيب', '0922 888 999', 'student', '120.00', 1, '2026-12-04 15:45:00'],
  ['عيادة الورد', '0933 999 000', 'doctor', '110.00', 4, '2026-12-08 08:50:00'],
  ['صيدلية الشام', '0944 000 111', 'pharmacist', '100.00', 3, '2026-12-09 11:00:00'],
  ['رنا العلي', '0955 121 212', 'public', '95.00', 2, '2026-12-11 10:30:00'],
  ['د. باسل حمدان', '0966 232 323', 'doctor', '73.00', 4, '2026-12-13 09:45:00'],
];

export const fakeDebtors = debtorRows.map(([name, phone, type, usd, invoices, oldest], index) => ({
  // type + type_label are fake-only until handoff [10] and BF-16.
  customer: { id: 100 + index, name, shop_name: null, phone, type, type_label: TYPE_LABELS[type] },
  open_invoices: invoices,
  unpaid_invoices: invoices,
  partial_invoices: 0,
  total: pair(usd),
  paid: pair('0.00'),
  remaining: pair(usd),
  summary: '',
  oldest_invoice_at: oldest,
}));
