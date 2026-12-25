import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { buttonVariants } from '@/core/ui/button-variants';
import { Card, CardHeader } from '@/core/ui/card';
import { cn } from '@/core/ui/cn';
import { Dialog } from '@/core/ui/dialog';
import { Pill } from '@/core/ui/pill';
import { useToast } from '@/core/ui/use-toast';
import { type Product, PRODUCT_IMAGE_TYPES, PRODUCT_MAX_IMAGES } from '../api/schemas';
import { productsCopy } from '../copy';
import { useProductImages } from '../hooks/use-products';
import { imagesProblem, moveImage } from './product-images';

const copy = productsCopy.photos;

/**
 * Product photos (v14, PR D): up to 6, in order. Add (`images[]`), reorder and set the main photo
 * (`PATCH …/images`), remove with a confirmation. Each answer is the whole product.
 */
export function ProductPhotos({ product }: { product: Product }) {
  const images = product.images;
  const mutations = useProductImages(product.id);
  const toast = useToast();
  const inputId = useId();
  const hintId = `${inputId}-hint`;
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  const pending = mutations.add.isPending || mutations.arrange.isPending || mutations.remove.isPending;
  const full = images.length >= PRODUCT_MAX_IMAGES;

  const run = async (action: () => Promise<{ message: string }>) => {
    setError(null);
    try {
      const { message } = await action();
      toast.success(message);
      return true;
    } catch (caught) {
      setError(isApiError(caught) ? caught.message : ar.api.invalidResponse);
      return false;
    }
  };
  const add = (files: File[]) => {
    if (files.length === 0) return;
    const problem = imagesProblem(files, images.length);
    if (problem !== null) {
      setError(problem);
      return;
    }
    void run(() => mutations.add.mutateAsync(files));
  };
  const ids = images.map((i) => i.id);
  const removed = images.findIndex((i) => i.id === removing);
  const removedImage = images[removed];

  return (
    <Card className="desktop:col-span-3">
      <CardHeader
        title={copy.title}
        description={copy.count(images.length, PRODUCT_MAX_IMAGES)}
        action={
          <div className="flex items-center gap-2">
            <input
              id={inputId}
              type="file"
              multiple
              accept={PRODUCT_IMAGE_TYPES.join(',')}
              className="peer sr-only"
              disabled={full || pending}
              aria-describedby={hintId}
              onChange={(event) => {
                add(Array.from(event.target.files ?? []));
                event.target.value = '';
              }}
            />
            <label
              htmlFor={inputId}
              aria-disabled={full || pending || undefined}
              className={cn(
                buttonVariants({ variant: 'secondary', size: 'sm' }),
                'cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus',
                (full || pending) && 'cursor-not-allowed opacity-60',
              )}
            >
              <ImagePlus className="size-4" aria-hidden="true" />
              {mutations.add.isPending ? copy.adding : copy.add}
            </label>
          </div>
        }
      />
      <p id={hintId} className="mb-4 text-sm text-muted">
        {full ? copy.full : copy.hint}
      </p>
      {error !== null && (
        <Alert tone="danger" className="mb-4">
          {error}
        </Alert>
      )}
      {images.length === 0 ? (
        <p className="text-sm text-muted">{copy.empty}</p>
      ) : (
        <ol className="grid grid-cols-3 gap-4 desktop:grid-cols-6">
          {images.map((image, index) => {
            const n = index + 1;
            return (
              <li key={image.id} className="flex flex-col gap-2">
                <img
                  src={image.url}
                  alt={copy.alt(product.name, n)}
                  className={cn(
                    'aspect-square w-full rounded-tile border object-cover',
                    image.is_primary ? 'border-primary' : 'border-border',
                  )}
                />
                {image.is_primary ? (
                  <Pill tone="primary" className="self-start">
                    {copy.primary}
                  </Pill>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="self-start px-2"
                    disabled={pending}
                    aria-label={copy.setPrimary(n)}
                    onClick={() => void run(() => mutations.arrange.mutateAsync({ primary_id: image.id }))}
                  >
                    {copy.setPrimaryShort}
                  </Button>
                )}
                <div className="flex gap-1">
                  <Button
                    variant="secondary"
                    size="iconSm"
                    aria-label={copy.moveEarlier(n)}
                    disabled={pending || index === 0}
                    onClick={() =>
                      void run(() => mutations.arrange.mutateAsync({ order: moveImage(ids, image.id, -1) }))
                    }
                  >
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="iconSm"
                    aria-label={copy.moveLater(n)}
                    disabled={pending || index === images.length - 1}
                    onClick={() =>
                      void run(() => mutations.arrange.mutateAsync({ order: moveImage(ids, image.id, 1) }))
                    }
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="iconSm"
                    className="ms-auto text-danger-text"
                    aria-label={copy.remove(n)}
                    disabled={pending}
                    onClick={() => {
                      setRemoving(image.id);
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <Dialog
        open={removedImage !== undefined}
        onClose={() => {
          if (!mutations.remove.isPending) setRemoving(null);
        }}
        title={copy.removeTitle(removed + 1)}
        description={removedImage?.is_primary ? copy.removePrimaryBody : copy.removeBody}
        closeLabel={ar.common.close}
      >
        <div className="flex flex-col gap-4">
          {removedImage && (
            <img
              src={removedImage.url}
              alt={copy.alt(product.name, removed + 1)}
              className="size-32 rounded-tile border border-border object-cover"
            />
          )}
          <div className="flex justify-end gap-3">
            <Button
              variant="secondary"
              disabled={mutations.remove.isPending}
              onClick={() => {
                setRemoving(null);
              }}
            >
              {ar.common.cancel}
            </Button>
            <Button
              variant="danger"
              loading={mutations.remove.isPending}
              onClick={() => {
                if (!removedImage) return;
                void run(() => mutations.remove.mutateAsync(removedImage.id)).then(() => {
                  setRemoving(null);
                });
              }}
            >
              {copy.remove(removed + 1)}
            </Button>
          </div>
        </div>
      </Dialog>
    </Card>
  );
}
