import { Pill } from '@/core/ui/pill';
import type { InvoiceSummary } from '../api/schemas';
import { invoicesCopy } from '../copy';

/** The server's status label; colour by status (unknown statuses stay neutral). */
export function InvoiceStatusPill({ invoice }: { invoice: Pick<InvoiceSummary, 'status' | 'status_label'> }) {
  const tone =
    invoice.status === 'final'
      ? 'success'
      : invoice.status === 'cancelled'
        ? 'danger'
        : invoice.status === 'replaced'
          ? 'violet'
          : 'neutral';
  return <Pill tone={tone}>{invoice.status_label}</Pill>;
}

/**
 * Paid / unpaid / partly paid (a debt paid in installments, with the server's own summary of what
 * was paid), plus "متأخرة" when overdue. An unknown status shows the server's summary only.
 */
export function PaymentPill({ payment }: { payment: InvoiceSummary['payment'] }) {
  if (payment.status === 'paid') return <Pill tone="success">{invoicesCopy.payment.paid}</Pill>;
  if (payment.status === 'unpaid' || payment.status === 'partial')
    return (
      <span className="flex flex-wrap gap-1">
        {payment.status === 'unpaid' ? (
          <Pill tone="warning">{invoicesCopy.payment.unpaid}</Pill>
        ) : (
          <>
            <Pill tone="primary">{invoicesCopy.payment.partial}</Pill>
            <span className="text-sm text-muted">{payment.summary}</span>
          </>
        )}
        {payment.is_overdue && <Pill tone="danger">{invoicesCopy.payment.overdue}</Pill>}
      </span>
    );
  return <span className="text-sm text-muted">{payment.summary}</span>;
}
