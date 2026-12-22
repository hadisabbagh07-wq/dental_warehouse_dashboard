import { useState } from 'react';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { useToast } from '@/core/ui/use-toast';
import type { Subcategory } from '../api/schemas';
import { categoriesCopy } from '../copy';
import { useDeleteCategory } from '../hooks/use-category-mutations';

const copy = categoriesCopy.remove;

interface DeleteSubcategoryDialogProps {
  subcategory: Subcategory | null;
  onClose: () => void;
}

/** "حذف الفئة": the server refuses while it has products (422); its message is shown as is. */
export function DeleteSubcategoryDialog({ subcategory, onClose }: DeleteSubcategoryDialogProps) {
  const remove = useDeleteCategory();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState(subcategory);
  if (subcategory !== null && subcategory !== shown) {
    setShown(subcategory);
    setError(null);
  }

  const close = () => {
    if (remove.isPending) return;
    setError(null);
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
      if (isApiError(failure)) setError(failure.fieldErrors['category']?.[0] ?? failure.message);
      else setError(ar.api.invalidResponse);
    }
  };

  const name = shown?.name ?? '';
  return (
    <Dialog
      open={subcategory !== null}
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
          <Button variant="danger" loading={remove.isPending} onClick={() => void confirm()}>
            {copy.confirm(name)}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
