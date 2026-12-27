import { useState } from 'react';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { useToast } from '@/core/ui/use-toast';
import type { Unit } from '../api/schemas';
import { unitsCopy } from '../copy';
import { useDeleteUnit } from '../hooks/use-units';

const copy = unitsCopy.remove;

/** "حذف الوحدة": only offered on an unused unit; a server refusal (422) is shown as is. */
export function DeleteUnitDialog({ unit, onClose }: { unit: Unit | null; onClose: () => void }) {
  const remove = useDeleteUnit();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  const [shown, setShown] = useState(unit);
  if (unit !== null && unit !== shown) {
    setShown(unit);
    setError(null);
    setRefused(false);
  }

  const close = () => {
    if (remove.isPending) return;
    onClose();
  };

  const confirm = async () => {
    if (!shown) return;
    setError(null);
    try {
      const { message } = await remove.mutateAsync(shown.id);
      toast.success(message);
      onClose();
    } catch (failure) {
      if (isApiError(failure)) {
        setError(failure.message);
        setRefused(failure.is(422));
      } else setError(ar.api.invalidResponse);
    }
  };

  const name = shown?.name ?? '';
  return (
    <Dialog
      open={unit !== null}
      onClose={close}
      title={copy.title(name)}
      description={copy.body}
      closeLabel={ar.common.close}
    >
      <div className="flex flex-col gap-4">
        {error !== null && <Alert tone="danger">{error}</Alert>}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" disabled={remove.isPending} onClick={close}>
            {ar.common.cancel}
          </Button>
          <Button
            variant="danger"
            loading={remove.isPending}
            disabled={refused}
            onClick={() => void confirm()}
          >
            {copy.confirm(name)}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
