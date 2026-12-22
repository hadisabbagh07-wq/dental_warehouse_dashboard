import type { ReactNode } from 'react';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { cn } from '@/core/ui/cn';
import { Money } from '@/core/ui/money';
import { Skeleton } from '@/core/ui/skeleton';
import { stockCopy } from '../copy';
import { useInventory } from '../hooks/use-stock';

const copy = stockCopy.inventory;

function Tile({
  label,
  tone,
  children,
}: {
  label: string;
  tone?: 'warning' | 'danger';
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-card border border-border bg-surface p-4">
      <dt className="text-sm font-semibold text-muted">{label}</dt>
      <dd
        className={cn(
          'flex flex-col gap-1 text-2xl font-bold tabular-nums',
          tone === 'warning' && 'text-warning-text',
          tone === 'danger' && 'text-danger-text',
          tone === undefined && 'text-ink',
        )}
      >
        {children}
      </dd>
    </div>
  );
}

/** Stock page header (`GET /reports/inventory`): every number comes from the server. */
export function InventoryTiles() {
  const inventory = useInventory();
  if (inventory.isPending) {
    return (
      <div role="status" aria-label={ar.states.loading} className="grid grid-cols-4 gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24 w-full" />
        ))}
      </div>
    );
  }
  if (inventory.isError) {
    // The table below still works; the header only says it could not load.
    return (
      <p role="alert" className="rounded-tile bg-danger-tint p-4 text-sm text-danger-text">
        {isApiError(inventory.error) ? inventory.error.message : ar.api.invalidResponse}
      </p>
    );
  }
  const data = inventory.data;
  return (
    <dl aria-label={copy.label} className="grid grid-cols-4 gap-4">
      <Tile label={copy.products}>
        {data.products_total}
        <span className="text-sm font-medium text-muted">{copy.active(data.products_active)}</span>
      </Tile>
      <Tile label={copy.lowStock} tone="warning">
        {data.low_stock_count}
      </Tile>
      <Tile label={copy.outOfStock} tone="danger">
        {data.out_of_stock_count}
      </Tile>
      <Tile label={copy.value}>
        <Money value={data.stock_value.at_cost.usd} currency="usd" />
        <Money
          className="text-sm font-medium text-muted"
          value={data.stock_value.at_cost.syp}
          currency="syp"
        />
      </Tile>
    </dl>
  );
}
