import { ArrowRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { buttonVariants } from '@/core/ui/button-variants';
import { PageHeader } from '@/core/ui/page-header';
import { useToast } from '@/core/ui/use-toast';
import { PurchaseForm } from '../components/purchase-form';
import { purchasesCopy } from '../copy';
import { useCreatePurchase } from '../hooks/use-purchases';

/** فاتورة شراء جديدة (Phase 4b): `POST /purchases`, never retried; then its details page. */
export function NewPurchasePage() {
  const create = useCreatePurchase();
  const toast = useToast();
  const navigate = useNavigate();
  return (
    <>
      <PageHeader
        title={purchasesCopy.form.title}
        actions={
          <Link to="/stock/purchases" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
            <ArrowRight className="size-4" aria-hidden="true" />
            {purchasesCopy.details.back}
          </Link>
        }
      />
      <PurchaseForm
        pending={create.isPending}
        onSubmit={async (request) => {
          const { data, message } = await create.mutateAsync(request);
          toast.success(message);
          void navigate(`/stock/purchases/${String(data.id)}`, { replace: true });
        }}
      />
    </>
  );
}
