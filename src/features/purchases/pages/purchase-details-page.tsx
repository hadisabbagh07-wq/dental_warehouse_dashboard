import { ArrowRight, FileX2, Undo2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link, useParams } from 'react-router';
import { isApiError } from '@/core/api';
import { formatDate, formatDateTime } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import { formatRate } from '@/core/money';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { buttonVariants } from '@/core/ui/button-variants';
import { Card, CardHeader } from '@/core/ui/card';
import { Money } from '@/core/ui/money';
import { PageHeader } from '@/core/ui/page-header';
import { Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import type { PurchaseDetails } from '../api/schemas';
import { CancelPurchaseDialog } from '../components/cancel-purchase-dialog';
import { PurchaseStatusPill } from '../components/purchase-bits';
import { purchasesCopy } from '../copy';
import { usePurchase } from '../hooks/use-purchases';

const copy = purchasesCopy.details;

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-semibold text-ink">{children}</dd>
    </div>
  );
}

function currencyName(currency: string) {
  return currency === 'usd' || currency === 'syp' ? purchasesCopy.currency[currency] : currency;
}

function Lines({ purchase }: { purchase: PurchaseDetails }) {
  return (
    <Card>
      <CardHeader title={copy.lines} />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">{copy.lines}</caption>
          <thead>
            <tr className="border-b border-border text-muted">
              <th scope="col" className="py-2 text-start font-medium">
                {copy.product}
              </th>
              <th scope="col" className="py-2 text-start font-medium">
                {copy.quantity}
              </th>
              <th scope="col" className="py-2 text-start font-medium">
                {copy.unitCost}
              </th>
              <th scope="col" className="py-2 text-start font-medium">
                {copy.lineTotal}
              </th>
              <th scope="col" className="py-2 text-start font-medium">
                {copy.stockNow}
              </th>
            </tr>
          </thead>
          <tbody>
            {purchase.items.map((line) => (
              <tr key={line.id} className="border-b border-border">
                <th scope="row" className="py-3 pe-4 text-start font-normal">
                  <span className="flex flex-col items-start gap-1">
                    <Link
                      to={`/stock/${String(line.product_id)}`}
                      className="font-semibold text-ink hover:text-primary-strong hover:underline"
                    >
                      {line.product_name}
                    </Link>
                    <bdi dir="ltr" className="text-muted">
                      {line.product_code}
                    </bdi>
                  </span>
                </th>
                <td className="py-3 pe-4 font-semibold text-ink tabular-nums">{line.quantity}</td>
                <td className="py-3 pe-4">
                  <span className="flex flex-col items-start gap-1">
                    <Money className="text-ink" value={line.unit_cost.usd} currency="usd" />
                    <Money className="text-muted" value={line.unit_cost.syp} currency="syp" />
                  </span>
                </td>
                <td className="py-3 pe-4">
                  <span className="flex flex-col items-start gap-1">
                    <Money className="font-semibold text-ink" value={line.line_total.usd} currency="usd" />
                    <Money className="text-muted" value={line.line_total.syp} currency="syp" />
                  </span>
                </td>
                <td className="py-3 text-ink tabular-nums">{line.stock_quantity_now}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={3} className="pt-4 text-start text-md font-bold text-ink">
                {copy.total}
              </th>
              <td colSpan={2} className="pt-4">
                <span className="flex flex-col items-start gap-1">
                  <Money className="text-lg font-bold text-ink" value={purchase.total.usd} currency="usd" />
                  <Money className="text-muted" value={purchase.total.syp} currency="syp" />
                </span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Card>
  );
}

/** Purchase invoice (Phase 4b): supplier, lines with their costs, server totals; cancel. */
export function PurchaseDetailsPage() {
  const id = Number.parseInt(useParams()['id'] ?? '', 10);
  const purchase = usePurchase(id);
  const [confirming, setConfirming] = useState(false);

  const back = (
    <Link to="/stock/purchases" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
      <ArrowRight className="size-4" aria-hidden="true" />
      {copy.back}
    </Link>
  );

  if (
    !Number.isSafeInteger(id) ||
    (purchase.isError && isApiError(purchase.error) && purchase.error.is(404))
  ) {
    return (
      <>
        <PageHeader title={copy.notFoundTitle} actions={back} />
        <Card>
          <EmptyState icon={FileX2} title={copy.notFoundTitle} description={copy.notFoundBody} />
        </Card>
      </>
    );
  }
  if (purchase.isPending) {
    return (
      <>
        <PageHeader title={purchasesCopy.list.tableCaption} actions={back} />
        <div role="status" aria-label={ar.states.loading} className="flex flex-col gap-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </>
    );
  }
  if (purchase.isError) {
    return (
      <>
        <PageHeader title={purchasesCopy.list.tableCaption} actions={back} />
        <Card>
          <ErrorState
            message={isApiError(purchase.error) ? purchase.error.message : ar.api.invalidResponse}
            onRetry={() => void purchase.refetch()}
            retrying={purchase.isFetching}
          />
        </Card>
      </>
    );
  }

  const p = purchase.data;
  return (
    <>
      <PageHeader
        title={p.purchase_number}
        description={
          <span className="flex items-center gap-2">
            {p.supplier_name}
            <PurchaseStatusPill purchase={p} />
          </span>
        }
        actions={
          <>
            {back}
            {p.status === 'final' && (
              <Button
                variant="danger"
                onClick={() => {
                  setConfirming(true);
                }}
              >
                <Undo2 className="size-4" aria-hidden="true" />
                {copy.cancel}
              </Button>
            )}
          </>
        }
      />
      {p.cancelled_at !== null && (
        <Alert tone="warning">
          {copy.cancelledBy(p.cancelled_by?.name ?? ar.common.none, formatDateTime(p.cancelled_at))}
        </Alert>
      )}
      <Card>
        <dl className="grid grid-cols-3 gap-6 desktop:grid-cols-6">
          <Info label={copy.supplier}>{p.supplier_name}</Info>
          <Info label={copy.supplierInvoice}>
            {p.supplier_invoice_number === null ? (
              ar.common.none
            ) : (
              <bdi dir="ltr">{p.supplier_invoice_number}</bdi>
            )}
          </Info>
          <Info label={copy.date}>{formatDate(p.purchased_at)}</Info>
          <Info label={copy.currency}>{currencyName(p.currency)}</Info>
          <Info label={copy.rate}>
            <bdi className="tabular-nums">{formatRate(p.exchange_rate)}</bdi>
          </Info>
          <Info label={copy.by}>{p.user?.name ?? ar.common.none}</Info>
          {p.notes !== null && (
            <div className="col-span-3 flex flex-col gap-1 desktop:col-span-6">
              <dt className="text-sm text-muted">{copy.notes}</dt>
              <dd className="text-ink">{p.notes}</dd>
            </div>
          )}
        </dl>
      </Card>
      <Lines purchase={p} />
      {p.status === 'final' && (
        <CancelPurchaseDialog
          purchase={p}
          open={confirming}
          onClose={() => {
            setConfirming(false);
          }}
        />
      )}
    </>
  );
}
