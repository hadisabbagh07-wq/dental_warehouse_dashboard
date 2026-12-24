import { z } from 'zod';
import { normaliseTypedNumber } from '@/core/utils/typed-number';
import { hasUnknownPrice, knownPrice } from './known-price';
import type { Product, ProductRequest } from '../api/schemas';
import { productsCopy } from '../copy';

const copy = productsCopy.form;

const text = (label: string) => z.string().trim().min(1, copy.required(label));
/** Prices are sent exactly as typed (USD up to 4 places, like the server's own values). */
const price = (label: string) =>
  z
    .string()
    .transform(normaliseTypedNumber)
    .pipe(
      z
        .string()
        .min(1, copy.required(label))
        .regex(/^\d{1,9}(\.\d{1,4})?$/, copy.invalidPrice),
    );
const whole = z
  .string()
  .transform(normaliseTypedNumber)
  .pipe(z.string().regex(/^\d{0,9}$/, copy.invalidWhole));

/** The product form. Price labels are passed in, because they depend on the chosen main category. */
export function productFormSchema(labels: { first: string; second: string; cost: string }) {
  return z.object({
    name: text(copy.name),
    product_code: z.string().trim(),
    manufacturer: text(copy.manufacturer),
    barcode: z.string().trim(),
    main_category_id: z.string().min(1, copy.chooseCategory),
    subcategory_id: z.string(),
    price_currency: z.enum(['usd', 'syp']),
    cost_price: price(labels.cost),
    first_price: price(labels.first),
    second_price: price(labels.second),
    initial_stock: whole,
    min_stock_alert: whole,
    is_active: z.boolean(),
  });
}

export type ProductFormInput = z.input<ReturnType<typeof productFormSchema>>;
export type ProductFormOutput = z.output<ReturnType<typeof productFormSchema>>;

export const emptyProductForm: ProductFormInput = {
  name: '',
  product_code: '',
  manufacturer: '',
  barcode: '',
  main_category_id: '',
  subcategory_id: '',
  price_currency: 'usd',
  cost_price: '',
  first_price: '',
  second_price: '',
  initial_stock: '',
  min_stock_alert: '',
  is_active: true,
};

/** Edit form: the server's own decimal strings (USD), unchanged. */
export function productToForm(product: Product): ProductFormInput {
  const { category } = product;
  return {
    name: product.name,
    product_code: product.product_code,
    manufacturer: product.manufacturer ?? '',
    barcode: product.barcode ?? '',
    main_category_id: String(category.parent?.id ?? category.id),
    subcategory_id: category.parent ? String(category.id) : '',
    price_currency: 'usd',
    // A price the server doesn't know (v14) starts empty, never "0".
    cost_price: knownPrice(product, 'cost')?.usd ?? '',
    first_price: knownPrice(product, 'first')?.usd ?? '',
    second_price: knownPrice(product, 'second')?.usd ?? '',
    initial_stock: '',
    min_stock_alert: String(product.min_stock_alert),
    is_active: product.is_active,
  };
}

/** Form values → request body. A subcategory wins over its main category. */
export function formToRequest(values: ProductFormOutput, mode: 'create' | 'edit'): ProductRequest {
  const category = values.subcategory_id === '' ? values.main_category_id : values.subcategory_id;
  return {
    name: values.name,
    product_code: values.product_code,
    manufacturer: values.manufacturer,
    barcode: values.barcode,
    category_id: Number.parseInt(category, 10),
    price_currency: values.price_currency,
    cost_price: values.cost_price,
    first_price: values.first_price,
    second_price: values.second_price,
    min_stock_alert: values.min_stock_alert === '' ? '0' : values.min_stock_alert,
    ...(mode === 'create'
      ? { initial_stock: values.initial_stock === '' ? '0' : values.initial_stock }
      : { is_active: values.is_active }),
  };
}

/**
 * `PUT` body that changes only `is_active`: every other field is sent back exactly as the server
 * gave it, prices always in USD (never SYP), so no price shifts. Null when `prices.cost` is
 * missing (it is required by PUT), and when `manufacturer` is null. Replaced by `PATCH /products/{id}` `{ is_active }` after BF-34.
 */
export function activeToggleRequest(product: Product, active: boolean): ProductRequest | null {
  const cost = product.prices.cost;
  // PUT requires both; a product imported without them waits for the is_active-only PATCH (PR C).
  // An unknown price (v14, amount 0) must not be sent back as 0 either.
  if (!cost || product.manufacturer === null || hasUnknownPrice(product)) return null;
  return {
    name: product.name,
    product_code: product.product_code,
    manufacturer: product.manufacturer,
    barcode: product.barcode ?? '',
    category_id: product.category.id,
    price_currency: 'usd',
    cost_price: cost.usd,
    first_price: product.prices.first.usd,
    second_price: product.prices.second.usd,
    min_stock_alert: String(product.min_stock_alert),
    is_active: active,
  };
}
