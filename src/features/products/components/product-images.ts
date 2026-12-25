import { PRODUCT_IMAGE_MAX_BYTES, PRODUCT_IMAGE_TYPES, PRODUCT_MAX_IMAGES } from '../api/schemas';
import { productsCopy } from '../copy';

const copy = productsCopy.photos;

/**
 * Checks chosen photos before sending (the server checks again): jpg / png / webp, 4 MB each,
 * at most 6 with the `current` ones. Null when they can be sent.
 */
export function imagesProblem(files: readonly File[], current: number): string | null {
  if (files.some((f) => !(PRODUCT_IMAGE_TYPES as readonly string[]).includes(f.type))) return copy.notImage;
  if (files.some((f) => f.size > PRODUCT_IMAGE_MAX_BYTES)) return copy.tooBig;
  if (current + files.length > PRODUCT_MAX_IMAGES) return copy.tooMany(PRODUCT_MAX_IMAGES - current);
  return null;
}

/** `order` for `PATCH /products/{id}/images`: all ids, with `id` moved one place (-1 earlier, +1 later). */
export function moveImage(ids: readonly number[], id: number, step: -1 | 1): number[] {
  const order = [...ids];
  const from = order.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= order.length) return order;
  const other = order[to];
  if (other === undefined) return order;
  order[to] = id;
  order[from] = other;
  return order;
}
