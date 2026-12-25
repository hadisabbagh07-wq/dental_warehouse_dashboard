import { formatDate } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import { PageHeader } from '@/core/ui/page-header';
import { DebtsCard } from '../components/debts-card';
import { KpiRow } from '../components/kpi-row';
import { LowStockCard } from '../components/low-stock-card';
import { BestSellersCard, MostProfitableCard, StagnantProductsCard } from '../components/product-widgets';
import { PriceSplitCard } from '../components/price-split-card';
import { RateHistoryCard } from '../components/rate-history-card';
import { SalesChart } from '../components/sales-chart';
import { WorkersCard } from '../components/workers-card';

/**
 * نظرة عامة (Option B). Desktop: three columns; tablet (1024): two columns, wide cards span
 * the row. In RTL the first card of a row sits on the right, as in the design.
 */
export function OverviewPage() {
  return (
    <>
      <PageHeader title={ar.nav.overview} description={formatDate(new Date(), { weekday: true })} />
      <KpiRow />
      <PriceSplitCard />
      <div className="grid grid-cols-1 gap-4 desktop:grid-cols-3">
        <SalesChart className="desktop:col-span-2" />
        <RateHistoryCard />
      </div>
      <div className="grid grid-cols-2 gap-4 desktop:grid-cols-3" data-testid="overview-products">
        <BestSellersCard />
        <MostProfitableCard />
        <StagnantProductsCard className="col-span-2 desktop:col-span-1" />
      </div>
      <div className="grid grid-cols-1 gap-4 desktop:grid-cols-3">
        <DebtsCard className="desktop:col-span-2" />
        <LowStockCard />
      </div>
      <WorkersCard />
    </>
  );
}
