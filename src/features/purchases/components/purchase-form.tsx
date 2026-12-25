import { zodResolver } from '@hookform/resolvers/zod';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { isApiError } from '@/core/api';
import { toIsoDate } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Card, CardHeader, Tile } from '@/core/ui/card';
import { CheckboxField } from '@/core/ui/checkbox-field';
import { TextField } from '@/core/ui/field';
import { Segmented } from '@/core/ui/segmented';
import { usePriceNames } from '@/features/categories/hooks/use-price-names';
import type { PurchaseRequest } from '../api/schemas';
import { purchasesCopy } from '../copy';
import { ProductPicker } from './product-picker';
import {
  emptyPurchaseForm,
  formToRequest,
  newLine,
  type PurchaseFormInput,
  type PurchaseFormOutput,
  purchaseFormSchema,
  serverFieldOf,
} from './purchase-form-schema';

const copy = purchasesCopy.form;

interface PurchaseFormProps {
  pending: boolean;
  /** Sends the request; throws the API error so the form can map 422 field errors. */
  onSubmit: (request: PurchaseRequest) => Promise<void>;
}

/** فاتورة شراء جديدة: supplier, date, currency, cost update, lines. No totals: the server sends them. */
export function PurchaseForm({ pending, onSubmit }: PurchaseFormProps) {
  const priceNamesOf = usePriceNames();
  const [today] = useState(() => toIsoDate(new Date()));
  const [formError, setFormError] = useState<string | null>(null);
  const [pickError, setPickError] = useState<string | null>(null);
  const form = useForm<PurchaseFormInput, unknown, PurchaseFormOutput>({
    resolver: zodResolver(purchaseFormSchema(today)),
    // Errors appear after the first save, then update as you type (a scanned line focuses its
    // quantity; leaving it empty to scan the next one is not an error yet).
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: emptyPurchaseForm(today),
  });
  const lines = useFieldArray({ control: form.control, name: 'lines' });
  const currency = useWatch({ control: form.control, name: 'currency' });
  const currencyName = purchasesCopy.currency[currency];
  const errors = form.formState.errors;

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      await onSubmit(formToRequest(values));
    } catch (error) {
      if (!isApiError(error)) {
        setFormError(ar.api.invalidResponse);
        return;
      }
      if (error.is(422)) {
        const unknown: string[] = [];
        let first = true;
        for (const [key, messages] of Object.entries(error.fieldErrors)) {
          const message = messages[0];
          if (message === undefined) continue;
          const field = serverFieldOf(key);
          if (field === null || field === 'lines') unknown.push(message);
          else {
            form.setError(field, { type: 'server', message }, { shouldFocus: first });
            first = false;
          }
        }
        setFormError(unknown.length > 0 ? unknown.join(' ') : first ? error.message : null);
        return;
      }
      setFormError(error.message);
    }
  });

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(event) => void submit(event)}>
      {formError !== null && <Alert tone="danger">{formError}</Alert>}
      <Card>
        <CardHeader title={copy.infoSection} />
        <div className="grid grid-cols-3 gap-4">
          <TextField
            label={copy.supplier}
            autoComplete="off"
            error={errors.supplier_name?.message}
            {...form.register('supplier_name')}
          />
          <TextField
            label={`${copy.supplierInvoice} ${copy.optional}`}
            autoComplete="off"
            dir="ltr"
            className="[&_input]:text-end"
            error={errors.supplier_invoice_number?.message}
            {...form.register('supplier_invoice_number')}
          />
          <TextField
            label={copy.date}
            type="date"
            max={today}
            error={errors.purchased_at?.message}
            {...form.register('purchased_at')}
          />
          <div className="flex flex-col items-start gap-2">
            <span aria-hidden="true" className="text-sm font-semibold text-ink">
              {copy.currency}
            </span>
            <Segmented
              label={copy.currency}
              value={currency}
              options={[
                { value: 'usd', label: purchasesCopy.currency.usd },
                { value: 'syp', label: purchasesCopy.currency.syp },
              ]}
              onChange={(value) => {
                form.setValue('currency', value);
              }}
            />
            <p className="text-sm text-muted">{copy.currencyHint}</p>
          </div>
          <CheckboxField
            className="col-span-2"
            label={copy.updateCost}
            hint={copy.updateCostHint}
            {...form.register('update_cost_price')}
          />
          <TextField
            className="col-span-3"
            label={`${copy.notes} ${copy.optional}`}
            autoComplete="off"
            error={errors.notes?.message}
            {...form.register('notes')}
          />
        </div>
      </Card>
      <Card className="flex flex-col gap-4">
        <CardHeader title={copy.linesSection} description={copy.newPricesHint} />
        <ProductPicker
          onPick={(product) => {
            setPickError(null);
            const index = lines.fields.findIndex((line) => line.product.id === product.id);
            if (index >= 0) {
              setPickError(copy.alreadyAdded(product.name));
              form.setFocus(`lines.${index}.quantity`);
              return;
            }
            lines.append(newLine(product), { focusName: `lines.${lines.fields.length}.quantity` });
          }}
        />
        {pickError !== null && <Alert tone="info">{pickError}</Alert>}
        {errors.lines?.root?.message !== undefined || errors.lines?.message !== undefined ? (
          <Alert tone="danger">{errors.lines.root?.message ?? errors.lines.message}</Alert>
        ) : null}
        {lines.fields.length === 0 ? (
          <p className="rounded-tile bg-surface-alt p-4 text-sm text-muted">{copy.noLines}</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {lines.fields.map((line, index) => {
              const names = priceNamesOf(line.product.category);
              const lineErrors = errors.lines?.[index];
              const at = <F extends 'quantity' | 'unit_cost' | 'first_price' | 'second_price'>(field: F) =>
                `lines.${index}.${field}` as const;
              return (
                <li key={line.id}>
                  <Tile
                    className="flex flex-col gap-4"
                    aria-label={copy.lineOf(line.product.name)}
                    role="group"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex flex-col gap-1">
                        <span className="font-semibold text-ink">{line.product.name}</span>
                        <span className="text-sm text-muted">
                          <bdi dir="ltr">{line.product.code}</bdi> · {copy.stockNow(line.product.stock)}
                        </span>
                      </div>
                      <Button
                        variant="ghost"
                        size="iconSm"
                        className="text-danger-text hover:bg-danger-tint"
                        aria-label={copy.removeLine(line.product.name)}
                        onClick={() => {
                          lines.remove(index);
                        }}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                    <div className="grid grid-cols-4 gap-4">
                      <TextField
                        label={copy.quantity}
                        inputMode="numeric"
                        dir="ltr"
                        className="[&_input]:text-end"
                        autoComplete="off"
                        error={lineErrors?.quantity?.message}
                        {...form.register(at('quantity'))}
                      />
                      <TextField
                        label={copy.unitCost(currencyName)}
                        inputMode="decimal"
                        dir="ltr"
                        className="[&_input]:text-end"
                        autoComplete="off"
                        error={lineErrors?.unit_cost?.message}
                        {...form.register(at('unit_cost'))}
                      />
                      <TextField
                        label={copy.newPrice(names.first, currencyName)}
                        inputMode="decimal"
                        dir="ltr"
                        className="[&_input]:text-end"
                        autoComplete="off"
                        error={lineErrors?.first_price?.message}
                        {...form.register(at('first_price'))}
                      />
                      <TextField
                        label={copy.newPrice(names.second, currencyName)}
                        inputMode="decimal"
                        dir="ltr"
                        className="[&_input]:text-end"
                        autoComplete="off"
                        error={lineErrors?.second_price?.message}
                        {...form.register(at('second_price'))}
                      />
                    </div>
                  </Tile>
                </li>
              );
            })}
          </ol>
        )}
      </Card>
      <div className="flex justify-end">
        <Button type="submit" loading={pending}>
          {copy.save}
        </Button>
      </div>
    </form>
  );
}
