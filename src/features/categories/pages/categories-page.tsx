import { FolderTree } from 'lucide-react';
import { useState } from 'react';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Card } from '@/core/ui/card';
import { PageHeader } from '@/core/ui/page-header';
import { Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import type { Subcategory } from '../api/schemas';
import { CategoryDialog, type CategoryTarget } from '../components/category-dialog';
import { DeleteSubcategoryDialog } from '../components/delete-subcategory-dialog';
import { MainCategoryCard } from '../components/main-category-card';
import { categoriesCopy } from '../copy';
import { useCategoryTree } from '../hooks/use-category-tree';

const copy = categoriesCopy.page;

/** الفئات (Phase 3): the six fixed main categories with their price names, and subcategory CRUD. */
export function CategoriesPage() {
  const tree = useCategoryTree();
  const [target, setTarget] = useState<CategoryTarget | null>(null);
  const [deleting, setDeleting] = useState<Subcategory | null>(null);

  let body;
  if (tree.isPending) {
    body = (
      <div
        role="status"
        aria-label={ar.states.loading}
        className="grid grid-cols-1 gap-4 desktop:grid-cols-2"
      >
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-56 w-full" />
        ))}
      </div>
    );
  } else if (tree.isError) {
    body = (
      <Card>
        <ErrorState
          message={isApiError(tree.error) ? tree.error.message : ar.api.invalidResponse}
          onRetry={() => void tree.refetch()}
          retrying={tree.isFetching}
        />
      </Card>
    );
  } else if (tree.data.length === 0) {
    body = (
      <Card>
        <EmptyState icon={FolderTree} title={copy.emptyTitle} description={copy.emptyBody} />
      </Card>
    );
  } else {
    const mains = tree.data;
    body = (
      <div className="grid grid-cols-1 gap-4 desktop:grid-cols-2">
        {mains.map((main) => (
          <MainCategoryCard
            key={main.id}
            category={main}
            onEdit={() => {
              setTarget({ kind: 'main', category: main });
            }}
            onAddSub={() => {
              setTarget({ kind: 'new-sub', parent: main });
            }}
            onEditSub={(sub) => {
              setTarget({ kind: 'edit-sub', category: sub, parent: main });
            }}
            onDeleteSub={setDeleting}
          />
        ))}
      </div>
    );
  }

  return (
    <>
      <PageHeader title={copy.title} description={copy.description} />
      {body}
      <CategoryDialog
        target={target}
        mains={tree.data ?? []}
        onClose={() => {
          setTarget(null);
        }}
      />
      <DeleteSubcategoryDialog
        subcategory={deleting}
        onClose={() => {
          setDeleting(null);
        }}
      />
    </>
  );
}
