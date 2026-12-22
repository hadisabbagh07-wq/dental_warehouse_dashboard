import { useState } from 'react';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { useToast } from '@/core/ui/use-toast';
import type { Customer } from '../api/schemas';
import { customersCopy } from '../copy';
import { useDeleteCustomer } from '../hooks/use-customers';

const copy = customersCopy.remove;

interface DeleteCustomerDialogProps {
  customer: Pick<Customer, 'id' | 'name'> | null;
  onClose: () => void;
  onDeleted?: () => void;
}

/** "حذف الزبون": the server refuses a customer with invoices (BF-38); its message is shown as is. */
export function DeleteCustomerDialog({ customer, onClose, onDeleted }: DeleteCustomerDialogProps) {
  const remove = useDeleteCustomer();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  // After the server refuses (4xx), deleting again cannot work: only "تراجع" stays.
  const [refused, setRefused] = useState(false);
  const [shown, setShown] = useState(customer);
  if (customer !== null && customer !== shown) {
    setShown(customer);
    setError(null);
    setRefused(false);
  }

  const close = () => {
    if (remove.isPending) return;
    setError(null);
    setRefused(false);
    onClose();
  };

  const confirm = async () => {
    if (!shown) return;
    setError(null);
    try {
      const { message } = await remove.mutateAsync(shown.id);
      toast.success(message);
      onClose();
      onDeleted?.();
    } catch (failure) {
      if (isApiError(failure)) {
        setError(failure.fieldErrors['customer']?.[0] ?? failure.message);
        setRefused(failure.kind === 'http' && failure.status !== null && failure.status < 500);
      } else setError(ar.api.invalidResponse);
    }
  };

  const name = shown?.name ?? '';
  return (
    <Dialog
      open={customer !== null}
      onClose={close}
      title={copy.title(name)}
      description={copy.body}
      closeLabel={ar.common.close}
    >
      <div className="flex flex-col gap-4">
        {error !== null && <Alert tone="danger">{error}</Alert>}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" disabled={remove.isPending} onClick={close}>
            {copy.keep}
          </Button>
          {!refused && (
            <Button variant="danger" loading={remove.isPending} onClick={() => void confirm()}>
              {copy.confirm(name)}
            </Button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
