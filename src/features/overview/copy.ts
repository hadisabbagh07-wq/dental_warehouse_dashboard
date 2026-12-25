import { piecesText } from '@/features/reports/copy';

/** Arabic copy of the overview page. */
export const overviewCopy = {
  rate: {
    title: 'سعر الدولار اليوم',
    edit: 'تعديل السعر',
  },
  kpi: {
    today: 'مبيعات اليوم',
    week: 'مبيعات الأسبوع',
    month: 'مبيعات الشهر',
    profit: 'صافي ربح الشهر',
    invoices: (count: number) => `${String(count)} فاتورة`,
    margin: (percent: string) => `هامش ${percent}`,
    noMargin: 'لا مبيعات بعد',
    withoutCost: (n: number) => `${piecesText(n)} بدون سعر تكلفة`,
    fromListPrices: 'ربح السعر الأساسي',
    fromAdjustments: 'ربح/خسارة تعديل الأسعار',
    profitTotal: 'إجمالي الربح',
  },
  priceSplit: {
    title: 'السعر الأساسي وسعر الفاتورة',
    description: 'الفرق يأتي من تعديل البائعين للأسعار على الفواتير. كل الأرقام من الخادم.',
    today: 'اليوم',
    month: 'هذا الشهر',
    listRevenue: 'المبيعات بالسعر الأساسي',
    revenue: 'المبيعات بسعر الفاتورة',
    difference: 'فرق تعديل الأسعار',
  },
  chart: {
    title: 'المبيعات وصافي الربح',
    sales: 'المبيعات',
    profit: 'صافي الربح',
    groupLabel: 'الفترة',
    currencyLabel: 'العملة',
    day: 'يومي',
    week: 'أسبوعي',
    month: 'شهري',
    syp: 'بالليرة',
    usd: 'بالدولار',
    oldest: { day: 'قبل 14 يوماً', week: 'قبل 12 أسبوعاً', month: 'قبل 12 شهراً' },
    current: { day: 'اليوم', week: 'هذا الأسبوع', month: 'هذا الشهر' },
    profitJoin: '، ربح',
    currentEmpty: (period: string) => `${period}: لا مبيعات بعد`,
    weekOf: (day: string) => `أسبوع ${day}`,
    noSales: 'لا مبيعات',
    note: 'الربح لكل سطر في الفاتورة = سعر البيع − سعر التكلفة المحفوظ في الفاتورة نفسها، فلا يتغير الربح القديم إذا تغير سعر التكلفة لاحقاً.',
    empty: 'لا توجد مبيعات في هذه الفترة. ستظهر هنا بعد أول فاتورة.',
    tableCaption: 'المبيعات وصافي الربح لكل فترة',
    period: 'الفترة',
  },
  products: {
    bestTitle: 'الأكثر مبيعاً',
    bestSubtitle: 'حسب الكمية، هذا الشهر',
    bestDetail: 'المبيعات',
    units: (n: number) => `${String(n)} وحدة`,
    profitTitle: 'الأكثر ربحاً',
    profitSubtitle: 'صافي الربح، هذا الشهر',
    margin: (percent: string) => `هامش ${percent}`,
    stagnantTitle: 'منتجات راكدة',
    stagnantSubtitle: 'لم تُبع منذ 60 يوماً أو أكثر',
    neverSold: 'لم يُبع منذ إضافته',
    lastSold: (days: string) => `آخر بيع قبل ${days}`,
    inStock: (n: number) => `${String(n)} في المخزون`,
    emptySales: 'لا مبيعات هذا الشهر بعد. ستظهر المنتجات هنا بعد أول فاتورة.',
    emptyStagnant: 'لا منتجات راكدة: كل المنتجات بيعت خلال آخر 60 يوماً.',
    listLabel: (title: string) => `قائمة ${title}`,
  },
  lowStock: {
    title: 'تنبيهات المخزون',
    count: (n: number) =>
      n === 1 ? 'منتج واحد' : n === 2 ? 'منتجان' : n <= 10 ? `${String(n)} منتجات` : `${String(n)} منتجاً`,
    detail: (code: string, min: number) => `${code}، الحد الأدنى ${String(min)}`,
    left: (n: number) => `بقي ${String(n)}`,
    purchase: 'فاتورة شراء',
    empty: 'كل المنتجات فوق الحد الأدنى للمخزون.',
  },
  rateHistory: {
    title: 'سعر الدولار',
    period: 'آخر 30 يوماً',
    all: 'السجل الكامل',
    change: (amount: string) => `${amount} خلال 30 يوماً`,
    from: (date: string, rate: string) => `${date}: ${rate}`,
    today: 'اليوم',
    latest: 'آخر التغييرات',
    setBy: (name: string) => `بواسطة ${name}`,
    empty: 'لم يتغير سعر الدولار خلال آخر 30 يوماً.',
    tableCaption: 'تغييرات سعر الدولار خلال آخر 30 يوماً',
    date: 'التاريخ',
    rate: 'السعر (ل.س)',
  },
  debts: {
    title: 'الديون',
    all: 'كل الديون',
    total: (count: number) => `إجمالي الديون على ${customersText(count)}، بالدولار`,
    invoices: (n: number) => invoicesText(n),
    debtorsTitle: 'أكبر المدينين',
    customer: 'الزبون',
    debt: 'الدين',
    oldest: 'أقدم فاتورة',
    empty: 'لا ديون مفتوحة. كل الفواتير مدفوعة.',
  },
  workers: {
    title: 'أداء العمال هذا الشهر',
    details: 'تفاصيل كل عامل',
    worker: 'العامل',
    invoices: 'الفواتير',
    sales: 'قيمة المبيعات',
    share: 'من مبيعات الشهر',
    priceEdits: 'تعديلات السعر',
    edits: (n: number) =>
      n === 0
        ? 'لا شيء'
        : n === 1
          ? 'مرة واحدة'
          : n === 2
            ? 'مرتان'
            : n <= 10
              ? `${String(n)} مرات`
              : `${String(n)} مرة`,
    empty: 'لا مبيعات للعمال هذا الشهر بعد.',
  },
} as const;

/** "زبون واحد", "زبونان", "3 زبائن", "12 زبوناً". */
function customersText(n: number): string {
  if (n === 1) return 'زبون واحد';
  if (n === 2) return 'زبونان';
  if (n <= 10) return `${String(n)} زبائن`;
  return `${String(n)} زبوناً`;
}

/** "لا فواتير", "فاتورة واحدة", "فاتورتان", "3 فواتير", "12 فاتورة". */
function invoicesText(n: number): string {
  if (n === 0) return 'لا فواتير';
  if (n === 1) return 'فاتورة واحدة';
  if (n === 2) return 'فاتورتان';
  if (n <= 10) return `${String(n)} فواتير`;
  return `${String(n)} فاتورة`;
}

/** "3 أيام", "يومين", "118 يوماً" (Arabic number agreement for day counts). */
export function daysText(n: number): string {
  if (n <= 0) return 'اليوم';
  if (n === 1) return 'يوم واحد';
  if (n === 2) return 'يومين';
  if (n <= 10) return `${String(n)} أيام`;
  return `${String(n)} يوماً`;
}
