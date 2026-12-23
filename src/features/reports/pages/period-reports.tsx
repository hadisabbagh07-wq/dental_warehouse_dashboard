import { useState } from 'react';
import { capabilities } from '@/app/capabilities';
import type { DateRange } from '@/core/dates';
import { formatDate, formatMonthName } from '@/core/dates';
import { Alert } from '@/core/ui/alert';
import { Segmented } from '@/core/ui/segmented';
import { EmptyState } from '@/core/ui/states';
import { BarChart3 } from 'lucide-react';
import type { SeriesGroup, TopProductsSort } from '../api/schemas';
import { RangeFilter } from '../components/range-filter';
import { ReportCard, ReportState } from '../components/report-card';
import { periodText, useReportRange } from '../components/report-range';
import { ReportTable } from '../components/report-table';
import { reportsCopy } from '../copy';
import {
  useCategoriesReport,
  useCustomersReport,
  useDashboard,
  useSalesSeries,
  useSellers,
  useTopProducts,
} from '../hooks/use-reports';

const copy = reportsCopy;
const CUSTOMERS_LIMIT = 50;
const PRODUCTS_LIMIT = 20;

/** Mounts a report only once its period is valid (a custom range can be half typed). */
function WithRange({ title, render }: { title: string; render: (range: DateRange) => React.ReactNode }) {
  const { range } = useReportRange();
  if (range === null) {
    return (
      <ReportCard title={title} filters={<RangeFilter />}>
        <Alert tone="warning">{copy.range.invalid}</Alert>
      </ReportCard>
    );
  }
  return render(range);
}

function Empty({ text }: { text: string }) {
  return <EmptyState icon={BarChart3} title={text} description={copy.range.emptyHint} />;
}

function periodLabel(period: string, group: SeriesGroup): string {
  if (group === 'month') return `${formatMonthName(period)} ${period.slice(0, 4)}`;
  if (group === 'week') return copy.sales.weekOf(formatDate(period));
  return formatDate(period);
}

function SalesReport({ range }: { range: DateRange }) {
  const [group, setGroup] = useState<SeriesGroup>('day');
  const series = useSalesSeries(range, group);
  // While a new grouping loads, the previous rows stay on screen: label them with their own grouping.
  const [shownGroup, setShownGroup] = useState(group);
  if (series.data !== undefined && !series.isPlaceholderData && shownGroup !== group) setShownGroup(group);
  const totals = useDashboard(range);
  const queries = [series, totals];
  return (
    <ReportCard
      title={copy.sales.caption}
      period={periodText(range)}
      busy={series.isPlaceholderData}
      filters={
        <>
          <RangeFilter />
          {capabilities.salesSeriesGroups && (
            <Segmented
              label={copy.sales.group}
              value={group}
              onChange={setGroup}
              options={[
                { value: 'day', label: copy.sales.day },
                { value: 'week', label: copy.sales.week },
                { value: 'month', label: copy.sales.month },
              ]}
            />
          )}
        </>
      }
    >
      <ReportState queries={queries}>
        {series.data?.length === 0 ? (
          <Empty text={copy.sales.empty} />
        ) : (
          <ReportTable
            caption={copy.sales.caption}
            nameHeader={copy.sales.period}
            rows={(series.data ?? []).map((row) => ({
              key: row.period,
              name: <span className="whitespace-nowrap">{periodLabel(row.period, shownGroup)}</span>,
              row,
            }))}
            total={totals.data?.period}
          />
        )}
      </ReportState>
    </ReportCard>
  );
}

function SellersReport({ range }: { range: DateRange }) {
  const sellers = useSellers(range);
  const totals = useDashboard(range);
  const queries = [sellers, totals];
  return (
    <ReportCard
      title={copy.sellers.caption}
      period={periodText(range)}
      busy={sellers.isPlaceholderData}
      filters={<RangeFilter />}
    >
      <ReportState queries={queries}>
        {sellers.data?.length === 0 ? (
          <Empty text={copy.sellers.empty} />
        ) : (
          <ReportTable
            caption={copy.sellers.caption}
            nameHeader={copy.sellers.name}
            rows={(sellers.data ?? []).map((row) => ({
              key: String(row.seller_id),
              name: row.seller_name,
              row,
            }))}
            total={totals.data?.period}
          />
        )}
      </ReportState>
    </ReportCard>
  );
}

