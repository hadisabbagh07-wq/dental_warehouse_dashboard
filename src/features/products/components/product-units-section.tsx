import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useFieldArray, type UseFormReturn, useWatch } from 'react-hook-form';
import { isApiError } from '@/core/api';
import { formatSyp, formatUsd } from '@/core/money';
import { ar } from '@/core/i18n/ar';
import { Button } from '@/core/ui/button';
import { Card, CardHeader } from '@/core/ui/card';
import { TextField } from '@/core/ui/field';
import { SelectField } from '@/core/ui/select-field';
import { Skeleton } from '@/core/ui/skeleton';
import { ErrorState } from '@/core/ui/states';
import { useUnits } from '@/features/units/hooks/use-units';
import type { Product } from '../api/schemas';
import { productsCopy } from '../copy';
import {
  emptyUnitRow,
  MAX_EXTRA_UNITS,
  type ProductFormInput,
  type ProductFormOutput,
} from './product-form-schema';

const copy = productsCopy.form.units;
const numberInput = {
  inputMode: 'decimal',
  dir: 'ltr',
  className: '[&_input]:text-end',
  autoComplete: 'off',
} as const;

/**
 * Proposed v15 (fake-only): the product form's "الوحدات" section. The base unit, then up to 2 more
 * units with their factor, prices, barcode and max discounts. Suggested prices come from the
 * server (Saleh, 27 Dec) and are shown as a hint only: nothing is computed here.
 */
export function ProductUnitsSection({
  form,
  names,
  currency,
  product,
}: {
  form: UseFormReturn<ProductFormInput, unknown, ProductFormOutput>;
  names: { first: string; second: string };
  currency: 'usd' | 'syp';
  product: Product | undefined;
}) {
  const units = useUnits();
  const rows = useFieldArray({ control: form.control, name: 'units' });
  const baseId = useWatch({ control: form.control, name: 'base_unit_id' });
  const chosen = useWatch({ control: form.control, name: 'units' });
  const [open, setOpen] = useState(baseId !== '');
  const errors = form.formState.errors;

  const all = units.data ?? [];
  const nameOf = (id: string) => all.find((unit) => String(unit.id) === id)?.name ?? '';
  // Inactive units can't be picked anew, but a product already using one keeps it.
  const options = (current: string) => [
    ...all
      .filter((unit) => unit.is_active || String(unit.id) === current)
      .map((unit) => ({
        value: String(unit.id),
        label: unit.is_active ? unit.name : copy.inactive(unit.name),
      })),
  ];
  const baseName = nameOf(baseId);
  const suggestion = (unitId: string, tier: 'first' | 'second') => {
    const unit = product?.units.find((u) => !u.is_base && String(u.unit_id) === unitId);
    const pair = unit?.suggested_prices?.[tier];
    if (!pair) return undefined;
    return (
      <>
        {copy.suggested}{' '}
        {currency === 'usd' ? <bdi dir="ltr">{formatUsd(pair.usd)}</bdi> : <bdi>{formatSyp(pair.syp)}</bdi>}
      </>
    );
  };

  if (!open) {
    return (
      <Card className="desktop:col-span-2">
        <CardHeader
          title={copy.section}
          description={copy.emptyHint}
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setOpen(true);
              }}
            >
              <Plus className="size-4" aria-hidden="true" />
              {copy.open}
            </Button>
          }
        />
      </Card>
    );
  }

  // The selects need their options before they show the saved unit.
  if (units.isPending) {
    return (
      <Card className="desktop:col-span-2">
        <CardHeader title={copy.section} description={copy.hint} />
        <Skeleton className="h-24 w-full" />
      </Card>
    );
  }
  if (units.isError) {
    return (
      <Card className="desktop:col-span-2">
        <CardHeader title={copy.section} description={copy.hint} />
        <ErrorState
          message={isApiError(units.error) ? units.error.message : ar.api.invalidResponse}
          onRetry={() => void units.refetch()}
          retrying={units.isFetching}
        />
      </Card>
    );
  }

  return (
    <Card className="desktop:col-span-2">
      <CardHeader title={copy.section} description={copy.hint} />
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-4">
          <SelectField
            label={copy.base}
            error={errors.base_unit_id?.message}
            options={[{ value: '', label: copy.noBase }, ...options(baseId)]}
            {...form.register('base_unit_id')}
          />
        </div>
        {rows.fields.map((field, index) => {
          const row = chosen[index];
          const rowErrors = errors.units?.[index];
          const unitName = nameOf(row?.unit_id ?? '');
          const tierLabel = (label: string) =>
            copy.price(label, unitName, currency === 'syp' ? ar.currency.syp : '$');
          return (
            <fieldset key={field.id} className="flex flex-col gap-4 rounded-tile border border-border p-4">
              <legend className="px-2 text-sm font-semibold text-ink">{copy.extra(index + 1)}</legend>
              <div className="grid grid-cols-3 items-start gap-4">
                <SelectField
                  label={copy.unit}
                  error={rowErrors?.unit_id?.message}
                  options={[{ value: '', label: copy.pick }, ...options(row?.unit_id ?? '')]}
                  {...form.register(`units.${index}.unit_id`)}
                />
                <TextField
                  label={copy.factor(baseName === '' ? copy.base : baseName)}
                  hint={
                    unitName !== '' && baseName !== '' && row?.factor
                      ? copy.sentence(unitName, row.factor, baseName)
                      : undefined
                  }
                  {...numberInput}
                  inputMode="numeric"
                  error={rowErrors?.factor?.message}
                  {...form.register(`units.${index}.factor`)}
                />
                <div className="flex justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-danger-text hover:bg-danger-tint"
                    onClick={() => {
                      rows.remove(index);
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    {unitName === '' ? copy.removeUnnamed : copy.remove(unitName)}
                  </Button>
                </div>
                <TextField
                  label={tierLabel(names.first)}
                  hint={suggestion(row?.unit_id ?? '', 'first') ?? copy.emptyPrice}
                  {...numberInput}
                  error={rowErrors?.first_price?.message}
                  {...form.register(`units.${index}.first_price`)}
                />
                <TextField
                  label={tierLabel(names.second)}
                  hint={suggestion(row?.unit_id ?? '', 'second') ?? copy.emptyPrice}
                  {...numberInput}
                  error={rowErrors?.second_price?.message}
                  {...form.register(`units.${index}.second_price`)}
                />
                <TextField
                  label={copy.barcode(unitName)}
                  {...numberInput}
                  inputMode="numeric"
                  error={rowErrors?.barcode?.message}
                  {...form.register(`units.${index}.barcode`)}
                />
                <TextField
                  label={copy.maxDiscount(names.first, unitName)}
                  {...numberInput}
                  error={rowErrors?.first_max_discount_percent?.message}
                  {...form.register(`units.${index}.first_max_discount_percent`)}
                />
                <TextField
                  label={copy.maxDiscount(names.second, unitName)}
                  {...numberInput}
                  error={rowErrors?.second_max_discount_percent?.message}
                  {...form.register(`units.${index}.second_max_discount_percent`)}
                />
              </div>
            </fieldset>
          );
        })}
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            disabled={baseId === '' || rows.fields.length >= MAX_EXTRA_UNITS}
            onClick={() => {
              rows.append(emptyUnitRow);
            }}
          >
            <Plus className="size-4" aria-hidden="true" />
            {copy.add}
          </Button>
          {rows.fields.length >= MAX_EXTRA_UNITS && (
            <span className="text-sm text-muted">{copy.maxReached}</span>
          )}
        </div>
      </div>
    </Card>
  );
}
