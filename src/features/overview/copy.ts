/** Arabic copy of the overview page. */
export const overviewCopy = {
  rate: {
    title: 'سعر الدولار اليوم',
    edit: 'تعديل السعر',
    dialogTitle: 'تعديل سعر الدولار',
    dialogBody:
      'يعيد الخادم تسعير المنتجات بالليرة والمسودات المفتوحة بالسعر الجديد. الفواتير المحفوظة لا تتغير.',
    current: (rate: string) => `السعر الحالي: ${rate} ل.س`,
    field: 'سعر الدولار الجديد (ل.س)',
    required: 'أدخل سعر الدولار.',
    invalid: 'أدخل رقماً أكبر من صفر، مثل 13000 أو 13000.50.',
    save: 'حفظ سعر الدولار',
  },
  kpi: {
    today: 'مبيعات اليوم',
    week: 'مبيعات الأسبوع',
    month: 'مبيعات الشهر',
    profit: 'صافي ربح الشهر',
    invoices: (count: number) => `${String(count)} فاتورة`,
    margin: (percent: string) => `هامش ${percent}`,
    noMargin: 'لا مبيعات بعد',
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
} as const;

/** "3 أيام", "يومين", "118 يوماً" (Arabic number agreement for day counts). */
export function daysText(n: number): string {
  if (n <= 0) return 'اليوم';
  if (n === 1) return 'يوم واحد';
  if (n === 2) return 'يومين';
  if (n <= 10) return `${String(n)} أيام`;
  return `${String(n)} يوماً`;
}
