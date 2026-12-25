import { useState } from 'react';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { useToast } from '@/core/ui/use-toast';
import { categoriesCopy } from '../copy';
import { useDeleteCategory } from '../hooks/use-category-mutations';

const copy = categoriesCopy.remove;

/** The category to delete: a subcategory, or (v14) an empty main category. */
export interface DeleteTarget {
  id: number;
  name: string;
  isMain: boolean;
}

interface DeleteCategoryDialogProps {
  category: DeleteTarget | null;
  onClose: () => void;
}

/** "حذف الفئة": the server refuses while it has products or subcategories (422); its message is shown as is. */
export function DeleteCategoryDialog({ category, onClose }: DeleteCategoryDialogProps) {
  const remove = useDeleteCategory();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  // After the server refuses (422), deleting again cannot work: only "إلغاء" stays.
  const [refused, setRefused] = useState(false);
  const [shown, setShown] = useState(category);
  if (category !== null && category !== shown) {
    setShown(category);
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
    } catch (failure) {
      if (isApiError(failure)) {
        setError(failure.fieldErrors['category']?.[0] ?? failure.message);
        setRefused(failure.is(422));
      } else setError(ar.api.invalidResponse);
    }
  };

  const name = shown?.name ?? '';
  return (
    <Dialog
      open={category !== null}
      onClose={close}
      title={copy.title(name)}
      description={shown?.isMain === true ? copy.mainBody : copy.body}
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
