import { ArrowRight, Banknote, FileX2, ListPlus, Pencil, Tags, Undo2 } from 'lucide-react';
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
import { PageHeader } from '@/core/ui/page-header';
import { Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import type { Invoice, InvoiceItem } from '../api/schemas';
import { AddItemDialog } from '../components/add-item-dialog';
import { CancelInvoiceDialog } from '../components/cancel-invoice-dialog';
import { CustomerDialog } from '../components/customer-dialog';
import { InvoiceStatusPill, PaymentPill } from '../components/invoice-bits';
import { InvoiceHistory } from '../components/invoice-history';
import { InvoiceLines } from '../components/invoice-lines';
import { InvoicePayments } from '../components/invoice-payments';
import { InvoiceReturns } from '../components/invoice-returns';
import { QuantityDialog, RemoveLineDialog } from '../components/line-dialogs';
import { PaymentStatusDialog } from '../components/payment-status-dialog';
import { PricesDialog } from '../components/prices-dialog';
import { invoicesCopy } from '../copy';
import { useInvoice } from '../hooks/use-invoices';

const copy = invoicesCopy.details;
const actions = invoicesCopy.actions;

type Open =
  | { kind: 'cancel' }
  | { kind: 'payment' }
  | { kind: 'customer' }
  | { kind: 'add' }
  | { kind: 'prices' }
  | { kind: 'quantity'; item: InvoiceItem }
  | { kind: 'remove'; item: InvoiceItem }
  | null;

function Info({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'col-span-2 flex flex-col gap-1' : 'flex flex-col gap-1'}>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-semibold text-ink">{children}</dd>
    </div>
  );
}

function InvoiceLink({ invoice }: { invoice: { id: number; invoice_number: string } }) {
  return (
    <Link to={`/invoices/${String(invoice.id)}`} className="text-primary-strong hover:underline">
      <bdi dir="ltr">{invoice.invoice_number}</bdi>
    </Link>
  );
}

function Summary({ invoice, editable, onEdit }: { invoice: Invoice; editable: boolean; onEdit: () => void }) {
  return (
    <Card>
      <CardHeader
        title={copy.customer}
        action={
          editable && (
            <Button variant="secondary" size="sm" onClick={onEdit}>
              <Pencil className="size-4" aria-hidden="true" />
              {actions.editCustomer}
            </Button>
          )
        }
      />
      <dl className="grid grid-cols-3 gap-6 desktop:grid-cols-6">
        <Info label={copy.customer} wide>
          {invoice.customer === null ? (
            <span className="text-muted">{copy.walkIn}</span>
          ) : (
            <span className="flex flex-col gap-1">
              {invoice.customer.name}
              <span className="text-sm font-normal text-muted">
                {[invoice.customer.shop_name, invoice.customer.phone]
                  .filter((part) => part !== null)
                  .join(' · ')}
              </span>
            </span>
          )}
        </Info>
        <Info label={copy.seller}>{invoice.seller.name}</Info>
        <Info label={copy.date}>{formatDateTime(invoice.finalized_at ?? invoice.created_at)}</Info>
        <Info label={copy.dueDate}>
          {invoice.payment.due_date === null ? ar.common.none : formatDate(invoice.payment.due_date)}
        </Info>
        <Info label={copy.rate}>
          <bdi className="tabular-nums">{formatRate(invoice.exchange_rate)}</bdi>
        </Info>
        {invoice.reissue.replaces !== null && (
          <Info label={copy.replaces}>
            <InvoiceLink invoice={invoice.reissue.replaces} />
            {invoice.reissue.reason_label !== null && ` (${invoice.reissue.reason_label})`}
          </Info>
        )}
        {invoice.reissue.replaced_by !== null && (
          <Info label={copy.replacedBy}>
            <InvoiceLink invoice={invoice.reissue.replaced_by} />
            {invoice.reissue.reason_label !== null && ` (${invoice.reissue.reason_label})`}
          </Info>
        )}
        <div className="col-span-3 flex flex-col gap-1 desktop:col-span-6">
          <dt className="text-sm text-muted">{copy.notes}</dt>
          <dd className="text-ink">{invoice.notes ?? <span className="text-muted">{copy.none}</span>}</dd>
        </div>
      </dl>
    </Card>
  );
}

/**
 * Top of a cancelled invoice: why it was cancelled, by whom and when, from the newest `cancel`
 * entry of `history[]` (v14 sends newest first). Older invoices may have none: title only.
 */
