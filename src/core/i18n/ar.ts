/** Shared Arabic copy. Feature-specific copy lives in each feature's copy.ts. */
export const ar = {
  app: {
    title: 'ساحلي',
    /** The logo's alt text. */
    logoAlt: 'ساحلي',
    subtitle: 'لوحة التحكم',
    comingSoon: 'هذه الصفحة قيد الإنشاء',
    comingSoonHint: 'الصفحات تُضاف تباعاً حسب خطة العمل.',
    unsupportedBrowserTitle: 'المتصفح قديم',
    unsupportedBrowserBody:
      'حدّث المتصفح (Chrome أو Edge أو Firefox أو Safari) إلى آخر إصدار حتى تعمل اللوحة.',
    startupErrorTitle: 'تعذّر تشغيل اللوحة',
    startupErrorBody: 'حدث خطأ أثناء التشغيل. أعد تحميل الصفحة، وإذا تكرر الخطأ تواصل مع الدعم الفني.',
    reload: 'إعادة تحميل الصفحة',
  },
  nav: {
    label: 'القائمة الرئيسية',
    overview: 'نظرة عامة',
    products: 'المنتجات والأسعار',
    categories: 'الفئات',
    stock: 'المخزون والمشتريات',
    invoices: 'الفواتير',
    customers: 'الزبائن',
    debts: 'الديون',
    reports: 'التقارير',
    users: 'المستخدمون',
    settings: 'الإعدادات',
    overdueBadge: (count: string) => `${count} فاتورة متأخرة`,
  },
  shell: {
    skipToContent: 'الانتقال إلى المحتوى',
    logout: 'تسجيل الخروج',
    loggingOut: 'جاري تسجيل الخروج',
    notFoundTitle: 'الصفحة غير موجودة',
    notFoundHint: 'تأكد من الرابط، أو ارجع إلى نظرة عامة.',
    backToOverview: 'الذهاب إلى نظرة عامة',
  },
  common: {
    close: 'إغلاق',
    cancel: 'إلغاء',
    all: 'الكل',
    none: '—',
  },
  /** v15 units (packaging); hidden on the real API until Railway serves v15. */
  units: {
    breakdownLabel: 'بالوحدات: ',
    part: (name: string, qty: number) => `${name}: ${String(qty)}`,
    joiner: '، ',
    baseUnit: (name: string) => `الوحدة الأساسية: ${name}`,
  },
  stockSections: {
    label: 'أقسام المخزون والمشتريات',
    stock: 'المخزون',
    purchases: 'فواتير الشراء',
    import: 'استيراد الجرد',
  },
  pagination: {
    label: (what: string) => `صفحات ${what}`,
    status: (page: number, last: number, total: number) =>
      `صفحة ${String(page)} من ${String(last)} · ${String(total)} نتيجة`,
    previous: 'السابقة',
    next: 'التالية',
  },
  states: {
    loading: 'جاري التحميل',
    retry: 'إعادة المحاولة',
    errorTitle: 'تعذّر تحميل البيانات',
    offline: 'لا يوجد اتصال بالإنترنت. ستُحدَّث البيانات تلقائياً عند عودة الاتصال.',
  },
  api: {
    network: 'تعذّر الاتصال بالخادم. تحقّق من الإنترنت ثم حاول مرة أخرى.',
    /** Title + help when no answer came back (offline, server down, or CORS blocked the request). */
    networkTitle: 'تعذّر الاتصال بالخادم',
    networkHelp: (host: string) =>
      `لم يصل أي ردّ من ${host}. تحقّق من الإنترنت وأن الخادم يعمل، وأنه يسمح بطلبات هذه اللوحة (إعداد CORS)، ثم حاول مرة أخرى.`,
    invalidResponse: 'وصل ردّ غير متوقع من الخادم. حاول مرة أخرى، وإذا تكرر الخطأ تواصل مع الدعم الفني.',
  },
  currency: {
    syp: 'ل.س',
  },
  /** A feature the real API doesn't have yet (capabilities.ts). */
  unavailable: 'غير متاح بعد من الخادم.',
  /** v12 `method` values; an unknown method is shown as the server sent it. */
  paymentMethods: {
    cash: 'نقداً',
    card: 'بطاقة',
    bank_transfer: 'تحويل بنكي',
  } as Readonly<Record<string, string>>,
  /** "تعديل سعر الدولار" (overview rate card and the exchange-rate page). */
  rate: {
    dialogTitle: 'تعديل سعر الدولار',
    editBody: 'اكتب السعر الجديد، ثم راجع التغيير قبل اعتماده.',
    field: 'سعر الدولار الجديد (ل.س)',
    current: (rate: string) => `السعر الحالي: ${rate} ل.س`,
    required: 'أدخل سعر الدولار.',
    invalid: 'أدخل رقماً أكبر من صفر، مثل 133 أو 133.50.',
    review: 'مراجعة التغيير',
    confirmBody:
      'سيعيد الخادم حساب كل أسعار المنتجات بالليرة السورية بالسعر الجديد، ويحدّث الفواتير المسودة المفتوحة. الفواتير النهائية تحتفظ بسعرها.',
    from: 'السعر الحالي',
    to: 'السعر الجديد',
    change: (from: string, to: string) => `من ${from} إلى ${to} ل.س`,
    /** Typo guard: the new rate is more than 10% away from the current one (never blocks). */
    typo: (higher: boolean, percent: string) =>
      `السعر الجديد ${higher ? 'أعلى' : 'أقل'} من الحالي بـ ${percent}%. تأكد من الرقم.`,
    back: 'تعديل الرقم',
    save: 'اعتماد السعر الجديد',
  },
} as const;
