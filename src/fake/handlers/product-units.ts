import type { FakeProduct, FakeProductUnit } from '../db/products';
import { unitsDb } from '../db/units';
import { FAKE_RATE, minorHalfUp, sypToUsdCents, toAmount } from '../money';

/**
 * v15 §7: reads and checks a product's `units` from a request, the whole list
 * (replace). Rows come as JSON (PATCH) or as Laravel multipart fields `units[0][unit_id]` (POST).
 * Errors use Laravel keys (`units.1.factor`); index 0 is the base unit.
 */
type Row = Record<string, unknown>;

const PRICE = /^\d{1,9}(\.\d{1,4})?$/;
const PERCENT = /^(100(\.0{1,2})?|\d{1,2}(\.\d{1,2})?)$/;

/** `units[0][unit_id]=4` multipart fields → rows; undefined when the form sent no units. */
export function unitRowsFromForm(form: FormData): Row[] | undefined {
  const rows: Row[] = [];
  form.forEach((value, key) => {
    const match = /^units\[(\d+)\]\[(\w+)\]$/.exec(key);
    if (!match || typeof value !== 'string') return;
    const index = Number.parseInt(match[1] ?? '0', 10);
    const row = (rows[index] ??= {});
    row[match[2] ?? ''] = value;
  });
  return rows.length > 0 ? rows : undefined;
}

const text = (value: unknown) =>
  typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '';
const truthy = (value: unknown) => value === true || value === '1' || value === 'true';

export function readUnits(
  rows: unknown,
  currency: 'usd' | 'syp',
  existing: FakeProduct | null,
): { units: FakeProductUnit[] } | { errors: Record<string, string[]> } {
  const errors: Record<string, string[]> = {};
  if (!Array.isArray(rows)) return { errors: { units: ['الوحدات غير صالحة.'] } };
  const list = rows.filter((row): row is Row => typeof row === 'object' && row !== null);
  if (list.length === 0) return { units: [] };
  if (list.length > 3) errors['units'] = ['وحدة أساسية ووحدتان إضافيتان على الأكثر.'];
  const bases = list.filter((row) => truthy(row['is_base']));
  if (bases.length !== 1 || !truthy(list[0]?.['is_base']))
    errors['units.0.unit_id'] = ['اختر وحدة أساسية واحدة.'];
  const seen = new Set<number>();
  const factors = new Set<number>();
  let nextId = Math.max(0, ...(existing?.units ?? []).map((u) => u.id)) + 1;
  if (nextId === 1) nextId = (existing?.id ?? 900) * 100 + 1;
  const units = list.map((row, index): FakeProductUnit => {
    const at = (field: string) => `units.${String(index)}.${field}`;
    const unitId = Number.parseInt(text(row['unit_id']), 10);
    const unit = unitsDb.find(unitId);
    const old = existing?.units?.find((u) => u.unit_id === unitId);
    if (!unit) errors[at('unit_id')] = ['اختر الوحدة.'];
    else if (!unit.is_active && !old) errors[at('unit_id')] = ['هذه الوحدة موقوفة.'];
    else if (seen.has(unitId)) errors[at('unit_id')] = ['الوحدة مكررة.'];
    seen.add(unitId);
    const isBase = index === 0;
    const factor = isBase ? 1 : Number.parseInt(text(row['factor']), 10);
    if (!isBase && (!/^\d{1,6}$/.test(text(row['factor'])) || factor < 2))
      errors[at('factor')] = ['المعامل عدد صحيح من 2 فأكثر.'];
    else if (!isBase && factors.has(factor)) errors[at('factor')] = ['لا يتكرر المعامل بين الوحدات.'];
    factors.add(factor);
    if (isBase) return { id: old?.id ?? nextId++, unit_id: unitId, factor: 1, is_base: true };
    // v15: a field left out keeps the unit's old value; a new unit's missing price is unknown ('0').
    const price = (field: string, tier: 'first' | 'second') => {
      if (!(field in row)) return old?.prices?.[tier] ?? '0';
      const value = text(row[field]);
      if (value === '') return '0'; // not known yet
      if (!PRICE.test(value)) {
        errors[at(field)] = ['السعر يجب أن يكون رقماً موجباً.'];
        return '0';
      }
      const usdCents = currency === 'syp' ? sypToUsdCents(minorHalfUp(value), FAKE_RATE) : minorHalfUp(value);
      return toAmount(usdCents);
    };
    const percent = (field: string) => {
      const value = text(row[field]);
      if (value === '') return null;
      if (!PERCENT.test(value)) errors[at(field)] = ['أقصى خصم لازم يكون بين 0 و 100.'];
      return value;
    };
    const barcode = text(row['barcode']);
    return {
      id: old?.id ?? nextId++,
      unit_id: unitId,
      factor,
      is_base: false,
      prices: { first: price('first_price', 'first'), second: price('second_price', 'second') },
      barcode: barcode === '' ? null : barcode,
      max_discount: {
        first: percent('first_max_discount_percent'),
        second: percent('second_max_discount_percent'),
      },
    };
  });
  return Object.keys(errors).length > 0 ? { errors } : { units };
}
