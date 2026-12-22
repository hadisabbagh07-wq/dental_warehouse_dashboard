import { Pencil, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { capabilities } from '@/app/capabilities';
import { signOf } from '@/core/money';
import { Button } from '@/core/ui/button';
import { MoneyStack } from '@/core/ui/money-stack';
import type { CustomerListItem } from '../api/schemas';
import { customersCopy } from '../copy';
import { CustomerTypePill } from './customer-type-pill';

const copy = customersCopy.list;

interface CustomersTableProps {
  customers: readonly CustomerListItem[];
  onEdit: (customer: CustomerListItem) => void;
  onDelete: (customer: CustomerListItem) => void;
}

/** Customers, newest first; the name opens the account page. Debts come from the server (BF-37). */
export function CustomersTable({ customers, onEdit, onDelete }: CustomersTableProps) {
  const showType = capabilities.customerType;
  const showDebt = capabilities.customerDebt;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{copy.tableCaption}</caption>
        <thead>
          <tr className="border-b border-border text-muted">
            <th scope="col" className="py-2 pe-4 text-start font-medium">
              {copy.name}
            </th>
            {showType && (
              <th scope="col" className="py-2 pe-4 text-start font-medium">
                {copy.type}
              </th>
            )}
            <th scope="col" className="py-2 pe-4 text-start font-medium">
              {copy.phone}
            </th>
            {showDebt && (
              <th scope="col" className="py-2 pe-4 text-start font-medium">
                {copy.owes}
              </th>
            )}
            <th scope="col" className="py-2 text-end font-medium">
              <span className="sr-only">{copy.actions}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {customers.map((customer) => (
            <tr key={customer.id} className="border-b border-border last:border-b-0">
              <th scope="row" className="py-3 pe-4 text-start font-normal">
                <span className="flex flex-col items-start gap-1">
                  <Link
                    to={`/customers/${String(customer.id)}`}
                    className="font-semibold text-ink hover:text-primary-strong hover:underline"
                  >
                    {customer.name}
                  </Link>
                  {customer.shop_name !== null && customer.shop_name !== customer.name && (
                    <span className="text-muted">{customer.shop_name}</span>
                  )}
                </span>
              </th>
              {showType && (
                <td className="py-3 pe-4">
                  <CustomerTypePill type={customer.type} label={customer.type_label} />
                </td>
              )}
              <td className="py-3 pe-4 text-ink">
                {customer.phone === null || customer.phone === '' ? (
                  <span className="text-muted">—</span>
                ) : (
                  <bdi dir="ltr" className="tabular-nums">
                    {customer.phone}
                  </bdi>
                )}
              </td>
              {showDebt && (
                <td className="py-3 pe-4">
                  {customer.debt === undefined || signOf(customer.debt.usd) === 0 ? (
                    <span className="text-muted">{copy.noDebt}</span>
                  ) : (
                    <MoneyStack value={customer.debt} strong />
                  )}
                </td>
              )}
              <td className="py-3">
                <span className="flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="iconSm"
                    aria-label={copy.edit(customer.name)}
                    onClick={() => {
                      onEdit(customer);
                    }}
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="iconSm"
                    className="text-danger-text hover:bg-danger-tint"
                    aria-label={copy.remove(customer.name)}
                    onClick={() => {
                      onDelete(customer);
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
