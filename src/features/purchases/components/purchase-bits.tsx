import { Pill } from '@/core/ui/pill';
import type { Purchase } from '../api/schemas';

/** The server's status label; colour by status (unknown statuses stay neutral). */
export function PurchaseStatusPill({ purchase }: { purchase: Pick<Purchase, 'status' | 'status_label'> }) {
  const tone =
    purchase.status === 'final' ? 'success' : purchase.status === 'cancelled' ? 'danger' : 'neutral';
  return <Pill tone={tone}>{purchase.status_label}</Pill>;
}
