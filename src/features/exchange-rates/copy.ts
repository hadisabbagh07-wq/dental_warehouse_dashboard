/** Arabic copy of the exchange-rate page (Phase 8). */
export const ratesCopy = {
  page: {
    title: 'سعر الصرف',
    description:
      'سعر الدولار بالليرة السورية: من غيّره ومتى. الخادم يعيد تسعير المنتجات بالليرة عند كل تغيير.',
    current: 'سعر الدولار اليوم',
    edit: 'تعديل السعر',
    setBy: (name: string, when: string) => `عدّله ${name} · ${when}`,
  },
  chart: {
    title: 'تغيّر السعر',
    period: 'آخر 90 يوماً',
    from: (date: string, rate: string) => `${date}: ${rate}`,
    today: 'اليوم',
    empty: 'لم يتغير سعر الدولار خلال آخر 90 يوماً.',
  },
  table: {
    title: 'كل التغييرات',
    caption: 'تغييرات سعر الدولار، الأحدث أولاً',
    when: 'التاريخ والوقت',
    rate: 'السعر (ل.س)',
    by: 'عدّله',
    unknown: 'غير معروف',
    current: 'الحالي',
    emptyTitle: 'لم يُحدَّد سعر للدولار بعد',
    emptyBody: 'حدّد أول سعر بزر "تعديل السعر".',
  },
};