function CustomersReport({ range }: { range: DateRange }) {
  const customers = useCustomersReport(range, CUSTOMERS_LIMIT);
  const totals = useDashboard(range);
  const queries = [customers, totals];
  return (
    <ReportCard
      title={copy.customers.caption}
      period={periodText(range)}
      note={copy.customers.note}
      busy={customers.isPlaceholderData}
      filters={<RangeFilter />}
    >
      <ReportState queries={queries}>
        {customers.data?.length === 0 ? (
          <Empty text={copy.customers.empty} />
        ) : (
          <ReportTable
            caption={copy.customers.caption}
            nameHeader={copy.customers.name}
            rows={(customers.data ?? []).map((row) => ({
              key: String(row.customer_id),
              name: row.customer_name,
              row,
            }))}
            total={totals.data?.period}
          />
        )}
      </ReportState>
    </ReportCard>
  );
}

function CategoriesReport({ range }: { range: DateRange }) {
  const categories = useCategoriesReport(range, capabilities.categoryReport);
  const totals = useDashboard(range);
  const queries = [categories, totals];
  return (
    <ReportCard
      title={copy.categories.caption}
      period={periodText(range)}
      busy={categories.isPlaceholderData}
      filters={<RangeFilter />}
    >
      <ReportState queries={queries}>
        {categories.data?.length === 0 ? (
          <Empty text={copy.categories.empty} />
        ) : (
          <ReportTable
            caption={copy.categories.caption}
            nameHeader={copy.categories.name}
            rows={(categories.data ?? []).map((row) => ({
              key: row.category_key ?? row.category_name,
              name: row.category_name,
              row,
            }))}
            total={totals.data?.period}
          />
        )}
      </ReportState>
    </ReportCard>
  );
}

function ProductsReport({ range }: { range: DateRange }) {
  const [sort, setSort] = useState<TopProductsSort>('quantity');
  const products = useTopProducts(range, sort, PRODUCTS_LIMIT);
  const queries = [products];
  const title = copy.products.caption(sort === 'profit');
  return (
    <ReportCard
      title={title}
      period={periodText(range)}
      note={copy.products.note}
      busy={products.isPlaceholderData}
      filters={
        <>
          <RangeFilter />
          <Segmented
            label={copy.products.sort}
            value={sort}
            onChange={setSort}
            options={[
              { value: 'quantity', label: copy.products.byQuantity },
              { value: 'profit', label: copy.products.byProfit },
            ]}
          />
        </>
      }
    >
      <ReportState queries={queries}>
        {products.data?.length === 0 ? (
          <Empty text={copy.products.empty} />
        ) : (
          <ReportTable
            caption={title}
            nameHeader={copy.products.name}
            rows={(products.data ?? []).map((row, index) => ({
              key: String(row.product_id),
              name: (
                <span className="flex items-start gap-2">
                  <span className="text-muted tabular-nums">{index + 1}.</span>
                  {row.product_name}
                </span>
              ),
              row,
            }))}
          />
        )}
      </ReportState>
    </ReportCard>
  );
}

export function SalesReportPage() {
  return <WithRange title={copy.sales.caption} render={(range) => <SalesReport range={range} />} />;
}
export function SellersReportPage() {
  return <WithRange title={copy.sellers.caption} render={(range) => <SellersReport range={range} />} />;
}
export function CustomersReportPage() {
  return <WithRange title={copy.customers.caption} render={(range) => <CustomersReport range={range} />} />;
}
export function CategoriesReportPage() {
  if (!capabilities.categoryReport) {
    return (
      <ReportCard title={copy.categories.caption}>
        <Alert tone="info">{copy.categories.unavailable}</Alert>
      </ReportCard>
    );
  }
  return <WithRange title={copy.categories.caption} render={(range) => <CategoriesReport range={range} />} />;
}
export function ProductsReportPage() {
  return (
    <WithRange title={copy.products.caption(false)} render={(range) => <ProductsReport range={range} />} />
  );
}
