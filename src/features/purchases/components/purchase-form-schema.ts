import { z } from 'zod';
import type { CategoryRef } from '@/features/categories/hooks/use-price-names';
import { normaliseTypedNumber } from '@/core/utils/typed-number';
import type { Product } from '@/features/products/api/schemas';
import type { PurchaseRequest } from '../api/schemas';
import { purchasesCopy } from '../copy';

const copy = purchasesCopy.form;

/** What a line shows about its product (from `GET /products` or the barcode lookup). */
export interface LineProduct {
  id: number;
  name: string;
  code: string;
  /** The product's category: its main category names the two selling prices (v14 labels). */
  category: CategoryRef;
  stock: number;
}

/** A product as a purchase line shows it. */
export const toLineProduct = (product: Product): LineProduct => ({
  id: product.id,
  name: product.name,
  code: product.product_code,
  category: product.category,
  stock: product.stock_quantity,
});

const decimal = z.string().transform(normaliseTypedNumber);
const PRICE = /^\d{1,9}(\.\d{1,4})?$/;
/** A typed price: exact decimal string, > 0 (0 is refused). */
const isPrice = (text: string) => PRICE.test(text) && /[1-9]/.test(text);

const lineSchema = z.object({
  product: z.custom<LineProduct>(),
  quantity: decimal.pipe(
    z
      .string()
      .regex(/^\d{1,6}$/, copy.quantityInvalid)
      .refine((t) => /[1-9]/.test(t), copy.quantityInvalid),
  ),
  unit_cost: decimal.pipe(z.string().min(1, copy.costRequired).refine(isPrice, copy.priceInvalid)),
  // Optional new selling prices start EMPTY; when typed they must be > 0.
  first_price: decimal.pipe(z.string().refine((t) => t === '' || isPrice(t), copy.priceInvalid)),
  second_price: decimal.pipe(z.string().refine((t) => t === '' || isPrice(t), copy.priceInvalid)),
});

/** The new purchase form. `today` (Damascus, `YYYY-MM-DD`) bounds the purchase date. */
export function purchaseFormSchema(today: string) {
  return z.object({
    supplier_name: z.string().trim().min(1, copy.supplierRequired).max(255),
    supplier_invoice_number: z.string().trim().max(100),
    purchased_at: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, copy.dateRequired)
      .refine((date) => date <= today, copy.dateFuture),
    currency: z.enum(['usd', 'syp']),
    update_cost_price: z.boolean(),
    notes: z.string().trim().max(1000),
    lines: z.array(lineSchema).min(1, copy.linesRequired),
  });
}

export type PurchaseFormInput = z.input<ReturnType<typeof purchaseFormSchema>>;
export type PurchaseFormOutput = z.output<ReturnType<typeof purchaseFormSchema>>;
export type PurchaseLineInput = PurchaseFormInput['lines'][number];

export function emptyPurchaseForm(today: string): PurchaseFormInput {
  return {
    supplier_name: '',
    supplier_invoice_number: '',
    purchased_at: today,
    currency: 'usd',
    update_cost_price: true,
    notes: '',
    lines: [],
  };
}

export function newLine(product: LineProduct): PurchaseLineInput {
  return { product, quantity: '', unit_cost: '', first_price: '', second_price: '' };
}

/** `POST /purchases` body: prices exactly as typed; empty optional fields are left out. */
export function formToRequest(values: PurchaseFormOutput): PurchaseRequest {
  return {
    supplier_name: values.supplier_name,
    ...(values.supplier_invoice_number === ''
      ? {}
      : { supplier_invoice_number: values.supplier_invoice_number }),
    purchased_at: values.purchased_at,
    currency: values.currency,
    update_cost_price: values.update_cost_price,
    ...(values.notes === '' ? {} : { notes: values.notes }),
    items: values.lines.map((line) => ({
      product_id: line.product.id,
      quantity: Number.parseInt(line.quantity, 10),
      unit_cost: line.unit_cost,
      ...(line.first_price === '' ? {} : { first_price: line.first_price }),
      ...(line.second_price === '' ? {} : { second_price: line.second_price }),
    })),
  };
}

const LINE_FIELDS = ['quantity', 'unit_cost', 'first_price', 'second_price'] as const;
const TOP_FIELDS = ['supplier_name', 'supplier_invoice_number', 'purchased_at', 'currency', 'notes'] as const;
export type ServerField =
  (typeof TOP_FIELDS)[number] | 'lines' | `lines.${number}.${(typeof LINE_FIELDS)[number]}`;

/** Maps a 422 `errors` key (`items.2.unit_cost`) to a form field, or null when unknown. */
export function serverFieldOf(key: string): ServerField | null {
  if ((TOP_FIELDS as readonly string[]).includes(key)) return key as ServerField;
  if (key === 'items') return 'lines';
  const match = /^items\.(\d+)\.(\w+)$/.exec(key);
  if (match && (LINE_FIELDS as readonly string[]).includes(match[2] ?? '')) {
    return `lines.${match[1] ?? '0'}.${match[2] ?? ''}` as ServerField;
  }
  return null;
}
