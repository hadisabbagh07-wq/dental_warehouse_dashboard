import { useState } from 'react';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { useToast } from '@/core/ui/use-toast';
import type { PurchaseDetails } from '../api/schemas';
import { purchasesCopy } from '../copy';
import { useCancelPurchase } from '../hooks/use-purchases';

const copy = purchasesCopy.details;

interface CancelPurchaseDialogProps {
  purchase: PurchaseDetails;
  open: boolean;
  onClose: () => void;
}

/**
 * "إلغاء فاتورة الشراء" (super admin): names the purchase and the stock it removes. Never
 * retried; after a refusal (e.g. 422 insufficient_stock) only "تراجع" stays.
 */
export function CancelPurchaseDialog({ purchase, open, onClose }: CancelPurchaseDialogProps) {
  const cancel = useCancelPurchase(purchase.id);
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);

  const close = () => {
    if (cancel.isPending) return;
    setError(null);
    setRefused(false);
    onClose();
  };

  const confirm = async () => {
    setError(null);
    try {
      const { message } = await cancel.mutateAsync();
      toast.success(message);
      onClose();
    } catch (failure) {
      if (isApiError(failure)) {
        setError(failure.message);
        setRefused(failure.is(422) || failure.is(403));
      } else setError(ar.api.invalidResponse);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={copy.cancelTitle(purchase.purchase_number)}
      description={copy.cancelBody}
      closeLabel={ar.common.close}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 rounded-tile bg-surface-alt p-4 text-sm">
          <p className="font-semibold text-ink">{copy.cancelEffect}</p>
          <ul className="flex flex-col gap-1">
            {purchase.items.map((line) => (
              <li key={line.id} className="flex justify-between gap-4 text-ink">
                <span>{line.product_name}</span>
                <bdi dir="ltr" className="font-semibold text-danger-text tabular-nums">
                  −{line.quantity}
                </bdi>
              </li>
            ))}
          </ul>
        </div>
        {error !== null && <Alert tone="danger">{error}</Alert>}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" disabled={cancel.isPending} onClick={close}>
            {copy.keep}
          </Button>
          <Button
            variant="danger"
            loading={cancel.isPending}
            disabled={refused}
            onClick={() => void confirm()}
          >
            {copy.cancelConfirm(purchase.purchase_number)}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
