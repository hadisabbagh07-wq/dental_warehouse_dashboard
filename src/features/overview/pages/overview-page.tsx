import { formatDate } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import { PageHeader } from '@/core/ui/page-header';
import { KpiRow } from '../components/kpi-row';
import { LowStockCard } from '../components/low-stock-card';
import { BestSellersCard, MostProfitableCard, StagnantProductsCard } from '../components/product-widgets';
import { SalesChart } from '../components/sales-chart';

/** نظرة عامة (Option B). Phase 1a–1b: KPIs, sales chart, product lists, stock alerts; debts and workers follow. */
export function OverviewPage() {
  return (
    <>
      <PageHeader title={ar.nav.overview} description={formatDate(new Date(), { weekday: true })} />
      <KpiRow />
      <SalesChart />
      <div className="grid grid-cols-2 gap-4 desktop:grid-cols-3" data-testid="overview-products">
        <BestSellersCard />
        <MostProfitableCard />
        <StagnantProductsCard className="col-span-2 desktop:col-span-1" />
      </div>
      <div className="grid grid-cols-2 gap-4 desktop:grid-cols-3">
        <LowStockCard />
      </div>
    </>
  );
}
