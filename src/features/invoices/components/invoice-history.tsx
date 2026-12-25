import { formatDateTime } from '@/core/dates';
import { Card, CardHeader } from '@/core/ui/card';
import type { Invoice } from '../api/schemas';
import { invoicesCopy } from '../copy';

const copy = invoicesCopy.details;

type HistoryEntry = Invoice['history'][number];

/** Who did it: the user's name, or "النظام" when the server did it (`user: null`, v14). */
function historyActor(entry: HistoryEntry): string {
  return entry.user === null ? copy.historySystem : copy.historyBy(entry.user.name);
}

/**
 * "سجل العمليات" (v14 `history[]`): each cancel, edit after finalize and voided payment, with its
 * reason, who and when (Damascus time). Shown in the server's order (newest first) and with the
 * server's `action_label`.
 */
export function InvoiceHistory({ history }: { history: Invoice['history'] }) {
  return (
    <Card>
      <CardHeader title={copy.history} />
      {history.length === 0 ? (
        <p className="text-sm text-muted">{copy.historyEmpty}</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {history.map((entry, index) => (
            <li
              // The server sends no id; order and time together are stable for one invoice.
              key={`${entry.at}-${String(index)}`}
              className="flex flex-col gap-1 rounded-tile bg-surface-alt p-4 text-sm"
            >
              <span className="font-semibold text-ink">{entry.action_label}</span>
              <span className="text-ink">
                {entry.reason === null ? (
                  <span className="text-muted">{copy.historyNoReason}</span>
                ) : (
                  copy.historyReason(entry.reason)
                )}
              </span>
              <span className="text-muted">
                {historyActor(entry)} · <time dateTime={entry.at}>{formatDateTime(entry.at)}</time>
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
