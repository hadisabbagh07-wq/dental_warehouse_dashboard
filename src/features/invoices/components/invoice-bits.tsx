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
 * Paid / unpaid, plus "متأخرة" when overdue. `partial` (old data, handoff [3]) shows the server's
 * own summary text, never a label of ours.
 */
export function PaymentPill({ payment }: { payment: InvoiceSummary['payment'] }) {
  if (payment.status === 'paid') return <Pill tone="success">{invoicesCopy.payment.paid}</Pill>;
  if (payment.status === 'unpaid')
    return (
      <span className="flex flex-wrap gap-1">
        <Pill tone="warning">{invoicesCopy.payment.unpaid}</Pill>
        {payment.is_overdue && <Pill tone="danger">{invoicesCopy.payment.overdue}</Pill>}
      </span>
    );
  return <span className="text-sm text-muted">{payment.summary}</span>;
}
