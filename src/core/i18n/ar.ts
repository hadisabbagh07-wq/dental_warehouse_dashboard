/** Shared Arabic copy. Feature-specific copy lives in each feature's copy.ts. */
export const ar = {
  app: {
    title: 'مستودع الأسنان',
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
  states: {
    loading: 'جاري التحميل',
    retry: 'إعادة المحاولة',
    errorTitle: 'تعذّر تحميل البيانات',
    offline: 'لا يوجد اتصال بالإنترنت. ستُحدَّث البيانات تلقائياً عند عودة الاتصال.',
  },
  api: {
    network: 'تعذّر الاتصال بالخادم. تحقّق من الإنترنت ثم حاول مرة أخرى.',
    invalidResponse: 'وصل ردّ غير متوقع من الخادم. حاول مرة أخرى، وإذا تكرر الخطأ تواصل مع الدعم الفني.',
  },
  currency: {
    syp: 'ل.س',
  },
} as const;
