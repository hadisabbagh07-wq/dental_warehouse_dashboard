import { Printer } from 'lucide-react';
import { Outlet, useLocation } from 'react-router';
import { capabilities } from '@/app/capabilities';
import { formatDateTime } from '@/core/dates';
import { Button } from '@/core/ui/button';
import { LinkTabs } from '@/core/ui/link-tabs';
import { PageHeader } from '@/core/ui/page-header';
import { reportsCopy } from '../copy';

const copy = reportsCopy.page;

/** التقارير (Phase 9): one tab per report; the period stays in the URL when switching tabs. */
export function ReportsLayout() {
  const { search } = useLocation();
  const tabs = [
    { to: `/reports${search}`, label: copy.sales, end: true },
    { to: `/reports/sellers${search}`, label: copy.sellers },
    { to: `/reports/customers${search}`, label: copy.customers },
    ...(capabilities.categoryReport ? [{ to: `/reports/categories${search}`, label: copy.categories }] : []),
    { to: `/reports/products${search}`, label: copy.products },
    { to: `/reports/inventory${search}`, label: copy.inventory },
    { to: `/reports/debts${search}`, label: copy.debts },
  ];
  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={copy.title}
          description={copy.description}
          actions={
            <Button
              variant="secondary"
              onClick={() => {
                window.print();
              }}
            >
              <Printer aria-hidden="true" className="size-4" />
              {copy.print}
            </Button>
          }
        />
      </div>
      <p className="hidden text-sm text-muted print:block">{copy.printedAt(formatDateTime(new Date()))}</p>
      <div className="print:hidden">
        <LinkTabs label={copy.sections} tabs={tabs} />
      </div>
      <Outlet />
    </>
  );
}
