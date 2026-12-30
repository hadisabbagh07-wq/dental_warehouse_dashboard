import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { type FieldPath, useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { COST_PRICE_NAME, resolvePriceNames } from '@/core/pricing';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { buttonVariants } from '@/core/ui/button-variants';
import { Card, CardHeader } from '@/core/ui/card';
import { CheckboxField } from '@/core/ui/checkbox-field';
import { TextAreaField, TextField } from '@/core/ui/field';
import { FileField } from '@/core/ui/file-field';
import { Segmented } from '@/core/ui/segmented';
import { SelectField } from '@/core/ui/select-field';
import type { CategoryTree } from '@/features/categories/api/schemas';
import { type Product, PRODUCT_IMAGE_TYPES, type ProductPatch, type ProductRequest } from '../api/schemas';
import { capabilities } from '@/app/capabilities';
import { productsCopy } from '../copy';
import { imagesProblem } from './product-images';
import { ProductUnitsSection } from './product-units-section';
import { RecognitionTextsField } from './recognition-texts-field';
import {
  emptyProductForm,
  formToPatch,
  formToRequest,
  type ProductFormInput,
  type ProductFormOutput,
  productFormSchema,
  productToForm,
  unknownFields,
} from './product-form-schema';

const copy = productsCopy.form;

/** Server field names (422 `errors`) → form fields. Anything else is shown above the form. */
const SERVER_FIELDS: Record<string, FieldPath<ProductFormInput>> = {
  name: 'name',
  product_code: 'product_code',
  manufacturer: 'manufacturer',
  barcode: 'barcode',
  category_id: 'main_category_id',
  price_currency: 'price_currency',
  cost_price: 'cost_price',
  first_price: 'first_price',
  second_price: 'second_price',
  initial_stock: 'initial_stock',
  min_stock_alert: 'min_stock_alert',
  is_active: 'is_active',
  description: 'description',
  first_max_discount_percent: 'first_max_discount_percent',
  second_max_discount_percent: 'second_max_discount_percent',
};

/**
 * v15: `units.N.field` errors (N counts the base unit first) → the form's extra-unit rows.
 * The base unit row's errors go to the base unit select.
 */
const UNIT_FIELDS = [
  'unit_id',
  'factor',
  'first_price',
  'second_price',
  'barcode',
  'first_max_discount_percent',
  'second_max_discount_percent',
] as const;
function unitField(key: string): FieldPath<ProductFormInput> | undefined {
  const match = /^units\.(\d+)\.(\w+)$/.exec(key);
  if (!match) return key === 'units' ? 'base_unit_id' : undefined;
  const index = Number.parseInt(match[1] ?? '', 10);
  if (index === 0) return 'base_unit_id';
  const field = UNIT_FIELDS.find((name) => name === match[2]);
  return field === undefined ? undefined : `units.${index - 1}.${field}`;
}

/**
 * `recognition_texts.N` errors: N counts the texts sent, and empty lines are not sent, so find the
 * form line that holds the Nth text.
 */
function recognitionField(
  key: string,
  rows: ProductFormInput['recognition_texts'],
): FieldPath<ProductFormInput> | undefined {
  if (key === 'recognition_texts') return key;
  const match = /^recognition_texts\.(\d+)$/.exec(key);
  if (!match) return undefined;
  const filled = rows.flatMap((row, index) => (row.value.trim() === '' ? [] : [index]));
  const line = filled[Number.parseInt(match[1] ?? '', 10)];
  return line === undefined ? 'recognition_texts' : `recognition_texts.${line}.value`;
}

type ProductFormProps = {
  categories: CategoryTree;
  pending: boolean;
  cancelTo: string;
} & (
  | {
      mode: 'create';
      product?: undefined;
      /** `POST /products` (never retried); throws the ApiError on failure. */
      onSubmit: (request: ProductRequest, images: readonly File[]) => Promise<void>;
    }
  | {
      mode: 'edit';
      product: Product;
      /** `PATCH /products/{id}` with the changed fields only (never retried). */
      onSubmit: (patch: ProductPatch) => Promise<void>;
    }
);

/** Create / edit a product: the two selling prices are named by the chosen main category. */
export function ProductForm(props: ProductFormProps) {
  const { mode, product, categories, pending, cancelTo } = props;
  const [formError, setFormError] = useState<string | null>(null);
  const [images, setImages] = useState<File[]>([]);
  const [imageError, setImageError] = useState<string | undefined>(undefined);
  const defaults = product ? productToForm(product) : emptyProductForm;
  const [mainId, setMainId] = useState(defaults.main_category_id);
  const main = categories.find((c) => String(c.id) === mainId);
  // v14: the main category's own price names win; the key table is only a fallback.
  const names = resolvePriceNames(main, main?.key);
  const optional = unknownFields(product);
  const schema = productFormSchema(
    { first: names.first, second: names.second, cost: COST_PRICE_NAME },
    optional,
  );
  const form = useForm<ProductFormInput, unknown, ProductFormOutput>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: defaults,
  });
  const currency = useWatch({ control: form.control, name: 'price_currency' });
  const errors = form.formState.errors;

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    setImageError(undefined);
    try {
      if (props.mode === 'create') {
        const problem = imagesProblem(images, 0);
        if (problem !== null) {
          setImageError(problem);
          return;
        }
        await props.onSubmit(formToRequest(values), images);
      } else {
        const patch = formToPatch(values, props.product);
        if (Object.keys(patch).length === 0) {
          setFormError(copy.noChanges);
          return;
        }
        await props.onSubmit(patch);
      }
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
          const field =
            SERVER_FIELDS[key] ??
            unitField(key) ??
            recognitionField(key, form.getValues('recognition_texts'));
          if (key === 'image' || key.startsWith('images')) setImageError(message);
          else if (field) {
            form.setError(field, { type: 'server', message }, { shouldFocus: first });
            first = false;
          } else unknown.push(message);
        }
        if (unknown.length > 0) setFormError(unknown.join(' '));
        return;
      }
      setFormError(error.message);
    }
  });

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(event) => void submit(event)}>
      {formError !== null && <Alert tone="danger">{formError}</Alert>}
      <div className="grid grid-cols-1 gap-4 desktop:grid-cols-2">
        <Card>
          <CardHeader title={copy.infoSection} />
          <div className="grid grid-cols-2 gap-4">
            <TextField
              className="col-span-2"
              label={copy.name}
              autoComplete="off"
              error={errors.name?.message}
              {...form.register('name')}
            />
            <TextField
              label={mode === 'create' ? `${copy.code} ${copy.optional}` : copy.code}
              hint={mode === 'create' ? copy.codeHint : undefined}
              dir="ltr"
              className="[&_input]:text-end"
              autoComplete="off"
              error={errors.product_code?.message}
              {...form.register('product_code')}
            />
            <TextField
              label={
                optional.includes('manufacturer')
                  ? `${copy.manufacturer} ${copy.optional}`
                  : copy.manufacturer
              }
              autoComplete="off"
              error={errors.manufacturer?.message}
              {...form.register('manufacturer')}
            />
            <TextField
              label={`${copy.barcode} ${copy.optional}`}
              inputMode="numeric"
              dir="ltr"
              className="col-span-2 [&_input]:text-end"
              autoComplete="off"
              error={errors.barcode?.message}
              {...form.register('barcode')}
            />
            <RecognitionTextsField form={form} />
            {mode === 'edit' && (
              <TextAreaField
                className="col-span-2"
                label={`${copy.description} ${copy.optional}`}
                error={errors.description?.message}
                {...form.register('description')}
              />
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title={copy.categorySection} description={copy.priceNamesHint} />
          <div className="grid grid-cols-2 gap-4">
            <SelectField
              label={copy.mainCategory}
              error={errors.main_category_id?.message}
              options={[
                { value: '', label: copy.chooseMain },
                ...categories.map((c) => ({ value: String(c.id), label: c.name })),
              ]}
              {...form.register('main_category_id', {
                onChange: (event: { target: { value: string } }) => {
                  setMainId(event.target.value);
                  form.setValue('subcategory_id', '');
                },
              })}
            />
            <SelectField
              label={`${copy.subcategory} ${copy.optional}`}
              disabled={main === undefined || main.subcategories.length === 0}
              error={errors.subcategory_id?.message}
              options={[
                { value: '', label: copy.noSubcategory },
                ...(main?.subcategories ?? []).map((s) => ({ value: String(s.id), label: s.name })),
              ]}
              {...form.register('subcategory_id')}
            />
          </div>
        </Card>

        <Card>
          <CardHeader
            title={copy.pricesSection}
            description={
              <>
                {currency === 'syp' ? copy.pricesHintSyp : copy.pricesHintUsd}
                {product && currency !== product.price_currency && ` ${copy.currencySwitchHint}`}
              </>
            }
            action={
              <Segmented
                label={copy.currency}
                value={currency}
                options={[
                  { value: 'usd', label: copy.usd },
                  { value: 'syp', label: copy.syp },
                ]}
                onChange={(value) => {
                  form.setValue('price_currency', value, { shouldDirty: true });
                  // Edit: show the server's own amounts in that currency (nothing converted here).
                  if (product) {
                    const shown = productToForm(product, value);
                    for (const field of ['first_price', 'second_price', 'cost_price'] as const)
                      form.setValue(field, shown[field], { shouldDirty: true });
                    // Units the server knows: its own amounts in that currency too.
                    shown.units.forEach((row, index) => {
                      if (form.getValues(`units.${index}.unit_id`) !== row.unit_id) return;
                      form.setValue(`units.${index}.first_price`, row.first_price, { shouldDirty: true });
                      form.setValue(`units.${index}.second_price`, row.second_price, { shouldDirty: true });
                    });
                  }
                }}
              />
            }
          />
          <div className="grid grid-cols-3 gap-4">
            {(
              [
                ['first_price', names.first],
                ['second_price', names.second],
                ['cost_price', COST_PRICE_NAME],
              ] as const
            ).map(([field, label]) => (
              <TextField
                key={field}
                label={`${label} (${currency === 'syp' ? ar.currency.syp : '$'})`}
                inputMode="decimal"
                dir="ltr"
                className="[&_input]:text-end"
                autoComplete="off"
                hint={optional.includes(field) ? copy.unknownHint : undefined}
                error={errors[field]?.message}
                {...form.register(field)}
              />
            ))}
          </div>
          {mode === 'edit' && (
            <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
              <div>
                <h3 className="text-md font-semibold text-ink">{copy.discountSection}</h3>
                <p className="text-sm text-muted">{copy.discountHint}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {(
                  [
                    ['first_max_discount_percent', names.first],
                    ['second_max_discount_percent', names.second],
                  ] as const
                ).map(([field, label]) => (
                  <TextField
                    key={field}
                    label={copy.maxDiscount(label)}
                    inputMode="decimal"
                    dir="ltr"
                    className="[&_input]:text-end"
                    autoComplete="off"
                    error={errors[field]?.message}
                    {...form.register(field)}
                  />
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title={copy.stockSection} />
          <div className="grid grid-cols-2 gap-4">
            {mode === 'create' && (
              <TextField
                label={`${copy.initialStock} ${copy.optional}`}
                inputMode="numeric"
                dir="ltr"
                className="[&_input]:text-end"
                autoComplete="off"
                error={errors.initial_stock?.message}
                {...form.register('initial_stock')}
              />
            )}
            <TextField
              label={copy.minStock}
              hint={copy.minStockHint}
              inputMode="numeric"
              dir="ltr"
              className="[&_input]:text-end"
              autoComplete="off"
              error={errors.min_stock_alert?.message}
              {...form.register('min_stock_alert')}
            />
            {mode === 'edit' && (
              <CheckboxField label={copy.active} hint={copy.activeHint} {...form.register('is_active')} />
            )}
          </div>
        </Card>

        {capabilities.units && <ProductUnitsSection form={form} names={names} currency={currency} />}

        <Card className="desktop:col-span-2">
          <CardHeader title={copy.imageSection} />
          {product ? (
            // Photos of an existing product are managed on its page (add, order, main photo, remove).
            <p className="text-sm text-muted">
              {copy.photosOnPage}{' '}
              <Link
                to={`/products/${String(product.id)}`}
                className="font-semibold text-primary-strong underline"
              >
                {copy.photosOnPageLink}
              </Link>
            </p>
          ) : (
            <FileField
              label={`${copy.images} ${copy.optional}`}
              chooseLabel={copy.chooseImages}
              emptyText={copy.noImageChosen}
              hint={copy.imagesHint}
              accept={PRODUCT_IMAGE_TYPES.join(',')}
              multiple
              countText={copy.imagesCount}
              error={imageError}
              onFiles={(files) => {
                setImages(files);
                setImageError(imagesProblem(files, 0) ?? undefined);
              }}
            />
          )}
        </Card>
      </div>

      <div className="flex justify-end gap-3">
        <Link to={cancelTo} className={buttonVariants({ variant: 'secondary' })}>
          {ar.common.cancel}
        </Link>
        <Button type="submit" loading={pending}>
          {copy.save}
        </Button>
      </div>
    </form>
  );
}
