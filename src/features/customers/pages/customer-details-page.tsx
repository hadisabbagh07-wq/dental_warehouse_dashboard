import { ArrowRight, Pencil, Trash2, UserX } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { capabilities } from '@/app/capabilities';
import { isApiError } from '@/core/api';
import { formatDate } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import { Button } from '@/core/ui/button';
import { buttonVariants } from '@/core/ui/button-variants';
import { Card, CardHeader } from '@/core/ui/card';
import { PageHeader } from '@/core/ui/page-header';
import { Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import type { Customer } from '../api/schemas';
import { CustomerAccount } from '../components/customer-account';
import { CustomerDialog } from '../components/customer-dialog';
import { CustomerPayments } from '../components/customer-payments';
import { CustomerTypePill } from '../components/customer-type-pill';
import { DeleteCustomerDialog } from '../components/delete-customer-dialog';
import { customersCopy } from '../copy';
import { useCustomer } from '../hooks/use-customers';

const copy = customersCopy.details;

function Info({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'col-span-2 flex flex-col gap-1' : 'flex flex-col gap-1'}>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-semibold text-ink">{children}</dd>
    </div>
  );
}

const orNone = (text: string | null) =>
  text === null || text === '' ? <span className="font-normal text-muted">{copy.none}</span> : text;

function CustomerInfo({ customer }: { customer: Customer }) {
  return (
    <Card>
      <CardHeader title={copy.info} />
      <dl className="grid grid-cols-3 gap-6 desktop:grid-cols-6">
        {capabilities.customerType && (
          <Info label={copy.type}>
            <CustomerTypePill type={customer.type} label={customer.type_label} />
          </Info>
        )}
        <Info label={copy.shopName}>{orNone(customer.shop_name)}</Info>
        <Info label={copy.phone}>
          {customer.phone === null || customer.phone === '' ? (
            orNone(null)
          ) : (
            <bdi dir="ltr" className="tabular-nums">
              {customer.phone}
            </bdi>
          )}
        </Info>
        <Info label={copy.address}>{orNone(customer.address)}</Info>
        <Info label={copy.since}>{formatDate(customer.created_at)}</Info>
        <Info label={copy.notes} wide>
          {orNone(customer.notes)}
        </Info>
      </dl>
    </Card>
  );
}

/** Customer page (Phase 6): details, account balance, open invoices and payments. */
export function CustomerDetailsPage() {
  const id = Number.parseInt(useParams()['id'] ?? '', 10);
  const customer = useCustomer(id);
  const navigate = useNavigate();
  const [open, setOpen] = useState<'edit' | 'delete' | null>(null);

  const back = (
    <Link to="/customers" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
      <ArrowRight className="size-4" aria-hidden="true" />
      {copy.back}
    </Link>
  );

  if (
    !Number.isSafeInteger(id) ||
    (customer.isError && isApiError(customer.error) && customer.error.is(404))
  ) {
    return (
      <>
        <PageHeader title={copy.notFoundTitle} actions={back} />
        <Card>
          <EmptyState icon={UserX} title={copy.notFoundTitle} description={copy.notFoundBody} />
        </Card>
      </>
    );
  }
  if (customer.isPending) {
    return (
      <>
        <PageHeader title={customersCopy.list.title} actions={back} />
        <div role="status" aria-label={ar.states.loading} className="flex flex-col gap-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </>
    );
  }
  if (customer.isError) {
    return (
      <>
        <PageHeader title={customersCopy.list.title} actions={back} />
        <Card>
          <ErrorState
            message={isApiError(customer.error) ? customer.error.message : ar.api.invalidResponse}
            onRetry={() => void customer.refetch()}
            retrying={customer.isFetching}
          />
        </Card>
      </>
    );
  }

  const data = customer.data;
  return (
    <>
      <PageHeader
        title={data.name}
        description={data.shop_name ?? undefined}
        actions={
          <>
            {back}
            <Button
              variant="secondary"
              onClick={() => {
                setOpen('edit');
              }}
            >
              <Pencil className="size-4" aria-hidden="true" />
              {copy.edit}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setOpen('delete');
              }}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              {copy.remove}
            </Button>
          </>
        }
      />
      <CustomerInfo customer={data} />
      <CustomerAccount customerId={data.id} />
      <CustomerPayments customerId={data.id} />
      <CustomerDialog
        target={open === 'edit' ? { customer: data } : null}
        onClose={() => {
          setOpen(null);
        }}
      />
      <DeleteCustomerDialog
        customer={open === 'delete' ? data : null}
        onClose={() => {
          setOpen(null);
        }}
        onDeleted={() => void navigate('/customers', { replace: true })}
      />
    </>
  );
}
