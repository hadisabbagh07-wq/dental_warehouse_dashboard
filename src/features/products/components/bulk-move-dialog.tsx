import { useState } from 'react';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { SelectField } from '@/core/ui/select-field';
import { useToast } from '@/core/ui/use-toast';
import type { CategoryTree } from '@/features/categories/api/schemas';
import { productsCopy } from '../copy';
import { useBulkMoveProducts } from '../hooks/use-products';

const copy = productsCopy.bulk;

interface BulkMoveDialogProps {
  open: boolean;
  productIds: readonly number[];
  categories: CategoryTree;
  onClose: () => void;
  /** After the server moved them all. */
  onMoved: () => void;
}

/** "نقل إلى فئة" (`PATCH /products/bulk`, v14): all of them move or none; never retried. */
export function BulkMoveDialog({ open, productIds, categories, onClose, onMoved }: BulkMoveDialogProps) {
  const move = useBulkMoveProducts();
  const toast = useToast();
  const [mainId, setMainId] = useState('');
  const [subId, setSubId] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const main = categories.find((c) => String(c.id) === mainId);
  const count = productIds.length;

  const close = () => {
    if (move.isPending) return;
    setMainId('');
    setSubId('');
    setFieldError(undefined);
    setError(null);
    onClose();
  };
  const submit = async () => {
    setError(null);
    if (mainId === '') {
      setFieldError(copy.chooseCategory);
      return;
    }
    try {
      const { data, message } = await move.mutateAsync({
        product_ids: [...productIds],
        category_id: Number.parseInt(subId === '' ? mainId : subId, 10),
      });
      toast.success(`${message} ${copy.done(data.updated_count, data.category.name)}`);
      setMainId('');
      setSubId('');
      onMoved();
    } catch (caught) {
      setError(isApiError(caught) ? caught.message : ar.api.invalidResponse);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={copy.title(count)}
      description={copy.body}
      closeLabel={ar.common.close}
    >
      <form
        className="flex flex-col gap-4"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        {error !== null && <Alert tone="danger">{error}</Alert>}
        <div className="grid grid-cols-2 gap-4">
          <SelectField
            label={copy.mainCategory}
            value={mainId}
            error={fieldError}
            options={[
              { value: '', label: copy.chooseMain },
              ...categories.map((c) => ({ value: String(c.id), label: c.name })),
            ]}
            onChange={(event) => {
              setMainId(event.target.value);
              setSubId('');
              setFieldError(undefined);
            }}
          />
          <SelectField
            label={copy.subcategory}
            value={subId}
            disabled={main === undefined || main.subcategories.length === 0}
            options={[
              { value: '', label: copy.noSubcategory },
              ...(main?.subcategories ?? []).map((s) => ({ value: String(s.id), label: s.name })),
            ]}
            onChange={(event) => {
              setSubId(event.target.value);
            }}
          />
        </div>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" disabled={move.isPending} onClick={close}>
            {ar.common.cancel}
          </Button>
          <Button type="submit" loading={move.isPending}>
            {copy.confirm(count)}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