function CancelledNotice({ invoice }: { invoice: Invoice }) {
  const entry = invoice.history.find((row) => row.action === 'cancel');
  return (
    <Alert tone="danger" title={copy.cancelledTitle}>
      {entry !== undefined && (
        <span className="flex flex-col gap-1">
          {entry.reason !== null && <span>{copy.cancelledReason(entry.reason)}</span>}
          <span>
            {entry.user === null
              ? copy.cancelledBySystem(formatDateTime(entry.at))
              : copy.cancelledBy(entry.user.name, formatDateTime(entry.at))}
          </span>
        </span>
      )}
    </Alert>
  );
}

/**
 * Sale invoice (Phase 5): customer, seller, lines with price names and real vs selling prices
 * (super admin), payments, returns history, "سجل العمليات" (v14), replacement links, and the
 * super-admin actions.
 */
export function InvoiceDetailsPage() {
  const id = Number.parseInt(useParams()['id'] ?? '', 10);
  const invoice = useInvoice(id);
  const [open, setOpen] = useState<Open>(null);
  const close = () => {
    setOpen(null);
  };

  const back = (
    <Link to="/invoices" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
      <ArrowRight className="size-4" aria-hidden="true" />
      {copy.back}
    </Link>
  );

  if (!Number.isSafeInteger(id) || (invoice.isError && isApiError(invoice.error) && invoice.error.is(404))) {
    return (
      <>
        <PageHeader title={copy.notFoundTitle} actions={back} />
        <Card>
          <EmptyState icon={FileX2} title={copy.notFoundTitle} description={copy.notFoundBody} />
        </Card>
      </>
    );
  }
  if (invoice.isPending) {
    return (
      <>
        <PageHeader title={invoicesCopy.list.title} actions={back} />
        <div role="status" aria-label={ar.states.loading} className="flex flex-col gap-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </>
    );
  }
  if (invoice.isError) {
    return (
      <>
        <PageHeader title={invoicesCopy.list.title} actions={back} />
        <Card>
          <ErrorState
            message={isApiError(invoice.error) ? invoice.error.message : ar.api.invalidResponse}
            onRetry={() => void invoice.refetch()}
            retrying={invoice.isFetching}
          />
        </Card>
      </>
    );
  }

  const data = invoice.data;
  const editable = data.status === 'final';
  return (
    <>
      <PageHeader
        title={data.invoice_number}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <InvoiceStatusPill invoice={data} />
            {data.status === 'final' && <PaymentPill payment={data.payment} />}
          </span>
        }
        actions={
          <>
            {back}
            {editable && (
              <>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setOpen({ kind: 'payment' });
                  }}
                >
                  <Banknote className="size-4" aria-hidden="true" />
                  {actions.paymentStatus}
                </Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    setOpen({ kind: 'cancel' });
                  }}
                >
                  <Undo2 className="size-4" aria-hidden="true" />
                  {actions.cancel}
                </Button>
              </>
            )}
          </>
        }
      />
      {data.status === 'cancelled' && <CancelledNotice invoice={data} />}
      <Summary
        invoice={data}
        editable={editable}
        onEdit={() => {
          setOpen({ kind: 'customer' });
        }}
      />
      <InvoiceLines
        invoice={data}
        editable={editable}
        headerActions={
          editable && (
            <span className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setOpen({ kind: 'prices' });
                }}
              >
                <Tags className="size-4" aria-hidden="true" />
                {actions.editPrices}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setOpen({ kind: 'add' });
                }}
              >
                <ListPlus className="size-4" aria-hidden="true" />
                {actions.addItem}
              </Button>
            </span>
          )
        }
        onEditQuantity={(item) => {
          setOpen({ kind: 'quantity', item });
        }}
        onRemove={(item) => {
          setOpen({ kind: 'remove', item });
        }}
      />
      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-2">
        <InvoicePayments invoice={data} />
        <InvoiceReturns invoiceId={data.id} />
      </div>
      <InvoiceHistory history={data.history} />
      {open?.kind === 'cancel' && <CancelInvoiceDialog invoice={data} open onClose={close} />}
      {open?.kind === 'payment' && <PaymentStatusDialog invoice={data} open onClose={close} />}
      {open?.kind === 'customer' && <CustomerDialog invoice={data} onClose={close} />}
      {open?.kind === 'add' && <AddItemDialog invoice={data} onClose={close} />}
      {open?.kind === 'prices' && <PricesDialog invoice={data} onClose={close} />}
      {open?.kind === 'quantity' && <QuantityDialog invoice={data} item={open.item} onClose={close} />}
      {open?.kind === 'remove' && <RemoveLineDialog invoice={data} item={open.item} onClose={close} />}
    </>
  );
}
