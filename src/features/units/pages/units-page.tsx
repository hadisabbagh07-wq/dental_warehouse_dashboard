import { Pencil, Plus, Ruler, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Card, CardHeader } from '@/core/ui/card';
import { Pill } from '@/core/ui/pill';
import { Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import { Tooltip } from '@/core/ui/tooltip';
import { useToast } from '@/core/ui/use-toast';
import type { Unit } from '../api/schemas';
import { DeleteUnitDialog } from '../components/delete-unit-dialog';
import { UnitDialog, type UnitTarget } from '../components/unit-dialog';
import { unitsCopy } from '../copy';
import { useUnits, useUpdateUnit } from '../hooks/use-units';

const copy = unitsCopy.list;
const th = 'py-2 pe-4 text-start font-medium';

/** Settings → الوحدات (proposed v15, fake-only): list, add, rename, activate / deactivate, delete if unused. */
export function UnitsPage() {
  const units = useUnits();
  const toggle = useUpdateUnit();
  const toast = useToast();
  const [editing, setEditing] = useState<UnitTarget | null>(null);
  const [removing, setRemoving] = useState<Unit | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);

  const setActive = async (unit: Unit) => {
    setToggleError(null);
    try {
      await toggle.mutateAsync({ id: unit.id, request: { is_active: !unit.is_active } });
      toast.success(unit.is_active ? copy.deactivated(unit.name) : copy.activated(unit.name));
    } catch (error) {
      setToggleError(isApiError(error) ? error.message : ar.api.invalidResponse);
    }
  };

  let body;
  if (units.isPending) {
    body = (
      <div className="flex flex-col gap-3" aria-label={ar.states.loading} role="status">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  } else if (units.isError) {
    body = (
      <ErrorState
        message={isApiError(units.error) ? units.error.message : ar.api.invalidResponse}
        onRetry={() => void units.refetch()}
        retrying={units.isFetching}
      />
    );
  } else if (units.data.length === 0) {
    body = <EmptyState icon={Ruler} title={copy.emptyTitle} description={copy.emptyBody} />;
  } else {
    body = (
      <table className="w-full text-sm">
        <caption className="sr-only">{copy.caption}</caption>
        <thead>
          <tr className="border-b border-border text-muted">
            <th scope="col" className={th}>
              {copy.name}
            </th>
            <th scope="col" className={th}>
              {copy.products}
            </th>
            <th scope="col" className={th}>
              {copy.status}
            </th>
            <th scope="col" className="py-2 text-end font-medium">
              <span className="sr-only">{copy.actions}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {units.data.map((unit) => {
            const used = (unit.products_count ?? 0) > 0;
            return (
              <tr key={unit.id} className="border-b border-border last:border-b-0">
                <th scope="row" className="py-3 pe-4 text-start font-semibold text-ink">
                  {unit.name}
                </th>
                <td className="py-3 pe-4 text-ink tabular-nums">{unit.products_count ?? ar.common.none}</td>
                <td className="py-3 pe-4">
                  <Pill tone={unit.is_active ? 'success' : 'neutral'}>
                    {unit.is_active ? copy.active : copy.inactive}
                  </Pill>
                </td>
                <td className="py-3">
                  <span className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={unit.is_active ? copy.deactivate(unit.name) : copy.activate(unit.name)}
                      disabled={toggle.isPending}
                      onClick={() => void setActive(unit)}
                    >
                      {unit.is_active ? copy.deactivateShort : copy.activateShort}
                    </Button>
                    <Button
                      variant="ghost"
                      size="iconSm"
                      aria-label={copy.rename(unit.name)}
                      onClick={() => {
                        setEditing({ unit });
                      }}
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </Button>
                    {used ? (
                      <Tooltip text={copy.removeBlocked}>
                        {(describedBy) => (
                          <Button
                            variant="ghost"
                            size="iconSm"
                            className="text-muted hover:bg-transparent aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
                            aria-label={copy.remove(unit.name)}
                            aria-disabled="true"
                            aria-describedby={describedBy}
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </Button>
                        )}
                      </Tooltip>
                    ) : (
                      <Button
                        variant="ghost"
                        size="iconSm"
                        className="text-danger-text hover:bg-danger-tint"
                        aria-label={copy.remove(unit.name)}
                        onClick={() => {
                          setRemoving(unit);
                        }}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    )}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }

  return (
    <>
      <Card className="flex flex-col gap-2">
        <CardHeader
          title={copy.title}
          description={copy.description}
          action={
            <Button
              onClick={() => {
                setEditing({ unit: null });
              }}
            >
              <Plus className="size-4" aria-hidden="true" />
              {copy.add}
            </Button>
          }
        />
        {toggleError !== null && <Alert tone="danger">{toggleError}</Alert>}
        {body}
      </Card>
      <UnitDialog
        target={editing}
        onClose={() => {
          setEditing(null);
        }}
      />
      <DeleteUnitDialog
        unit={removing}
        onClose={() => {
          setRemoving(null);
        }}
      />
    </>
  );
}
