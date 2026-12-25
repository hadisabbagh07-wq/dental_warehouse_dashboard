import { FolderTree, Plus } from 'lucide-react';
import { useState } from 'react';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Button } from '@/core/ui/button';
import { Card } from '@/core/ui/card';
import { PageHeader } from '@/core/ui/page-header';
import { Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import { CategoryDialog, type CategoryTarget } from '../components/category-dialog';
import { DeleteCategoryDialog, type DeleteTarget } from '../components/delete-category-dialog';
import { MainCategoryCard } from '../components/main-category-card';
import { categoriesCopy } from '../copy';
import { useCategoryTree } from '../hooks/use-category-tree';

const copy = categoriesCopy.page;

/** الفئات: main categories with their price names (v14: add, rename labels, delete when empty) and subcategories. */
export function CategoriesPage() {
  const tree = useCategoryTree();
  const [target, setTarget] = useState<CategoryTarget | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);

  const addMain = (
    <Button
      onClick={() => {
        setTarget({ kind: 'new-main' });
      }}
    >
      <Plus className="size-4" aria-hidden="true" />
      {copy.addMain}
    </Button>
  );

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
        <EmptyState icon={FolderTree} title={copy.emptyTitle} description={copy.emptyBody} action={addMain} />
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
            onDelete={() => {
              setDeleting({ id: main.id, name: main.name, isMain: true });
            }}
            onAddSub={() => {
              setTarget({ kind: 'new-sub', parent: main });
            }}
            onEditSub={(sub) => {
              setTarget({ kind: 'edit-sub', category: sub, parent: main });
            }}
            onDeleteSub={(sub) => {
              setDeleting({ id: sub.id, name: sub.name, isMain: false });
            }}
          />
        ))}
      </div>
    );
  }

  return (
    <>
      <PageHeader title={copy.title} description={copy.description} actions={addMain} />
      {body}
      <CategoryDialog
        target={target}
        mains={tree.data ?? []}
        onClose={() => {
          setTarget(null);
        }}
      />
      <DeleteCategoryDialog
        category={deleting}
        onClose={() => {
          setDeleting(null);
        }}
      />
    </>
  );
}
