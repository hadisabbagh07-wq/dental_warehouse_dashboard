import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { capabilities } from '@/app/capabilities';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { TextField } from '@/core/ui/field';
import { SelectField } from '@/core/ui/select-field';
import { useToast } from '@/core/ui/use-toast';
import { CUSTOMER_TYPES, type Customer } from '../api/schemas';
import { customersCopy } from '../copy';
import { useCreateCustomer, useUpdateCustomer } from '../hooks/use-customers';
import {
  type CustomerFormInput,
  type CustomerFormOutput,
  customerFormSchema,
  customerToForm,
  formToRequest,
} from './customer-form-schema';

const copy = customersCopy.form;
const FIELDS = ['name', 'type', 'shop_name', 'phone', 'address', 'notes'] as const;
type Field = (typeof FIELDS)[number];
const isField = (key: string): key is Field => (FIELDS as readonly string[]).includes(key);

/** `null` customer = a new one. */
export interface CustomerTarget {
  customer: Customer | null;
}

interface CustomerFormProps {
  customer: Customer | null;
  onDone: (saved: Customer) => void;
  onCancel: () => void;
  onPendingChange: (pending: boolean) => void;
}

function CustomerForm({ customer, onDone, onCancel, onPendingChange }: CustomerFormProps) {
  const create = useCreateCustomer();
  const update = useUpdateCustomer(customer?.id ?? 0);
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<CustomerFormInput, unknown, CustomerFormOutput>({
    resolver: zodResolver(customerFormSchema),
    mode: 'onTouched',
    defaultValues: customerToForm(customer),
  });
  const errors = form.formState.errors;
  const pending = create.isPending || update.isPending;

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    onPendingChange(true);
    try {
      const request = formToRequest(values);
      const { data, message } = customer
        ? await update.mutateAsync(request)
        : await create.mutateAsync(request);
      toast.success(message);
      onDone(data);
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
          if (isField(key) && (key !== 'type' || capabilities.customerType)) {
            form.setError(key, { type: 'server', message }, { shouldFocus: first });
            first = false;
          } else unknown.push(message);
        }
        setFormError(unknown.length > 0 ? unknown.join(' ') : first ? error.message : null);
        return;
      }
      setFormError(error.message);
    } finally {
      onPendingChange(false);
    }
  });

  const optional = (label: string) => `${label} ${copy.optional}`;
  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(event) => void submit(event)}>
      {formError !== null && <Alert tone="danger">{formError}</Alert>}
      <TextField
        label={copy.name}
        autoComplete="off"
        error={errors.name?.message}
        {...form.register('name')}
      />
      {capabilities.customerType && (
        <SelectField
          label={copy.type}
          hint={copy.typeHint}
          error={errors.type?.message}
          options={CUSTOMER_TYPES.map((type) => ({ value: type, label: customersCopy.types[type] }))}
          {...form.register('type')}
        />
      )}
      <TextField
        label={optional(copy.shopName)}
        autoComplete="off"
        error={errors.shop_name?.message}
        {...form.register('shop_name')}
      />
      <TextField
        label={optional(copy.phone)}
        type="tel"
        dir="ltr"
        inputMode="tel"
        className="[&_input]:text-end"
        autoComplete="off"
        error={errors.phone?.message}
        {...form.register('phone')}
      />
      <TextField
        label={optional(copy.address)}
        autoComplete="off"
        error={errors.address?.message}
        {...form.register('address')}
      />
      <TextField
        label={optional(copy.notes)}
        autoComplete="off"
        error={errors.notes?.message}
        {...form.register('notes')}
      />
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={pending}>
          {ar.common.cancel}
        </Button>
        <Button type="submit" loading={pending}>
          {customer ? copy.save : copy.create}
        </Button>
      </div>
    </form>
  );
}

interface CustomerDialogProps {
  target: CustomerTarget | null;
  onClose: () => void;
  /** After a save (e.g. open the new customer's page). */
  onSaved?: (customer: Customer) => void;
}

/** "زبون جديد" / "تعديل …": name, type ([10]), shop, phone, address, notes. */
export function CustomerDialog({ target, onClose, onSaved }: CustomerDialogProps) {
  const [pending, setPending] = useState(false);
  // The title stays while the dialog closes.
  const [shown, setShown] = useState(target);
  if (target !== null && target !== shown) setShown(target);
  const customer = shown?.customer ?? null;

  return (
    <Dialog
      open={target !== null}
      onClose={() => {
        if (!pending) onClose();
      }}
      title={customer ? copy.editTitle(customer.name) : copy.newTitle}
      closeLabel={ar.common.close}
    >
      {target && (
        <CustomerForm
          key={target.customer?.id ?? 'new'}
          customer={target.customer}
          onCancel={onClose}
          onDone={(saved) => {
            onClose();
            onSaved?.(saved);
          }}
          onPendingChange={setPending}
        />
      )}
    </Dialog>
  );
}
