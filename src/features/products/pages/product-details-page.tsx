import { ArrowRight, Pencil, Power, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { z } from 'zod';
import { isApiError } from '@/core/api';
import { formatDate } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import { COST_PRICE_NAME } from '@/core/pricing';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { buttonVariants } from '@/core/ui/button-variants';
import { Card, CardHeader, Tile } from '@/core/ui/card';
import { cn } from '@/core/ui/cn';
import { Dialog } from '@/core/ui/dialog';
import { Money } from '@/core/ui/money';
import { PageHeader } from '@/core/ui/page-header';
import { Pill } from '@/core/ui/pill';
import { Skeleton } from '@/core/ui/skeleton';
import { ErrorState } from '@/core/ui/states';
import { useToast } from '@/core/ui/use-toast';
import { usePriceNames } from '@/features/categories/hooks/use-price-names';
import type { Product } from '../api/schemas';
import { categoryPath } from '../components/category-path';
import { knownPrice } from '../components/known-price';
import { ActivePill } from '../components/product-bits';
import { ProductPhotos } from '../components/product-photos';
import { ProductUnitsCard } from '../components/product-units-card';
import { ProductNotFound } from '../components/product-not-found';
import { productsCopy } from '../copy';
import { useDeleteProduct, useProduct, useUpdateProduct } from '../hooks/use-products';
import { capabilities } from '@/app/capabilities';
import { StockBreakdown } from '@/core/ui/stock-breakdown';

const copy = productsCopy.details;

/** `null` = the server doesn't know this price yet ("غير محدد"); `undefined` = not sent ("—"). */
function PriceTile({ name, value }: { name: string; value: Product['prices']['first'] | null | undefined }) {
  return (
    <Tile className="flex flex-col gap-1">
      <p className="text-sm font-semibold text-muted">{name}</p>
      {value === null ? (
        <p className="text-2xl font-bold text-warning-text">{productsCopy.unknownPrice}</p>
      ) : value ? (
        <>
          <p className="text-2xl font-bold text-ink">
            <Money value={value.usd} currency="usd" />
          </p>
          <p className="text-sm text-muted">
            <Money value={value.syp} currency="syp" />
          </p>
        </>
      ) : (
        <p className="text-2xl font-bold text-muted">{ar.common.none}</p>
      )}
    </Tile>
  );
}

/** The server's `min_prices` and the percent it comes from (v14); null percent = no limit. */
function MinPrice({
  name,
  percent,
  value,
}: {
  name: string;
  percent: string | null;
  value: Product['min_prices']['first'];
}) {
  return (
    <Tile className="flex flex-col gap-1">
      <p className="text-sm font-semibold text-muted">{name}</p>
      {percent === null || value === null ? (
        <p className="text-md font-semibold text-muted">{copy.noLimit}</p>
      ) : (
        <>
          <p className="text-lg font-bold text-ink">
            <Money value={value.usd} currency="usd" />
            <span className="ms-2 text-sm font-normal text-muted">
              <Money value={value.syp} currency="syp" />
            </span>
          </p>
          <p className="text-sm text-muted">{copy.maxDiscount(percent)}</p>
        </>
      )}
    </Tile>
  );
}

function Info({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-md font-semibold text-ink">{children}</dd>
    </div>
  );
}

/** Warnings of the save that opened this page (router state, see the form page). */
function savedWarnings(state: unknown): string[] {
  const parsed = z.object({ warnings: z.array(z.string()) }).safeParse(state);
  return parsed.success ? parsed.data.warnings : [];
}

function ProductDetails({ product }: { product: Product }) {
  const names = usePriceNames()(product.category);
  return (
    <div className="grid grid-cols-1 gap-4 desktop:grid-cols-3">
      <Card className="desktop:col-span-2">
        <CardHeader title={copy.prices} />
        <div className="grid grid-cols-3 gap-4">
          <PriceTile name={names.first} value={knownPrice(product, 'first')} />
          <PriceTile name={names.second} value={knownPrice(product, 'second')} />
          <PriceTile name={COST_PRICE_NAME} value={knownPrice(product, 'cost')} />
        </div>
        {product.first_max_discount_percent === null && product.second_max_discount_percent === null ? (
          // Neither price has a limit: one line instead of two empty tiles (Saleh, 25 Dec).
          <div className="mt-4 flex items-baseline gap-3 border-t border-border pt-4">
            <h3 className="text-md font-semibold text-ink">{copy.minPrices}</h3>
            <p className="text-sm text-muted">{copy.noLimitAtAll}</p>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
            <div>
              <h3 className="text-md font-semibold text-ink">{copy.minPrices}</h3>
              <p className="text-sm text-muted">{copy.minPricesHint}</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <MinPrice
                name={names.first}
                percent={product.first_max_discount_percent}
                value={product.min_prices.first}
              />
              <MinPrice
                name={names.second}
                percent={product.second_max_discount_percent}
                value={product.min_prices.second}
              />
            </div>
          </div>
        )}
      </Card>
      <Card>
        <CardHeader title={copy.stock} />
        <dl className="grid grid-cols-2 gap-4">
          <Info label={copy.quantity}>
            <span className="flex flex-col gap-1">
              <span className="flex items-center gap-2">
                <span className="text-2xl font-bold tabular-nums">{product.stock_quantity}</span>
                {product.is_low_stock && <Pill tone="warning">{productsCopy.list.lowStock}</Pill>}
              </span>
              {capabilities.units && <StockBreakdown parts={product.stock_breakdown} />}
              {product.reserved_quantity > 0 && (
                <span className="text-sm font-normal text-muted tabular-nums">
                  {copy.reserved(product.reserved_quantity)}
                </span>
              )}
            </span>
          </Info>
          <Info label={copy.minAlert}>
            <span className="text-2xl font-bold tabular-nums">{product.min_stock_alert}</span>
          </Info>
        </dl>
      </Card>
      {capabilities.units && <ProductUnitsCard product={product} names={names} />}
      <Card className="desktop:col-span-3">
        <CardHeader title={copy.info} />
        <dl className="grid grid-cols-2 gap-4 desktop:grid-cols-3">
          <Info label={copy.code}>
            <bdi dir="ltr">{product.product_code}</bdi>
          </Info>
          <Info label={copy.manufacturer}>{product.manufacturer ?? ar.common.none}</Info>
          <Info label={copy.category}>{categoryPath(product.category)}</Info>
          <Info label={copy.barcode}>
            {product.barcode === null ? ar.common.none : <bdi dir="ltr">{product.barcode}</bdi>}
          </Info>
          <Info label={copy.createdAt}>{formatDate(product.created_at)}</Info>
          <Info label={copy.description}>{product.description ?? ar.common.none}</Info>
          <Info label={copy.recognitionTexts} className="col-span-full">
            {product.recognition_texts.length === 0 ? (
              ar.common.none
            ) : (
              <ul className="flex flex-wrap gap-2">
                {product.recognition_texts.map((text, index) => (
                  <li key={index} className="rounded-full bg-surface-alt px-3 py-1 text-sm">
                    <bdi dir="ltr">{text}</bdi>
                  </li>
                ))}
              </ul>
            )}
          </Info>
        </dl>
      </Card>
      <ProductPhotos product={product} />
    </div>
  );
}

/** Product page (Phase 2b): prices with their names, stock, info; activate / deactivate / delete. */
export function ProductDetailsPage() {
  const id = Number.parseInt(useParams()['id'] ?? '', 10);
  const product = useProduct(id);
  const update = useUpdateProduct(id);
  const remove = useDeleteProduct(id);
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const warnings = savedWarnings(location.state);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const back = (
    <Link to="/products" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
      <ArrowRight className="size-4" aria-hidden="true" />
      {copy.back}
    </Link>
  );

  if (!Number.isSafeInteger(id) || (product.isError && isApiError(product.error) && product.error.is(404))) {
    return (
      <>
        <PageHeader title={copy.notFoundTitle} actions={back} />
        <ProductNotFound />
      </>
    );
  }
  if (product.isPending) {
    return (
      <>
        <PageHeader title={productsCopy.list.title} actions={back} />
        <div role="status" aria-label={ar.states.loading} className="flex flex-col gap-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </>
    );
  }
  if (product.isError) {
    return (
      <>
        <PageHeader title={productsCopy.list.title} actions={back} />
        <Card>
          <ErrorState
            message={isApiError(product.error) ? product.error.message : ar.api.invalidResponse}
            onRetry={() => void product.refetch()}
            retrying={product.isFetching}
          />
        </Card>
      </>
    );
  }

  const p = product.data;
  const toggleActive = async () => {
    setActionError(null);
    try {
      // v14: PATCH sends only is_active (BF-34 done); nothing else changes.
      const { message } = await update.mutateAsync({ is_active: !p.is_active });
      toast.success(message);
    } catch (error) {
      setActionError(isApiError(error) ? error.message : ar.api.invalidResponse);
    }
  };
  const confirmRemove = async () => {
    setDeleteError(null);
    try {
      const { message } = await remove.mutateAsync();
      toast.success(message);
      void navigate('/products', { replace: true });
    } catch (error) {
      setDeleteError(isApiError(error) ? error.message : ar.api.invalidResponse);
    }
  };

  return (
    <>
      <PageHeader
        title={p.name}
        description={
          <span className="flex items-center gap-2">
            <bdi dir="ltr">{p.product_code}</bdi>
            <span aria-hidden="true">·</span>
            {categoryPath(p.category)}
            <ActivePill active={p.is_active} />
          </span>
        }
        actions={
          <>
            {back}
            <Button
              variant="danger"
              onClick={() => {
                setDeleteError(null);
                setConfirmDelete(true);
              }}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              {copy.remove}
            </Button>
            <Button variant="secondary" loading={update.isPending} onClick={() => void toggleActive()}>
              {!update.isPending && <Power className="size-4" aria-hidden="true" />}
              {p.is_active ? copy.deactivate : copy.activate}
            </Button>
            <Link to={`/products/${String(p.id)}/edit`} className={buttonVariants()}>
              <Pencil className="size-4" aria-hidden="true" />
              {copy.edit}
            </Link>
          </>
        }
      />
      {warnings.length > 0 && (
        <Alert tone="warning" title={copy.warningsTitle}>
          <ul className="flex flex-col gap-1">
            {warnings.map((warning, index) => (
              <li key={index}>{warning}</li>
            ))}
          </ul>
          <Button
            variant="secondary"
            size="sm"
            className="mt-2"
            onClick={() => void navigate(location.pathname, { replace: true, state: null })}
          >
            {copy.hideWarnings}
          </Button>
        </Alert>
      )}
      {actionError !== null && <Alert tone="danger">{actionError}</Alert>}
      <ProductDetails product={p} />
      <Dialog
        open={confirmDelete}
        onClose={() => {
          if (!remove.isPending) setConfirmDelete(false);
        }}
        title={copy.deleteTitle(p.name)}
        description={copy.deleteBody}
        closeLabel={ar.common.close}
      >
        <div className="flex flex-col gap-4">
          {deleteError !== null && <Alert tone="danger">{deleteError}</Alert>}
          <div className="flex justify-end gap-3">
            <Button
              variant="secondary"
              disabled={remove.isPending}
              onClick={() => {
                setConfirmDelete(false);
              }}
            >
              {ar.common.cancel}
            </Button>
            <Button variant="danger" loading={remove.isPending} onClick={() => void confirmRemove()}>
              {copy.deleteConfirm(p.name)}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
