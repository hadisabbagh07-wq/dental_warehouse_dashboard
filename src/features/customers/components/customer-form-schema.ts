import { z } from 'zod';
import { normaliseTypedNumber } from '@/core/utils/typed-number';
import type { Customer, CustomerRequest } from '../api/schemas';
import { customersCopy } from '../copy';

const copy = customersCopy.form;

/** The customer form. Only the name is required (as on the server); the phone keeps digits only. */
export const customerFormSchema = z.object({
  name: z.string().trim().min(1, copy.nameRequired).max(255),
  shop_name: z.string().trim().max(255),
  phone: z
    .string()
    .transform(normaliseTypedNumber)
    .pipe(z.string().regex(/^\+?\d{0,30}$/, copy.phoneInvalid)),
  address: z.string().trim().max(255),
  notes: z.string().trim().max(1000),
});

export type CustomerFormInput = z.input<typeof customerFormSchema>;
export type CustomerFormOutput = z.output<typeof customerFormSchema>;

export function customerToForm(customer: Customer | null): CustomerFormInput {
  return {
    name: customer?.name ?? '',
    shop_name: customer?.shop_name ?? '',
    phone: customer?.phone ?? '',
    address: customer?.address ?? '',
    notes: customer?.notes ?? '',
  };
}

const orNull = (text: string) => (text === '' ? null : text);

/** `POST` / `PUT /customers` body. */
export function formToRequest(values: CustomerFormOutput): CustomerRequest {
  return {
    name: values.name,
    shop_name: orNull(values.shop_name),
    phone: values.phone,
    address: orNull(values.address),
    notes: orNull(values.notes),
  };
}
