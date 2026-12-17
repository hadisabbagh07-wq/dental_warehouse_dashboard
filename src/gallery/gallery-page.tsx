import { Inbox, Plus, Receipt } from 'lucide-react';
import type { ReactNode } from 'react';
import { formatDate, formatDateTime, formatMonthDay } from '@/core/dates';
import { formatPercent, formatRate, toDecimal } from '@/core/money';
import { Button } from '@/core/ui/button';
import { Card, CardHeader, Tile } from '@/core/ui/card';
import { TextField } from '@/core/ui/field';
import { Money } from '@/core/ui/money';
import { Pill } from '@/core/ui/pill';
import { LoadingRegion, Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState, OfflineBanner } from '@/core/ui/states';

/** Marker used by scripts/check-bundle.mjs: must never appear in the production bundle. */
export const GALLERY_MARKER = '__GALLERY__';

const swatches: { name: string; className: string }[] = [
  { name: 'page', className: 'bg-page' },
  { name: 'surface', className: 'bg-surface' },
  { name: 'border', className: 'bg-border' },
  { name: 'ink', className: 'bg-ink' },
  { name: 'muted', className: 'bg-muted' },
  { name: 'primary', className: 'bg-primary' },
  { name: 'primary-strong', className: 'bg-primary-strong' },
  { name: 'primary-soft', className: 'bg-primary-soft' },
  { name: 'sky-tint', className: 'bg-sky-tint' },
  { name: 'success', className: 'bg-success' },
  { name: 'success-tint', className: 'bg-success-tint' },
  { name: 'warning', className: 'bg-warning' },
  { name: 'warning-tint', className: 'bg-warning-tint' },
  { name: 'danger', className: 'bg-danger' },
  { name: 'danger-tint', className: 'bg-danger-tint' },
  { name: 'violet', className: 'bg-violet' },
  { name: 'violet-tint', className: 'bg-violet-tint' },
  { name: 'sidebar', className: 'bg-sidebar' },
];

const typeScale: { name: string; className: string }[] = [
  { name: 'text-3xl / bold — قيم المؤشرات', className: 'text-3xl font-bold' },
  { name: 'text-2xl / bold — عنوان الصفحة', className: 'text-2xl font-bold' },
  { name: 'text-xl / semibold', className: 'text-xl font-semibold' },
  { name: 'text-lg / bold — عنوان البطاقة', className: 'text-lg font-bold' },
  { name: 'text-md / regular — النص الأساسي', className: 'text-md' },
  { name: 'text-sm / medium — نص ثانوي', className: 'text-sm font-medium text-muted' },
];

const d = toDecimal;
const sampleDate = new Date('2026-12-16T07:00:00Z');

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Card aria-labelledby={id} data-testid={`gallery-${id}`}>
      <CardHeader title={<span id={id}>{title}</span>} />
      {children}
    </Card>
  );
}

