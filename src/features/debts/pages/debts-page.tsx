import { Outlet } from 'react-router';
import { LinkTabs } from '@/core/ui/link-tabs';
import { PageHeader } from '@/core/ui/page-header';
import { DebtInvoicesSection } from '../components/debt-invoices-section';
import { DebtorsSection } from '../components/debtors-section';
import { DebtsSummary } from '../components/debts-summary';
import { PaymentsSection } from '../components/payments-section';
import { debtsCopy } from '../copy';

const copy = debtsCopy.page;

/** الديون (Phase 6): totals and aging, then debtors, invoices with debt, or payments. */
export function DebtsLayout() {
  return (
    <>
      <PageHeader title={copy.title} description={copy.description} />
      <DebtsSummary />
      <LinkTabs
        label={copy.sections}
        tabs={[
          { to: '/debts', label: copy.debtors, end: true },
          { to: '/debts/invoices', label: copy.invoices },
          { to: '/debts/payments', label: copy.payments },
        ]}
      />
      <Outlet />
    </>
  );
}

export const DebtorsPage = DebtorsSection;
export const DebtInvoicesPage = DebtInvoicesSection;
export const PaymentsPage = PaymentsSection;
