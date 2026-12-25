import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useId } from 'react';
import { resolvePriceNames } from '@/core/pricing';
import { Button } from '@/core/ui/button';
import { Card } from '@/core/ui/card';
import { Pill } from '@/core/ui/pill';
import { Tooltip } from '@/core/ui/tooltip';
import type { MainCategory, Subcategory } from '../api/schemas';
import { categoriesCopy } from '../copy';

const copy = categoriesCopy.page;

export function ActivePill({ active }: { active: boolean }) {
  return (
    <Pill tone={active ? 'success' : 'neutral'}>
      {active ? categoriesCopy.status.active : categoriesCopy.status.inactive}
    </Pill>
  );
}

interface MainCategoryCardProps {
  category: MainCategory;
  onEdit: () => void;
  onDelete: () => void;
  onAddSub: () => void;
  onEditSub: (sub: Subcategory) => void;
  onDeleteSub: (sub: Subcategory) => void;
}

/** One main category: its two price names (server labels win), product count and subcategories. */
export function MainCategoryCard({
  category,
  onEdit,
  onDelete,
  onAddSub,
  onEditSub,
  onDeleteSub,
}: MainCategoryCardProps) {
  const headingId = useId();
  const names = resolvePriceNames(category, category.key);
  // v14: a main category can go only once it is empty; the server checks again (422).
  const deletable = category.subcategories.length === 0 && category.products_count === 0;
  return (
    <Card aria-labelledby={headingId} className="flex flex-col gap-4">
      <header className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <h2 id={headingId} className="text-lg font-bold text-ink">
              {category.name}
            </h2>
            {!category.is_active && <ActivePill active={false} />}
          </div>
          {category.description !== null && <p className="text-sm text-muted">{category.description}</p>}
        </div>
        <span className="flex shrink-0 gap-2">
          {deletable ? (
            <Button
              variant="ghost"
              size="iconSm"
              className="text-danger-text hover:bg-danger-tint"
              aria-label={copy.deleteMainLabel(category.name)}
              onClick={onDelete}
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          ) : (
            <Tooltip text={copy.deleteMainBlocked}>
              {(describedBy) => (
                <Button
                  variant="ghost"
                  size="iconSm"
                  className="text-muted hover:bg-transparent aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
                  aria-label={copy.deleteMainLabel(category.name)}
                  aria-disabled="true"
                  aria-describedby={describedBy}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              )}
            </Tooltip>
          )}
          <Button variant="secondary" size="sm" aria-describedby={headingId} onClick={onEdit}>
            <Pencil className="size-4" aria-hidden="true" />
            {copy.editMain}
          </Button>
        </span>
      </header>
      <dl className="flex flex-wrap items-center gap-2 text-sm">
        <dt className="text-muted">{copy.priceNames}</dt>
        <dd className="flex gap-2">
          <Pill tone="primary">{names.first}</Pill>
          <Pill tone="primary">{names.second}</Pill>
        </dd>
        <dt className="sr-only">{copy.products}</dt>
        <dd className="ms-auto">
          <Pill>{copy.productsCount(category.products_count)}</Pill>
        </dd>
      </dl>
      {category.subcategories.length === 0 ? (
        <p className="rounded-tile bg-surface-alt p-4 text-sm text-muted">{copy.noSubs}</p>
      ) : (
        <table className="w-full text-sm">
          <caption className="sr-only">{copy.subcategoriesCaption(category.name)}</caption>
          <thead>
            <tr className="border-b border-border text-muted">
              <th scope="col" className="py-2 text-start font-medium">
                {copy.subcategory}
              </th>
              <th scope="col" className="py-2 text-start font-medium">
                {copy.products}
              </th>
              <th scope="col" className="py-2 text-start font-medium">
                {copy.status}
              </th>
              <th scope="col" className="py-2 text-end font-medium">
                <span className="sr-only">{copy.actions}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {category.subcategories.map((sub) => (
              <tr key={sub.id} className="border-b border-border last:border-b-0">
                <th scope="row" className="py-2 pe-4 text-start font-semibold text-ink">
                  {sub.name}
                </th>
                <td className="py-2 pe-4 text-ink tabular-nums">{sub.products_count}</td>
                <td className="py-2 pe-4">
                  <ActivePill active={sub.is_active} />
                </td>
                <td className="py-2">
                  <span className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="iconSm"
                      aria-label={copy.editSubLabel(sub.name)}
                      onClick={() => {
                        onEditSub(sub);
                      }}
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </Button>
                    {sub.products_count > 0 ? (
                      <Tooltip text={copy.deleteBlocked}>
                        {(describedBy) => (
                          <Button
                            variant="ghost"
                            size="iconSm"
                            className="text-muted hover:bg-transparent aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
                            aria-label={copy.deleteSubLabel(sub.name)}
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
                        aria-label={copy.deleteSubLabel(sub.name)}
                        onClick={() => {
                          onDeleteSub(sub);
                        }}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="mt-auto">
        <Button variant="soft" size="sm" aria-describedby={headingId} onClick={onAddSub}>
          <Plus className="size-4" aria-hidden="true" />
          {copy.addSub}
        </Button>
      </div>
    </Card>
  );
}
