import { formatDate } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import { PageHeader } from '@/core/ui/page-header';
import { KpiRow } from '../components/kpi-row';
import { SalesChart } from '../components/sales-chart';

/** نظرة عامة (Option B). Phase 1a: KPI row + sales chart; product, debt and worker widgets follow. */
export function OverviewPage() {
  return (
    <>
      <PageHeader title={ar.nav.overview} description={formatDate(new Date(), { weekday: true })} />
      <KpiRow />
      <SalesChart />
    </>
  );
}
