import { z } from 'zod';
import { normaliseTypedNumber } from '@/core/utils/typed-number';
import { knownPrice } from './known-price';
import {
  type Product,
  type ProductPatch,
  type ProductRequest,
  type ProductUnitRequest,
  RECOGNITION_TEXTS_MAX,
} from '../api/schemas';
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
/** v15 units: an extra unit holds 2 or more base units (checked as text, no maths). */
const FACTOR = /^([2-9]|[1-9]\d{1,5})$/;
const unitRow = z.object({
  unit_id: z.string().min(1, copy.units.chooseUnit),
  factor: z.string().transform(normaliseTypedNumber).pipe(z.string().regex(FACTOR, copy.units.invalidFactor)),
  first_price: z
    .string()
    .transform(normaliseTypedNumber)
    .pipe(z.string().regex(/^(\d{1,9}(\.\d{1,4})?)?$/, copy.invalidPrice)),
  second_price: z
    .string()
    .transform(normaliseTypedNumber)
    .pipe(z.string().regex(/^(\d{1,9}(\.\d{1,4})?)?$/, copy.invalidPrice)),
  barcode: z.string().trim(),
  first_max_discount_percent: z
    .string()
    .transform(normaliseTypedNumber)
    .pipe(z.string().regex(/^(100(\.0{1,2})?|\d{1,2}(\.\d{1,2})?)?$/, copy.invalidPercent)),
  second_max_discount_percent: z
    .string()
    .transform(normaliseTypedNumber)
    .pipe(z.string().regex(/^(100(\.0{1,2})?|\d{1,2}(\.\d{1,2})?)?$/, copy.invalidPercent)),
});
export type UnitRowInput = z.input<typeof unitRow>;
export const MAX_EXTRA_UNITS = 2;

/** v16: 2 to 100 characters; " | " separates the texts in Excel, so it can't be inside one. */
const recognitionText = z
  .string()
  .trim()
  .refine((text) => text === '' || (text.length >= 2 && text.length <= 100), copy.recognition.invalidLength)
  .refine((text) => !/\s\|\s/.test(text), copy.recognition.separator);

export const emptyUnitRow: UnitRowInput = {
  unit_id: '',
  factor: '',
  first_price: '',
  second_price: '',
  barcode: '',
  first_max_discount_percent: '',
  second_max_discount_percent: '',
};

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
  return z
    .object({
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
      /** v15: an empty base unit = the product has no units. */
      base_unit_id: z.string(),
      units: z.array(unitRow).max(MAX_EXTRA_UNITS),
      /** One line per text (react-hook-form lists need objects); empty lines are not sent. */
      recognition_texts: z.array(z.object({ value: recognitionText })).max(RECOGNITION_TEXTS_MAX),
    })
    .superRefine((values, ctx) => {
      if (values.units.length > 0 && values.base_unit_id === '')
        ctx.addIssue({ code: 'custom', path: ['base_unit_id'], message: copy.units.chooseBase });
      const seen = new Set([values.base_unit_id]);
      const factors = new Set<string>();
      values.units.forEach((row, index) => {
        // v15: two units can't share a factor (compared as typed text, no maths).
        if (row.factor !== '' && factors.has(row.factor))
          ctx.addIssue({
            code: 'custom',
            path: ['units', index, 'factor'],
            message: copy.units.duplicateFactor,
          });
        factors.add(row.factor);
        if (row.unit_id === '') return;
        if (seen.has(row.unit_id))
          ctx.addIssue({ code: 'custom', path: ['units', index, 'unit_id'], message: copy.units.duplicate });
        seen.add(row.unit_id);
      });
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
  base_unit_id: '',
  units: [],
  recognition_texts: [{ value: '' }],
};

/** The texts to send: the filled lines, in order. */
export const filledTexts = (rows: ProductFormInput['recognition_texts']): string[] =>
  rows.map((row) => row.value.trim()).filter((text) => text !== '');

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
    ...unitsToForm(product, currency),
    // Always one line to type in.
    recognition_texts: (product.recognition_texts.length === 0 ? [''] : product.recognition_texts).map(
      (value) => ({ value }),
    ),
  };
}

/** v15 §7: the product's units as the server sent them, prices in `currency`, unchanged. */
function unitsToForm(
  product: Product,
  currency: 'usd' | 'syp',
): Pick<ProductFormInput, 'base_unit_id' | 'units'> {
  const base = product.units.find((unit) => unit.is_base);
  return {
    base_unit_id: base ? String(base.unit_id) : '',
    units: product.units
      .filter((unit) => !unit.is_base)
      .map((unit) => ({
        unit_id: String(unit.unit_id),
        factor: String(unit.factor),
        // A price the server doesn't know starts empty, never "0".
        first_price: unit.missing_prices.includes('first') ? '' : unit.prices.first[currency],
        second_price: unit.missing_prices.includes('second') ? '' : unit.prices.second[currency],
        barcode: unit.barcode ?? '',
        first_max_discount_percent: unit.first_max_discount_percent ?? '',
        second_max_discount_percent: unit.second_max_discount_percent ?? '',
      })),
  };
}

/** v15 §7: form units → request `units` (the whole list; [] = no units). */
function unitsRequest(values: Pick<ProductFormOutput, 'base_unit_id' | 'units'>): ProductUnitRequest[] {
  if (values.base_unit_id === '') return [];
  return [
    { unit_id: Number.parseInt(values.base_unit_id, 10), factor: 1, is_base: true },
    ...values.units.map((row) => ({
      unit_id: Number.parseInt(row.unit_id, 10),
      factor: Number.parseInt(row.factor, 10),
      is_base: false,
      // v15: a price left out keeps the server's; an empty box is never sent as "".
      ...(row.first_price === '' ? {} : { first_price: row.first_price }),
      ...(row.second_price === '' ? {} : { second_price: row.second_price }),
      barcode: row.barcode === '' ? null : row.barcode,
      first_max_discount_percent:
        row.first_max_discount_percent === '' ? null : row.first_max_discount_percent,
      second_max_discount_percent:
        row.second_max_discount_percent === '' ? null : row.second_max_discount_percent,
    })),
  ];
}

/** New product: form values → `POST /products` body. A subcategory wins over its main category. */
export function formToRequest(values: ProductFormOutput): ProductRequest {
  const texts = filledTexts(values.recognition_texts);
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
    ...(values.base_unit_id === '' ? {} : { units: unitsRequest(values) }),
    ...(texts.length === 0 ? {} : { recognition_texts: texts }),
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
  // v15: the whole unit list when anything in it changed (its prices in price_currency).
  const units = unitsRequest(values);
  if (JSON.stringify(units) !== JSON.stringify(unitsRequest(unitsToForm(product, values.price_currency)))) {
    patch.units = units;
    patch.price_currency = values.price_currency;
  }
  const texts = filledTexts(values.recognition_texts);
  if (JSON.stringify(texts) !== JSON.stringify(product.recognition_texts)) patch.recognition_texts = texts;
  return patch;
}