export function GalleryPage() {
  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 p-8" data-marker={GALLERY_MARKER}>
      <header>
        <h1 className="text-2xl font-bold">معرض المكونات</h1>
        <p className="mt-1 text-sm text-muted">صفحة للتطوير فقط، لا تظهر في نسخة الإنتاج.</p>
      </header>

      <Section id="colors" title="الألوان">
        <ul className="grid grid-cols-6 gap-4">
          {swatches.map((swatch) => (
            <li key={swatch.name} className="flex flex-col gap-2">
              <span className={`h-12 rounded-tile border border-border ${swatch.className}`} />
              <span className="text-sm text-muted" dir="ltr">
                {swatch.name}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex items-center gap-4">
          <div className="w-72 rounded-card border border-rate-border bg-rate-card p-5 text-on-primary shadow-rate">
            <p className="text-sm font-medium">سعر الدولار اليوم</p>
            <p className="mt-2 text-3xl font-bold tabular-nums">
              <bdi>{formatRate(d('13000'))} ل.س</bdi>
            </p>
            <Button variant="onRate" size="sm" className="mt-4">
              تعديل السعر
            </Button>
          </div>
          <div className="h-40 w-24 rounded-sidebar bg-sidebar p-3">
            <span className="block rounded-full bg-primary-strong px-3 py-2 text-sm text-sidebar-ink">
              نشط
            </span>
          </div>
        </div>
      </Section>

      <Section id="typography" title="الخطوط">
        <ul className="flex flex-col gap-3">
          {typeScale.map((item) => (
            <li key={item.name} className={item.className}>
              {item.name}
            </li>
          ))}
        </ul>
      </Section>

      <Section id="buttons" title="الأزرار">
        <div className="flex flex-wrap items-center gap-3">
          <Button>
            <Plus className="size-4" aria-hidden="true" />
            منتج جديد
          </Button>
          <Button variant="secondary">إلغاء</Button>
          <Button variant="soft">فاتورة شراء</Button>
          <Button variant="ghost">كل الديون</Button>
          <Button variant="danger">حذف الفئة</Button>
          <Button loading>حفظ المنتج</Button>
          <Button disabled>حفظ المنتج</Button>
          <Button size="sm">تسجيل الدفعة</Button>
          <Button variant="secondary" size="icon" aria-label="فاتورة جديدة">
            <Receipt className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </Section>

      <Section id="pills" title="الشارات">
        <div className="flex flex-wrap gap-3">
          <Pill>مرتان</Pill>
          <Pill tone="primary">18 يوماً</Pill>
          <Pill tone="success">+600 خلال الشهر</Pill>
          <Pill tone="warning">6 منتجات</Pill>
          <Pill tone="danger">74 يوماً</Pill>
          <Pill tone="violet">طبيب</Pill>
        </div>
      </Section>

      <Section id="money" title="المبالغ والتواريخ">
        <dl className="grid grid-cols-3 gap-4">
          <Tile>
            <dt className="text-sm text-muted">دولار (57.8556 من الخادم)</dt>
            <dd className="mt-1 text-xl font-bold">
              <Money value={d('57.8556')} currency="usd" />
            </dd>
          </Tile>
          <Tile>
            <dt className="text-sm text-muted">ليرة (10753.79 من الخادم)</dt>
            <dd className="mt-1 text-xl font-bold">
              <Money value={d('10753.79')} currency="syp" />
            </dd>
          </Tile>
          <Tile>
            <dt className="text-sm text-muted">مبلغ سالب</dt>
            <dd className="mt-1 text-xl font-bold text-danger-text">
              <Money value={d('-12.5')} currency="usd" />
            </dd>
          </Tile>
          <Tile>
            <dt className="text-sm text-muted">مبيعات الشهر</dt>
            <dd className="mt-1 text-xl font-bold">
              <Money value={d('9061.54')} currency="usd" />
            </dd>
            <dd className="text-sm text-muted">
              <Money value={d('117800000')} currency="syp" />
            </dd>
          </Tile>
          <Tile>
            <dt className="text-sm text-muted">هامش الربح</dt>
            <dd className="mt-1 text-xl font-bold">{formatPercent(d('24.31'))}</dd>
          </Tile>
          <Tile>
            <dt className="text-sm text-muted">التاريخ</dt>
            <dd className="mt-1 text-md font-semibold">{formatDate(sampleDate, { weekday: true })}</dd>
            <dd className="text-sm text-muted">{formatMonthDay(sampleDate)}</dd>
            <dd className="text-sm text-muted">{formatDateTime('2026-12-11T19:59:30+00:00')}</dd>
          </Tile>
        </dl>
      </Section>

      <Section id="fields" title="الحقول">
        <div className="grid grid-cols-3 gap-4">
          <TextField label="اسم المنتج" placeholder="مثال: كومبوزيت ضوئي" />
          <TextField label="رمز المنتج" hint="يُولَّد تلقائياً إذا تركته فارغاً" />
          <TextField label="سعر الطبيب" defaultValue="9.2" error="سعر الطبيب مطلوب." />
          <TextField label="الباركود" disabled defaultValue="6291000009990" />
        </div>
      </Section>

      <Section id="states" title="حالات الصفحة">
        <div className="grid grid-cols-3 gap-4">
          <Tile>
            <LoadingRegion>
              <div className="flex flex-col gap-3">
                <Skeleton className="h-5 w-1/2" />
                <Skeleton className="h-8 w-3/4" />
                <Skeleton className="h-4 w-full" />
              </div>
            </LoadingRegion>
          </Tile>
          <Tile>
            <EmptyState
              icon={Inbox}
              title="لا توجد منتجات بعد"
              description="أضف أول منتج حتى يظهر هنا وفي تطبيق الموبايل."
              action={<Button size="sm">إضافة منتج</Button>}
            />
          </Tile>
          <Tile>
            <ErrorState message="حدث خطأ في الخادم، حاول مرة ثانية." onRetry={() => undefined} />
          </Tile>
        </div>
        <div className="mt-4">
          <OfflineBanner forceVisible />
        </div>
      </Section>
    </main>
  );
}
