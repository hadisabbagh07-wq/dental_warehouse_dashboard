import { z } from 'zod';
import { normaliseTypedNumber } from '@/core/utils/typed-number';
import { knownPrice } from './known-price';
import type { Product, ProductPatch, ProductRequest } from '../api/schemas';
import { productsCopy } from '../copy';

const copy = productsCopy.form;

const text = (label: string) => z.string().trim().min(1, copy.required(label));
/** Prices are sent exactly as typed (USD up to 4 places, like the server's own values). */
const price = (label: string, optional: boolean) =>
  z
    .string()
    .transform(normaliseTypedNumber)
    .pipe(
      optional
        ? z.string().regex(/^(\d{1,9}(\.\d{1,4})?)?$/, copy.invalidPrice)
        : z
            .string()
            .min(1, copy.required(label))
            .regex(/^\d{1,9}(\.\d{1,4})?$/, copy.invalidPrice),
    );
/** Max discount: 0–100, up to 2 decimals, empty = no limit. Checked as text (no maths). */
const percent = z
  .string()
  .transform(normaliseTypedNumber)
  .pipe(z.string().regex(/^(100(\.0{1,2})?|\d{1,2}(\.\d{1,2})?)?$/, copy.invalidPercent));

/** Fields the edit form may leave empty: the server doesn't know them yet (v14), so they stay unsent. */
export type OptionalField = 'manufacturer' | 'cost_price' | 'first_price' | 'second_price';

/** The fields of `product` that the server doesn't know: they may stay empty on edit. */
export function unknownFields(product: Product | undefined): OptionalField[] {
  if (!product) return [];
  const fields: OptionalField[] = [];
  if (product.manufacturer === null) fields.push('manufacturer');
  if (knownPrice(product, 'cost') === null || !product.prices.cost) fields.push('cost_price');
  if (knownPrice(product, 'first') === null) fields.push('first_price');
  if (knownPrice(product, 'second') === null) fields.push('second_price');
  return fields;
}
const whole = z
  .string()
  .transform(normaliseTypedNumber)
  .pipe(z.string().regex(/^\d{0,9}$/, copy.invalidWhole));

/** The product form. Price labels are passed in, because they depend on the chosen main category. */
export function productFormSchema(
  labels: { first: string; second: string; cost: string },
  optional: readonly OptionalField[] = [],
) {
  const may = (field: OptionalField) => optional.includes(field);
  return z.object({
    name: text(copy.name),
    product_code: z.string().trim(),
    manufacturer: may('manufacturer') ? z.string().trim() : text(copy.manufacturer),
    barcode: z.string().trim(),
    main_category_id: z.string().min(1, copy.chooseCategory),
    subcategory_id: z.string(),
    price_currency: z.enum(['usd', 'syp']),
    cost_price: price(labels.cost, may('cost_price')),
    first_price: price(labels.first, may('first_price')),
    second_price: price(labels.second, may('second_price')),
    description: z.string().trim(),
    first_max_discount_percent: percent,
    second_max_discount_percent: percent,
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
  description: '',
  first_max_discount_percent: '',
  second_max_discount_percent: '',
  initial_stock: '',
  min_stock_alert: '',
  is_active: true,
};

/**
 * Edit form: the server's own decimal strings, unchanged, in `currency` (default: the product's own
 * pricing currency; the cost too, Saleh 2026-12-24). Switching the currency shows the server's
 * amounts in the other currency: nothing is converted here.
 */
export function productToForm(product: Product, currency = product.price_currency): ProductFormInput {
  const { category } = product;
  return {
    name: product.name,
    product_code: product.product_code,
    manufacturer: product.manufacturer ?? '',
    barcode: product.barcode ?? '',
    main_category_id: String(category.parent?.id ?? category.id),
    subcategory_id: category.parent ? String(category.id) : '',
    price_currency: currency,
    // A price the server doesn't know (v14) starts empty, never "0".
    cost_price: knownPrice(product, 'cost')?.[currency] ?? '',
    first_price: knownPrice(product, 'first')?.[currency] ?? '',
    second_price: knownPrice(product, 'second')?.[currency] ?? '',
    description: product.description ?? '',
    first_max_discount_percent: product.first_max_discount_percent ?? '',
    second_max_discount_percent: product.second_max_discount_percent ?? '',
    initial_stock: '',
    min_stock_alert: String(product.min_stock_alert),
    is_active: product.is_active,
  };
}

/** New product: form values → `POST /products` body. A subcategory wins over its main category. */
export function formToRequest(values: ProductFormOutput): ProductRequest {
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
    initial_stock: values.initial_stock === '' ? '0' : values.initial_stock,
  };
}

/**
 * `PATCH /products/{id}` body: only what differs from the product as the server sent it (v14).
 * Prices are compared with the server's amounts in the chosen currency; a currency switch sends
 * `price_currency` (alone = the server converts; with prices = the prices typed in it). An empty
 * unknown price stays unsent. Empty description / percent = `null` (cleared / no limit).
 */
export function formToPatch(values: ProductFormOutput, product: Product): ProductPatch {
  const before = productToForm(product, values.price_currency);
  const patch: ProductPatch = {};
  const changed = (key: keyof ProductFormOutput) => values[key] !== before[key];
  if (changed('name')) patch.name = values.name;
  if (changed('product_code') && values.product_code !== '') patch.product_code = values.product_code;
  if (changed('manufacturer') && values.manufacturer !== '') patch.manufacturer = values.manufacturer;
  if (changed('barcode')) patch.barcode = values.barcode;
  if (changed('main_category_id') || changed('subcategory_id')) {
    const category = values.subcategory_id === '' ? values.main_category_id : values.subcategory_id;
    patch.category_id = Number.parseInt(category, 10);
  }
  if (values.price_currency !== product.price_currency) patch.price_currency = values.price_currency;
  for (const key of ['cost_price', 'first_price', 'second_price'] as const) {
    if (changed(key) && values[key] !== '') {
      patch[key] = values[key];
      patch.price_currency = values.price_currency;
    }
  }
  if (changed('description')) patch.description = values.description === '' ? null : values.description;
  for (const key of ['first_max_discount_percent', 'second_max_discount_percent'] as const) {
    if (changed(key)) patch[key] = values[key] === '' ? null : values[key];
  }
  if (changed('min_stock_alert'))
    patch.min_stock_alert = values.min_stock_alert === '' ? '0' : values.min_stock_alert;
  if (values.is_active !== product.is_active) patch.is_active = values.is_active;
  return patch;
}
