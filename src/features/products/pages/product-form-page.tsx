import { useNavigate, useParams } from 'react-router';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Card } from '@/core/ui/card';
import { PageHeader } from '@/core/ui/page-header';
import { Skeleton } from '@/core/ui/skeleton';
import { ErrorState } from '@/core/ui/states';
import { useToast } from '@/core/ui/use-toast';
import { useCategoryTree } from '@/features/categories/hooks/use-category-tree';
import type { Product } from '../api/schemas';
import { ProductForm } from '../components/product-form';
import { ProductNotFound } from '../components/product-not-found';
import { productsCopy } from '../copy';
import { useCreateProduct, useProduct, useUpdateProduct } from '../hooks/use-products';

const copy = productsCopy.form;

/** The save's server warnings travel to the product page, which shows them. */
const savedState = ({ warnings }: Product) => (warnings.length === 0 ? {} : { state: { warnings } });

function Loading() {
  return (
    <Card role="status" aria-label={ar.states.loading} className="flex flex-col gap-4">
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-24 w-full" />
      ))}
    </Card>
  );
}

/** "منتج جديد" (`POST /products`, multipart with up to 6 photos in `images[]`). */
export function NewProductPage() {
  const categories = useCategoryTree();
  const create = useCreateProduct();
  const navigate = useNavigate();
  const toast = useToast();
  return (
    <>
      <PageHeader title={copy.newTitle} />
      {categories.isPending ? (
        <Loading />
      ) : categories.isError ? (
        <Card>
          <ErrorState
            message={isApiError(categories.error) ? categories.error.message : ar.api.invalidResponse}
            onRetry={() => void categories.refetch()}
            retrying={categories.isFetching}
          />
        </Card>
      ) : (
        <ProductForm
          mode="create"
          categories={categories.data}
          pending={create.isPending}
          cancelTo="/products"
          onSubmit={async (request, images) => {
            const { data, message } = await create.mutateAsync({ request, images });
            toast.success(message);
            void navigate(`/products/${String(data.id)}`, savedState(data));
          }}
        />
      )}
    </>
  );
}

/** "تعديل المنتج" (`PATCH /products/{id}` with the changed fields; photos live on the product page). */
export function EditProductPage() {
  const id = Number.parseInt(useParams()['id'] ?? '', 10);
  const product = useProduct(id);
  const categories = useCategoryTree();
  const update = useUpdateProduct(id);
  const navigate = useNavigate();
  const toast = useToast();

  let body;
  if (product.isError && isApiError(product.error) && product.error.is(404)) body = <ProductNotFound />;
  else if (!Number.isSafeInteger(id)) body = <ProductNotFound />;
  else if (product.isPending || categories.isPending) body = <Loading />;
  else if (product.isError || categories.isError) {
    const error = product.error ?? categories.error;
    body = (
      <Card>
        <ErrorState
          message={isApiError(error) ? error.message : ar.api.invalidResponse}
          onRetry={() => {
            void product.refetch();
            void categories.refetch();
          }}
          retrying={product.isFetching || categories.isFetching}
        />
      </Card>
    );
  } else {
    body = (
      <ProductForm
        // A refetch after saving must not reset what the user is typing.
        key={product.data.id}
        mode="edit"
        product={product.data}
        categories={categories.data}
        pending={update.isPending}
        cancelTo={`/products/${String(id)}`}
        onSubmit={async (patch) => {
          const { data, message } = await update.mutateAsync(patch);
          toast.success(message);
          void navigate(`/products/${String(id)}`, savedState(data));
        }}
      />
    );
  }

  return (
    <>
      <PageHeader title={copy.editTitle} {...(product.data ? { description: product.data.name } : {})} />
      {body}
    </>
  );
}
